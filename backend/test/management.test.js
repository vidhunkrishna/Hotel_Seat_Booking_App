import express from "express";
import { fileURLToPath, pathToFileURL } from "node:url";
import { once } from "node:events";
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createServer } from "node:net";
import { randomBytes, createHmac } from "node:crypto";
import mongoose from "mongoose";
import { userModel } from "../src/models/user.models.js";

let database, directory, server, base, admin, customer;
const hotelData = { name: "Test Dining", contact: "9000000000", openingTime: "09:00", closingTime: "22:00" };
const tableData = { tableNumber: 1, location: "Garden", capacity: 4, price: 200 };
const slot = { date: "2099-04-12", startTime: "12:00", endTime: "13:00", guests: 2 };

async function request(method, path, token, body, headers = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

async function account(name, role = "user") {
  const credentials = { name, email: name + "@example.test", password: "Dining-test-123" };
  assert.equal((await request("POST", "/auth/register", null, credentials)).status, 201);
  if (role !== "user") await userModel.updateOne({ email: credentials.email }, { role });
  const login = await request("POST", "/auth/login", null, credentials);
  assert.equal(login.status, 200);
  return { ...login.data, cookie: login.cookie, credentials };
}

before(async () => {
  const listener = createServer();
  await new Promise(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  directory = await mkdtemp(join(tmpdir(), "hotel-booking-test-"));
  database = spawn("mongod", ["--dbpath", directory, "--bind_ip", "127.0.0.1", "--port", String(port), "--replSet", "diningTest", "--oplogSize", "32"], { stdio: "ignore", windowsHide: true });
  let launchError;
  database.on("error", error => { launchError = error; });
  const address = "127.0.0.1:" + port;
  const uri = "mongodb://" + address + "/dining_test";
  const client = new mongoose.mongo.MongoClient(uri + "?directConnection=true", { serverSelectionTimeoutMS: 1000 });
  try {
    for (let attempt = 0; ; attempt++) {
      if (launchError || database.exitCode !== null) throw launchError || new Error("Isolated mongod exited");
      try { await client.connect(); break; }
      catch (error) { if (attempt === 12) throw error; }
    }
    await client.db("admin").command({ replSetInitiate: { _id: "diningTest", members: [{ _id: 0, host: address }] } });
  } finally { await client.close(); }
  process.env.MONGO_URL = uri + "?replicaSet=diningTest";
  process.env.SECRET_KEY = randomBytes(32).toString("hex");
  process.env.RAZOR_KEY_ID = "rzp_test_fixture";
  process.env.RAZOR_KEY_SECRET = randomBytes(32).toString("hex");
  process.env.NODE_ENV = "test";
  const host = express();
  server = await new Promise(resolve => { const http = host.listen(0, "127.0.0.1", () => resolve(http)); });
  process.env.FRONTEND_ORIGIN = "http://127.0.0.1:" + server.address().port;
  const { default: app } = await import("../src/app.js");
  await mongoose.connect(process.env.MONGO_URL);
  for (const model of Object.values(mongoose.models)) await model.init();
  host.use(app);
  if (process.env.PLAYWRIGHT_MODULE) {
    const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
    host.use(express.static(dist));
    host.get("/{*page}", (req, res) => res.sendFile(join(dist, "index.html")));
  }
  base = "http://127.0.0.1:" + server.address().port + "/api";
  admin = await account("manager", "hotel_admin");
  customer = await account("customer");
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState === 1) {
    try { await mongoose.connection.db.admin().command({ shutdown: 1, force: true }); } catch { /* mongod closes the connection */ }
    await mongoose.disconnect();
  }
  if (database?.pid && database.exitCode === null && !database.signalCode) {
    const closed = new Promise(resolve => database.once("exit", resolve));
    database.kill();
    await closed;
  }
  if (directory && dirname(directory) === tmpdir()) await rm(directory, { recursive: true, force: true, maxRetries: 5 });
});

test("table management checks scope, fields and reservation history", async () => {
  const hotel = (await request("POST", "/hotels", admin.token, hotelData)).data;
  const path = "/hotels/" + hotel._id + "/tables";
  const table = (await request("POST", path, admin.token, tableData)).data;
  const row = "/tables/" + table._id;
  const other = await account("othermanager", "hotel_admin");
  assert.equal((await request("GET", path + "/managed", other.token)).status, 403);
  assert.equal((await request("PATCH", row, other.token, { capacity: 3 })).status, 403);
  assert.equal((await request("POST", path, admin.token, tableData)).status, 409);
  assert.equal((await request("PATCH", row, admin.token, { capacity: 0 })).status, 400);
  assert.equal((await request("PATCH", row, admin.token, { status: "InActive" })).status, 200);
  const body = { hotel: hotel._id, tables: [table._id], ...slot };
  assert.equal((await request("POST", "/bookings", customer.token, body)).status, 400);
  assert.equal((await request("PATCH", row, admin.token, { status: "Active" })).status, 200);
  assert.equal((await request("POST", "/bookings", customer.token, body)).status, 201);
  assert.equal((await request("DELETE", row, admin.token)).status, 409);
  const unused = (await request("POST", path, admin.token, { ...tableData, tableNumber: 2 })).data;
  assert.equal((await request("DELETE", "/tables/" + unused._id, admin.token)).status, 200);
});

test("overlapping reservations and admin transitions preserve the locks", async () => {
  const hotel = (await request("POST", "/hotels", admin.token, hotelData)).data;
  const table = (await request("POST", `/hotels/${hotel._id}/tables`, admin.token, tableData)).data;
  const body = { hotel: hotel._id, tables: [table._id], ...slot };
  const attempts = await Promise.all([1,2].map(() => request("POST", "/bookings", customer.token, body)));
  assert.deepEqual(attempts.map(a => a.status).sort(), [201, 409]);
  const booking = attempts.find(a => a.status === 201).data;
  const statusPath = "/bookings/" + booking._id + "/status";
  for (const status of ["Confirmed", "Completed", "Pending"]) {
    assert.equal((await request("PATCH", statusPath, admin.token, { status })).status, 409);
  }
  assert.equal((await request("PATCH", statusPath, admin.token, { status: "Cancelled" })).status, 200);
  assert.equal((await request("PATCH", statusPath, admin.token, { status: "Completed" })).status, 409);
  assert.equal((await request("POST", "/bookings", customer.token, body)).status, 201);
});

test("super administrators assign hotels and preserve administrator access", async () => {
  const root = await account("supervisor", "super_admin");
  const manager = await account("assigned", "hotel_admin");
  const hotel = (await request("POST", "/hotels", admin.token, hotelData)).data;
  const assign = "/hotels/" + hotel._id + "/admin";
  assert.equal((await request("GET", "/users", admin.token)).status, 403);
  assert.equal((await request("PATCH", assign, admin.token, { admin: manager.user._id })).status, 403);
  assert.equal((await request("PATCH", assign, root.token, { admin: customer.user._id })).status, 400);
  assert.equal((await request("PATCH", assign, root.token, { admin: manager.user._id })).status, 200);
  const target = "/users/" + manager.user._id;
  assert.equal((await request("PATCH", target + "/role", root.token, { role: "user" })).status, 409);
  assert.equal((await request("DELETE", target, root.token)).status, 409);
  assert.equal((await request("PATCH", assign, root.token, { admin: admin.user._id })).status, 200);
  assert.equal((await request("PATCH", target + "/role", root.token, { role: "user" })).status, 200);
  assert.equal((await request("GET", "/hotels/managed", manager.token)).status, 403);
  assert.equal((await request("DELETE", target, root.token)).status, 200);
  assert.equal((await request("GET", "/users/me", manager.token)).status, 401);
  const self = "/users/" + root.user._id;
  assert.equal((await request("PATCH", self + "/role", root.token, { role: "user" })).status, 409);
  assert.equal((await request("DELETE", self, root.token)).status, 409);
});

test("profile changes validate email and invalidate all old sessions after a password change", async () => {
  const person = await account("profile");
  const patch = fields => request("PATCH", "/users/me", person.token, fields);
  assert.equal((await patch({ email: "invalid" })).status, 400);
  assert.equal((await patch({ email: customer.user.email })).status, 409);
  const changed = await patch({ name: " New Name ", email: "updated@example.test", role: "super_admin" });
  assert.equal(changed.data.name, "New Name");
  assert.equal(changed.data.role, "user");
  const body = { currentPassword: person.credentials.password, newPassword: "new-dining-pass" };
  assert.equal((await request("PATCH", "/users/me/password", person.token, { ...body, currentPassword: "wrong" })).status, 400);
  assert.equal((await request("PATCH", "/users/me/password", person.token, body)).status, 200);
  assert.equal((await request("GET", "/users/me", person.token)).status, 401);
  assert.equal((await request("POST", "/auth/refresh", null, {}, { Cookie: person.cookie })).status, 401);
  assert.equal((await request("POST", "/auth/login", null, { email: changed.data.email, password: body.newPassword })).status, 200);
});

test("availability and booking enforce calendar dates and restaurant hours", async () => {
  const hotel = (await request("POST", "/hotels", admin.token, hotelData)).data;
  const table = (await request("POST", `/hotels/${hotel._id}/tables`, admin.token, tableData)).data;
  for (const change of [{ date: "2099-02-30" }, { date: "2001-01-01" }, { startTime: "08:59" },
    { endTime: "22:01" }, { endTime: "11:00" }, { startTime: "9:0" }]) {
    const fields = { ...slot, ...change };
    assert.equal((await request("GET", `/hotels/${hotel._id}/availability?` + new URLSearchParams(fields))).status, 400);
    assert.equal((await request("POST", "/bookings", customer.token, { ...fields, hotel: hotel._id, tables: [table._id] })).status, 400);
  }
  const available = await request("GET", `/hotels/${hotel._id}/availability?` + new URLSearchParams(slot));
  assert.equal(available.data[0]._id, table._id);
});

test("verified checkout, repeated callback, QR check-in, completion and review", async t => {
  const { razorpay } = await import("../src/config/Razorpay.js");
  const { default: QRCode } = await import("qrcode");
  const hotel = (await request("POST", "/hotels", admin.token, hotelData)).data;
  const table = (await request("POST", `/hotels/${hotel._id}/tables`, admin.token, tableData)).data;
  const booking = (await request("POST", "/bookings", customer.token, { ...slot, hotel: hotel._id, tables: [table._id] })).data;
  const orderId = "order_fixture";
  const paymentId = "pay_fixture";
  const order = t.mock.method(razorpay.orders, "create", async args => {
    assert.equal(args.amount, 20000);
    assert.ok(args.receipt.length <= 40);
    return { id: orderId };
  });
  const create = () => request("POST", "/payments/create", customer.token, { bookingId: booking._id });
  const orders = await Promise.all([create(), create()]);
  assert.ok(orders.some(result => result.status === 201));
  assert.equal((await create()).data.payment.razorpayOrderId, orderId);
  assert.equal(order.mock.callCount(), 1);
  const signed = {
    razorpay_order_id: orderId, razorpay_payment_id: paymentId,
    razorpay_signature: createHmac("sha256", process.env.RAZOR_KEY_SECRET).update(orderId + "|" + paymentId).digest("hex"),
  };
  const verify = fields => request("POST", "/payments/verify", customer.token, fields);
  let captured = false;
  t.mock.method(razorpay.payments, "fetch", async () => ({ order_id: orderId, amount: 20000, currency: "INR", status: captured ? "captured" : "authorized" }));
  assert.equal((await verify({ ...signed, razorpay_signature: "invalid" })).status, 400);
  assert.equal((await verify(signed)).status, 409);
  captured = true;
  assert.equal((await verify(signed)).status, 200);
  assert.equal((await verify(signed)).status, 200);
  assert.equal((await request("GET", "/notifications", customer.token)).data.filter(n => n.type === "Payment").length, 1);
  let pass;
  const encode = QRCode.toDataURL;
  t.mock.method(QRCode, "toDataURL", token => { pass = token; return encode(token); });
  const qrPath = "/bookings/" + booking._id + "/qr";
  assert.equal((await request("GET", qrPath, customer.token)).status, 200);
  const old = pass;
  assert.match((await request("GET", qrPath, customer.token)).data.qrCode, /^data:image\/png/);
  assert.equal((await request("POST", "/qr/verify", admin.token, { token: old })).status, 400);
  const checkIn = () => request("POST", "/qr/verify", admin.token, { token: pass });
  assert.deepEqual((await Promise.all([checkIn(), checkIn()])).map(r => r.status).sort(), [200, 400]);
  assert.equal((await request("PATCH", "/bookings/" + booking._id + "/cancel", customer.token)).status, 409);
  assert.equal((await request("PATCH", "/bookings/" + booking._id + "/status", admin.token, { status: "Completed" })).status, 200);
  const reviews = "/hotels/" + hotel._id + "/reviews";
  const review = await request("POST", reviews, customer.token, { comment: "Good service", rating: 4 });
  assert.equal(review.status, 201);
  assert.equal((await request("PATCH", "/reviews/" + review.data._id, customer.token, { rating: 7 })).status, 400);
  assert.equal((await request("GET", "/hotels/" + hotel._id)).data.rating, 4);
});

test("refresh rotates once, rejects cross-origin requests and revokes the rotation on logout", async () => {
  const person = await account("sessiontest");
  const refresh = (cookie, extra) => request("POST", "/auth/refresh", null, {}, { Cookie: cookie, ...extra });
  assert.equal((await refresh(person.cookie, { Origin: "https://other.example" })).status, 403);
  assert.equal((await refresh(person.cookie, { "X-Requested-With": "" })).status, 403);
  const attempts = await Promise.all([refresh(person.cookie), refresh(person.cookie)]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 401]);
  const rotated = attempts.find(r => r.status === 200);
  assert.equal((await request("POST", "/auth/logout", null, {}, { Cookie: person.cookie })).status, 200);
  assert.equal((await refresh(rotated.cookie)).status, 401);
});

