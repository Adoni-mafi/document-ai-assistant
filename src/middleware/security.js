// Tell the browser to be strict with our pages
export function securityHeaders(req, res, next) {
  res.set({
    // Only load scripts, styles and data from our own server
    'Content-Security-Policy':
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff', // do not guess file types
    'Referrer-Policy': 'no-referrer',
  });
  next();
}

// Allow only so many requests per minute from one visitor.
// By default a visitor is an address; pass keyOf to count per user instead.
export function rateLimit(maxPerMinute, keyOf = (req) => req.ip) {
  const visitors = new Map();

  // Forget finished minutes so the list does not grow forever
  setInterval(() => {
    for (const [key, visitor] of visitors) {
      if (Date.now() > visitor.resetAt) visitors.delete(key);
    }
  }, 60_000).unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = keyOf(req);
    let visitor = visitors.get(key);

    if (!visitor || now > visitor.resetAt) {
      visitor = { count: 0, resetAt: now + 60_000 };
      visitors.set(key, visitor);
    }

    visitor.count += 1;
    if (visitor.count > maxPerMinute) {
      return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
    }
    next();
  };
}
