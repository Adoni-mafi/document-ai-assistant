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

// Allow only so many requests per minute from one address
export function rateLimit(maxPerMinute) {
  const visitors = new Map();

  return (req, res, next) => {
    const now = Date.now();
    let visitor = visitors.get(req.ip);

    if (!visitor || now > visitor.resetAt) {
      visitor = { count: 0, resetAt: now + 60_000 };
      visitors.set(req.ip, visitor);
    }

    visitor.count += 1;
    if (visitor.count > maxPerMinute) {
      return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
    }
    next();
  };
}