import path from 'node:path';
import { Router } from 'express';
import { uploadDocument } from '../middleware/upload.js';
import { aiLimit } from '../middleware/limits.js';
import { extractDocument } from '../extractors/index.js';
import * as documents from '../services/documentService.js';

// server.js puts requireUser in front of everything here
const router = Router();

router.get('/', async (req, res) => {
  const list = await documents.listDocuments(req.user.id);
  res.json(list.map(documents.publicDetails));
});

router.post('/upload', aiLimit, uploadDocument, async (req, res) => {
  const { originalname, size, buffer } = req.file;
  const type = path.extname(originalname).slice(1).toLowerCase();

  // If this throws, Express 5 passes the error to our error handler
  const { sections, characters, skipped } = await extractDocument(type, buffer);

  const document = await documents.createDocument(req.user.id, {
    // The name is for display only. It is never used as a file path.
    name: originalname.replace(/\p{Cc}/gu, '').slice(-120),
    type, size, buffer, sections, characters, skipped,
  });

  res.status(201).json(documents.publicDetails(document));
});

router.get('/:id', async (req, res) => {
  const document = await documents.findDocument(req.user.id, req.params.id);
  res.json({ ...documents.publicDetails(document), sections: document.sections });
});

router.get('/:id/summary', aiLimit, async (req, res) => {
  res.json(await documents.getSummary(req.user.id, req.params.id));
});

router.delete('/:id', async (req, res) => {
  await documents.removeDocument(req.user.id, req.params.id);
  res.status(204).end();
});

export default router;
