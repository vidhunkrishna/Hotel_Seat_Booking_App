# Hotel Seat Booking System

A MERN application for reserving restaurant dining tables. Customers browse active restaurants, select tables, reserve a time, pay through Razorpay, present a QR pass and review completed visits. Hotel administrators manage their own restaurants, tables, reservations, check-ins and analytics. Super administrators can manage all restaurants, assign managers and change user roles.

## Run locally

Use Node 22.19 or later in the Node 22 series, npm and a MongoDB replica set. A single-member replica set works for development. If you already have a development replica set, use its connection string. To create a separate one on Windows, create an empty directory, then run the following in a terminal. The separate port avoids the usual local MongoDB port.

```powershell
mkdir dining-dev-data
mongod --dbpath dining-dev-data --port 27019 --bind_ip localhost --replSet rs0
```

In another terminal, initialize that new instance once.

```powershell
mongosh --port 27019 --eval 'rs.initiate()'
```

From the repository root, install the locked dependencies. Create local environment files only if they do not already exist.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

In `backend/.env`, set `MONGO_URL` to your development database, for example `mongodb://localhost:27019/dining_dev?replicaSet=rs0`. Set `SECRET_KEY` to a privately generated random secret. Supply both Razorpay **test** keys to try checkout, or leave both blank to run browsing and management. Use the same frontend origin in your browser and backend settings.

Run these commands in separate terminals.

```powershell
npm --prefix backend start
npm --prefix frontend run dev
```

Open [the local application](http://localhost:5173). Registration creates a customer. For a fresh development database, register your own account, then use your database administrator session in `mongosh` to select `dining_dev` and run `db.users.updateOne({email: "your-dev-account@example.test"}, {$set: {role: "super_admin"}})` with your registered email. Sign in again. From Dashboard → Manage Users, promote a second registered account to hotel administrator. Create a hotel and assign its manager. Add a table with a payable price to try booking.

## Architecture and verification

React Router selects pages and protects role-specific navigation. Axios services call Express routes under `/api`. Middleware authenticates the user, controllers translate HTTP requests, and services enforce ownership and reservation rules using Mongoose models. MongoDB transactions keep bookings, locks and payments consistent.

```powershell
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix backend test
```

Tests need `mongod` on PATH. They start a fresh loopback replica set under a temporary directory and use generated secrets and a mocked payment provider. The optional browser test requires an existing Playwright installation. Build with `VITE_API_URL=/api`, then set `PLAYWRIGHT_MODULE` to its absolute module entry path and `BROWSER_EXECUTABLE` to a Chromium browser before running the backend tests. [Development audit, change inventory and interview notes](docs/development.md)

## Deployment

1. Provision a transaction-capable MongoDB replica set or sharded cluster. Give the API account access to the application database and its indexes.
2. Configure backend runtime secrets privately. Set `NODE_ENV=production`, `MONGO_URL`, a random `SECRET_KEY` of at least 32 characters, and `FRONTEND_ORIGIN` to the exact HTTPS frontend origin without a trailing slash. Supply Razorpay credentials for the intended environment and enable automatic capture when using checkout.
3. Install backend dependencies with `npm ci --omit=dev` and run `npm start` from `backend`, or build its supplied Dockerfile. Forward traffic to `PORT` (default 9090). Set `TRUST_PROXY_HOPS` only for a known, fixed reverse proxy chain that prevents direct client access.
4. Build the frontend with the public API URL in `VITE_API_URL`. Serve `frontend/dist` over HTTPS. Under one origin, proxy `/api/*` to Express and serve `index.html` for other unmatched frontend routes. Separate origins require an explicit API URL.
5. Same-site HTTPS hosting uses the default `COOKIE_SAME_SITE=lax`. Cross-site hosting requires `none` with Secure cookies and browser support for third-party cookies. Verify login, refresh, logout and the protected dashboard using the intended domains.

## API reference

Paths are relative to `/api`. Send JSON bodies and a Bearer access token for authenticated requests. All POST requests under `/auth` require `X-Requested-With: XMLHttpRequest`. Browser clients send credentials for cookie-based refresh and logout.

| Access | Method and path | Purpose and input |
| --- | --- | --- |
| Public | POST /auth/register, POST /auth/login | Register with name, email and password. Login uses email and password. |
| Cookie | POST /auth/refresh, POST /auth/logout | Rotate or revoke the refresh session. |
| Signed in | GET /auth/me, GET /users/me, PATCH /users/me, PATCH /users/me/password | Read profile, edit name/email or submit currentPassword and newPassword. |
| Super admin | GET /users, GET /users/:id, PATCH /users/:id/role, DELETE /users/:id | List, inspect, set role or remove account access. |
| Public | GET /hotels, GET /hotels/:id | Browse active restaurants. |
| Manager | GET /hotels/managed, POST /hotels, PATCH /hotels/:id, DELETE /hotels/:id | Manage hotel details, hours, status and safe deletion. |
| Super admin | PATCH /hotels/:id/admin | Assign a hotel administrator using the admin user ID. |
| Public | GET /hotels/:hotelId/tables, GET /tables/:id | View tables at an active hotel. |
| Manager | GET /hotels/:hotelId/tables/managed, POST /hotels/:hotelId/tables, PATCH /tables/:id, DELETE /tables/:id | Manage tableNumber, capacity, location, price and status. |
| Public | GET /hotels/:hotelId/availability | Supply date, startTime, endTime and optionally guests. Returns individual tables suitable for combining. |
| Signed in | POST /bookings, GET /bookings/my, GET /bookings/:id, PATCH /bookings/:id/cancel | Create with hotel, tables, date, startTime, endTime and guests. Read history or cancel before check-in. Individual reads also allow the hotel's manager. |
| Manager | GET /hotels/:hotelId/bookings, PATCH /bookings/:id/status | List reservations, cancel or complete eligible visits. |
| Owner | POST /payments/create, POST /payments/verify | Send bookingId to start checkout. Verify using razorpay_order_id, razorpay_payment_id and razorpay_signature. |
| Owner / manager | GET /bookings/:id/qr, POST /qr/verify | Issue a pass for a confirmed paid reservation. The manager submits its token. |
| Public / customer | GET /hotels/:hotelId/reviews, POST /hotels/:hotelId/reviews, PATCH /reviews/:id, DELETE /reviews/:id | Read reviews, review a completed visit, edit rating/comment or remove your own review. |
| Signed in | GET /notifications, PATCH /notifications/:id/read, PATCH /notifications/read-all | Read notifications or mark them read. |
| Manager | GET /hotels/:hotelId/analytics | Retrieve reservation, table, revenue and review totals. |

## Operating limits

Dining dates and times use India Standard Time. Each booking starts and ends on one calendar date. Opening and closing times may span midnight. Deactivation preserves existing bookings. Pending reservations hold their tables until cancelled. Refunds and reconciliation of payments whose browser callback never arrives are manual operations. The rate limiter counts requests per IP in each API process. Multi-instance deployments need shared rate limiting at the gateway. Desktop camera hardware, external payment processing and a hosted deployment require separate verification.
