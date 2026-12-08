// Friendlier wording for errors raised by Express itself
const MESSAGES = {
  'entity.parse.failed': 'The request was not valid JSON.',
  'entity.too.large': 'The request is too large.',
};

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

  const hide = status >= 500 && !error.expose;
  const message = hide
    ? 'Something went wrong on the server.'
    : MESSAGES[error.type] || error.message;

  res.status(status).json({ error: message });
}