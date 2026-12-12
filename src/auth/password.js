import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

// scrypt is deliberately slow and uses a lot of memory, which makes
// guessing passwords expensive. It is built into Node.
const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const OPTIONS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

// Stored as "salt:hash". The password itself is never stored.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, KEY_LENGTH, OPTIONS);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = await scryptAsync(password, Buffer.from(salt, 'hex'), KEY_LENGTH, OPTIONS);
  return timingSafeEqual(actual, expected);
}