test("hotel visibility, history and deletion use the same hotel status", async () => {
  const hotel = (await request("POST", "/hotels", admin.token, hotelData)).data;
  const table = (await request("POST", `/hotels/${hotel._id}/tables`, admin.token, tableData)).data;
  const body = { hotel: hotel._id, tables: [table._id], ...slot };
  assert.equal((await request("POST", "/bookings", customer.token, body)).status, 201);
  assert.equal((await request("PATCH", "/hotels/" + hotel._id, admin.token, { status: "inActive" })).status, 200);
  assert.ok(!(await request("GET", "/hotels")).data.some(item => item._id === hotel._id));
  assert.equal((await request("GET", "/hotels/" + hotel._id)).status, 404);
  assert.equal((await request("GET", `/hotels/${hotel._id}/availability?` + new URLSearchParams(slot))).status, 404);
  assert.equal((await request("POST", "/bookings", customer.token, body)).status, 404);
  const history = (await request("GET", "/bookings/my", customer.token)).data;
  assert.ok(history.some(b => b.hotel?._id === hotel._id && b.tables.some(t => t._id === table._id)));
  assert.equal((await request("DELETE", "/hotels/" + hotel._id, admin.token)).status, 409);
  const empty = (await request("POST", "/hotels", admin.token, hotelData)).data;
  assert.equal((await request("DELETE", "/hotels/" + empty._id, admin.token)).status, 200);
});

