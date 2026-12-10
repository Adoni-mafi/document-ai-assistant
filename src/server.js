import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import documentRoutes from './routes/documents.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { securityHeaders, rateLimit } from './middleware/security.js';

const app = express();
const PORT = process.env.PORT || 3000;
// Serve the React app once it has been built, otherwise the original page
const reactFolder = path.join(import.meta.dirname, '..', 'client', 'dist');
const hasReactBuild = existsSync(path.join(reactFolder, 'index.html'));
const publicFolder = hasReactBuild ? reactFolder : path.join(import.meta.dirname, '..', 'public');

// Do not advertise which framework we use
app.disable('x-powered-by');

// Requests pass through these from top to bottom
app.use(securityHeaders);
app.use(express.static(publicFolder));
app.use('/api', rateLimit(60));
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/documents', documentRoutes);

// React Router handles pages such as /settings in the browser, so reloading
// one of them must still return index.html
if (hasReactBuild) {
  app.get('/{*page}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    res.sendFile('index.html', { root: reactFolder });
  });
}

// These two must come last
app.use(notFound);
app.use(errorHandler);

// 127.0.0.1 means only this computer can connect
app.listen(PORT, '127.0.0.1', (error) => {
  if (error) {
    console.error('Could not start the server:', error.message);
    process.exit(1);
  }
  console.log(`Server running at http://localhost:${PORT} (${hasReactBuild ? 'React app' : 'original page'})`);
});