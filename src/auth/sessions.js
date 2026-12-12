import { createHash, randomBytes } from 'node:crypto';
import { db } from '../db/client.js';

const COOKIE = 'sid';
const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000; // seven days

// The database keeps only a hash, so a stolen database cannot be used to log in
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function cookieOptions(req) {
  return {
    httpOnly: true,     // page scripts cannot read it
    sameSite: 'lax',    // other websites cannot use it for POST requests
    secure: req.secure, // HTTPS only, when the site runs on HTTPS
    path: '/',
  };
}

function readToken(req) {
  const match = /(?:^|;\s*)sid=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '');
  return match?.[1];
}

export async function startSession(req, res, userId) {
  const token = randomBytes(32).toString('hex');
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + LIFETIME_MS) },
  });
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: LIFETIME_MS });
}

// The logged-in user for this request, or null
export async function findUser(req) {
  const token = readToken(req);
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return session && session.expiresAt > new Date() ? session.user : null;
}

export async function endSession(req, res) {
  const token = readToken(req);
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  res.clearCookie(COOKIE, cookieOptions(req));
}
