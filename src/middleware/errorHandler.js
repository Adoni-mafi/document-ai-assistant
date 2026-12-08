// Runs when no route matched the request
export function notFound(req, res) {
  res.status(404).json({ error: 'Not found.' });
}

// Express recognises an error handler by its FOUR parameters
export function errorHandler(error, req, res, next) {
  // If a reply is already being sent, let Express close it
  if (res.headersSent) return next(error);

  const status = error.status || 500;

  // Full details go to your terminal only
  if (status >= 500) console.error(error);

  const message = status >= 500 ? 'Something went wrong on the server.' : error.message;
  res.status(status).json({ error: message });
}