test("production entry point starts on the fixture database and sets secure cookies", async () => {
  const entry = fileURLToPath(new URL("../src/server.js", import.meta.url));
  const child = spawn(process.execPath, [entry], {
    cwd: directory, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
    env: { ...process.env, NODE_ENV: "production", PORT: "0", FRONTEND_ORIGIN: "https://dining.example.test",
      COOKIE_SAME_SITE: "none", DOTENV_CONFIG_PATH: join(directory, "no-env-file"), TRUST_PROXY_HOPS: "0" },
  });
  const exited = once(child, "exit");
  const timeout = setTimeout(() => child.kill(), 20000);
  try {
    const address = new Promise(resolve => {
      child.stdout.on("data", chunk => {
        const port = /API listening on port (\d+)/.exec(chunk.toString())?.[1];
        if (port) resolve("http://127.0.0.1:" + port + "/api");
      });
    });
    const url = await Promise.race([address, exited.then(() => { throw new Error("Backend exited before listening"); })]);
    const response = await fetch(url + "/auth/login", { method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", Origin: "https://dining.example.test" },
      body: JSON.stringify(customer.credentials) });
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie");
    assert.ok(cookie.includes("HttpOnly") && cookie.includes("Secure") && cookie.includes("SameSite=None"));
    assert.equal(response.headers.get("access-control-allow-origin"), "https://dining.example.test");
  } finally {
    clearTimeout(timeout);
    child.kill();
    await exited;
  }
});

