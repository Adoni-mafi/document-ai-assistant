import { GoogleGenAI } from '@google/genai';

let client;

// An error whose message is safe to show to the user
export function aiError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
}

// Create the Gemini client the first time it is needed
export function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !process.env.GEMINI_MODEL) {
    throw aiError(503, 'AI is not set up. Add GEMINI_API_KEY and GEMINI_MODEL to .env, then restart.');
  }
  client ??= new GoogleGenAI({ apiKey });
  return client;
}