import { rateLimit } from './security.js';

// Login and registration: slows down password guessing
export const authLimit = rateLimit(10);

// Anything that calls Gemini, counted per user to protect your quota
export const aiLimit = rateLimit(20, (req) => req.user.id);