test("management screens, profile and shared browser session", { skip: !process.env.PLAYWRIGHT_MODULE }, async () => {
  const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const origin = process.env.FRONTEND_ORIGIN;
    await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    const sessionRequests = [];
    context.on("response", response => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith("/api/auth/")) sessionRequests.push(path + " " + response.status());
    });
    page.on("pageerror", err => errors.push(err.name));
    page.on("dialog", dialog => dialog.accept());
    const person = await account("browser", "super_admin");
    await page.goto(origin + "/login");
    await page.locator('input[type="email"]').fill(person.credentials.email);
    await page.locator('input[type="password"]').fill(person.credentials.password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL("**/dashboard");
    await page.getByRole("link", { name: "Manage Tables" }).click();
    await page.getByRole("button", { name: "+ Add Table" }).click();
    await page.getByLabel("Table number").fill("502");
    await page.getByLabel("Seats").fill("4");
    await page.getByLabel("Location").fill("Window");
    await page.getByLabel("Price").fill("220");
    await page.getByRole("button", { name: "Save table" }).click();
    const row = page.locator("article").filter({ hasText: "Table 502" });
    await row.getByRole("button", { name: "Deactivate" }).click();
    await row.getByRole("button", { name: "Activate", exact: true }).waitFor();
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await row.waitFor({ state: "detached" });
    for (const [path, label] of [["/reservations","All statuses"], ["/manageusers","Search users"], ["/managehotels","Your Hotels"], ["/profile","Save profile"]]) {
      await page.goto(origin + path);
      await page.getByText(label, { exact: true }).first().waitFor({ state: "attached" });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path + " overflows at 390px");
    }
    await page.getByLabel("Name", { exact: true }).fill("Browser guest");
    await page.getByRole("button", { name: "Save profile" }).click();
    await page.getByText("Profile updated", { exact: true }).waitFor();
    await page.reload();
    await page.getByLabel("Name", { exact: true }).waitFor();
    assert.equal(await page.getByLabel("Name", { exact: true }).inputValue(), "Browser guest");
    const second = await context.newPage();
    await second.goto(origin + "/dashboard");
    await second.getByRole("link", { name: "Manage Users" }).waitFor();
    // Expire the cached credential before both tabs enter their protected routes.
    await Promise.all([page.goto(origin + "/login"), second.goto(origin + "/login")]);
    await page.evaluate(() => localStorage.removeItem("token"));
    await Promise.all([page.goto(origin + "/profile"), second.goto(origin + "/dashboard")]);
    await page.getByRole("button", { name: "Save profile" }).waitFor();
    await second.getByRole("button", { name: "Logout" }).click();
    try {
      await Promise.all([page.waitForURL("**/login"), second.waitForURL("**/login")]);
    } catch {
      throw new Error( "Logout routes: " + [page,second].map(p => new URL(p.url()).pathname).join(", ") + "; session responses: " + sessionRequests.join(", "));
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("concurrent super-admin changes always leave an authorized administrator", async () => {
  const first = await account("peerone", "super_admin");
  const second = await account("peertwo", "super_admin");
  const results = await Promise.all([
    request("PATCH", "/users/" + first.user._id + "/role", second.token, { role: "user" }),
    request("DELETE", "/users/" + second.user._id, first.token),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 403]);
});

test("limits repeated sign-in attempts", async () => {
  let response;
  for (let i = 0; i < 41; i++) {
    response = await request("POST", "/auth/login", null, { email: "missing@example.test", password: "fixture" });
    if (response.status === 429) break;
  }
  assert.equal(response.status, 429);
});
