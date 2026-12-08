export const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.COOKIE_SAME_SITE || "lax",
  path: "/api/auth",
};

export function validateEnvironment() {
  if (!process.env.MONGO_URL || !process.env.SECRET_KEY) throw new Error("Configure MONGO_URL and SECRET_KEY");
  if (process.env.NODE_ENV === "production" && (!process.env.FRONTEND_ORIGIN || process.env.SECRET_KEY.length < 32)) {
    throw new Error("Configure FRONTEND_ORIGIN and a strong SECRET_KEY for production");
  }
  let url;
  try { url = new URL(frontendOrigin); } catch { throw new Error("FRONTEND_ORIGIN must be a valid origin"); }
  if (frontendOrigin !== url.origin || !["https:", "http:"].includes(url.protocol) ||
      (cookieOptions.secure && url.protocol !== "https:")) throw new Error("Check the frontend origin and HTTPS settings");
  if (!["lax", "strict", "none"].includes(cookieOptions.sameSite) ||
      (cookieOptions.sameSite === "none" && !cookieOptions.secure)) throw new Error("Invalid cookie settings");
  if (Boolean(process.env.RAZOR_KEY_ID) !== Boolean(process.env.RAZOR_KEY_SECRET)) throw new Error("Configure both Razorpay keys together");
  if (process.env.TRUST_PROXY_HOPS && !/^\d+$/.test(process.env.TRUST_PROXY_HOPS)) throw new Error("Invalid proxy hop count");
}
