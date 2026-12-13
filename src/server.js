import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import conversationRoutes from './routes/conversations.js';
import actionsRouter from './routes/actions.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { securityHeaders, rateLimit } from './middleware/security.js';
import { requireUser, checkOrigin } from './middleware/auth.js';

const app = express();
const PORT = process.env.PORT || 3000;
// 127.0.0.1 means only this computer can connect. A host may need 0.0.0.0.
const HOST = process.env.HOST || '127.0.0.1';
const reactFolder = path.join(import.meta.dirname, '..', 'client', 'dist');
const hasReactBuild = existsSync(path.join(reactFolder, 'index.html'));

// Do not advertise which framework we use
app.disable('x-powered-by');

// Behind a host's HTTPS proxy, this makes req.secure and req.ip correct
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

// Requests pass through these from top to bottom
app.use(securityHeaders);
if (hasReactBuild) app.use(express.static(reactFolder));
app.use('/api', rateLimit(120));
app.use('/api', checkOrigin);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store'); // private data must not be cached
  next();
});
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/documents', requireUser, documentRoutes);
app.use('/api/conversations', requireUser, conversationRoutes);
app.use('/api/actions', requireUser, actionsRouter);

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

app.listen(PORT, HOST, (error) => {
  if (error) {
    console.error('Could not start the server:', error.message);
    process.exit(1);
  }
  const ui = hasReactBuild ? 'with the built React app' : 'API only; run "npm run client" for the interface';
  console.log(`Server running at http://localhost:${PORT} (${ui})`);
});