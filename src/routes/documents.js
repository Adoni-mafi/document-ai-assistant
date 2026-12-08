import path from 'node:path';
import { Router } from 'express';
import { uploadDocument } from '../middleware/upload.js';
import { addDocument, getDocument, deleteDocument } from '../store/documentStore.js';

const router = Router();

// What the browser is allowed to see (never the file's bytes)
function publicDetails({ id, name, type, size }) {
  return { id, name, type, size };
}

function notBuiltYet(req, res) {
  res.status(501).json({ error: 'This feature is not built yet.' });
}

router.post('/upload', uploadDocument, (req, res) => {
  const { originalname, size, buffer } = req.file;

  const document = addDocument({
    // The name is for display only. It is never used as a file path.
    name: originalname.replace(/\p{Cc}/gu, '').slice(-120),
    type: path.extname(originalname).slice(1).toLowerCase(),
    size,
    buffer, // Milestone 5 will extract text from this
  });

  res.status(201).json(publicDetails(document));
});

router.get('/:id', (req, res) => {
  const document = getDocument(req.params.id);
  if (!document) return res.status(404).json({ error: 'Document not found.' });
  res.json(publicDetails(document));
});

router.delete('/:id', (req, res) => {
  if (!deleteDocument(req.params.id)) {
    return res.status(404).json({ error: 'Document not found.' });
  }
  res.status(204).end();
});

router.get('/:id/summary', notBuiltYet);  // Milestone 6
router.post('/:id/chat', notBuiltYet);    // Milestone 8

export default router;