export function rateLimit(max, windowMs) {
  const clients = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of clients) {
      if (entry.until <= now) clients.delete(ip);
    }
  }, windowMs);
  cleanup.unref();

  return (req, res, next) => {
    const now = Date.now();
    let entry = clients.get(req.ip);
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + windowMs };
      clients.set(req.ip, entry);
    }
    entry.count++;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
      return res.status(429).json({ message: "Too many attempts. Please try again later." });
    }
    next();
  };
}
