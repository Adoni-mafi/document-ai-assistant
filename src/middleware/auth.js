import { findUser } from '../auth/sessions.js';
import { httpError } from '../validate.js';

// Put in front of every route that touches user data.
// req.user comes from the session, never from anything the browser claims.
export async function requireUser(req, res, next) {
  req.user = await findUser(req);
  if (!req.user) return next(httpError(401, 'Please log in.'));
  next();
}

// Refuse changes requested by a page on another website (CSRF protection)
export function checkOrigin(req, res, next) {
  const origin = req.headers.origin;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !origin) return next();

  let host;
  try {
    host = new URL(origin).host;
  } catch {
    // "null" and other non-addresses are refused below
  }
  if (host === req.headers.host) return next();
  next(httpError(403, 'This request came from another website.'));
}
