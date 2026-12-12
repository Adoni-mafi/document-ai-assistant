import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { startSession, endSession } from '../auth/sessions.js';
import { requireUser } from '../middleware/auth.js';
import { authLimit } from '../middleware/limits.js';
import { validate, httpError } from '../validate.js';

const router = Router();

const email = z.string('Enter your email address.').trim().toLowerCase()
  .pipe(z.email('Enter a valid email address.').max(200, 'That email address is too long.'));

const registerSchema = z.object({
  name: z.string('Enter your name.').trim().min(1, 'Enter your name.').max(60, 'That name is too long.'),
  email,
  password: z.string('Enter a password.')
    .min(8, 'The password needs at least 8 characters.')
    .max(100, 'That password is too long.'),
});

const loginSchema = z.object({
  email,
  password: z.string('Enter your password.').min(1, 'Enter your password.').max(100, 'Wrong email or password.'),
});

// Used when the email is unknown, so both cases take the same time
const dummyHash = await hashPassword('no such user');

router.post('/register', authLimit, async (req, res) => {
  const { name, email, password } = validate(registerSchema, req.body);
  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await db.user.create({
      data: { name, email, passwordHash },
      select: { id: true, name: true, email: true },
    });
  } catch (error) {
    // P2002: the unique email already exists
    if (error.code === 'P2002') throw httpError(409, 'An account with that email already exists.');
    throw error;
  }

  await startSession(req, res, user.id);
  res.status(201).json(user);
});

router.post('/login', authLimit, async (req, res) => {
  const { email, password } = validate(loginSchema, req.body);
  const user = await db.user.findUnique({ where: { email } });
  const correct = await verifyPassword(password, user?.passwordHash ?? dummyHash);

  // One message for both mistakes: do not reveal which emails are registered
  if (!user || !correct) throw httpError(401, 'Wrong email or password.');

  await endSession(req, res);
  await startSession(req, res, user.id);
  res.json({ id: user.id, name: user.name, email: user.email });
});

router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

router.get('/me', requireUser, (req, res) => res.json(req.user));

export default router;
