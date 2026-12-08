import path from 'node:path';
import { generateSummary } from '../ai/generate.js';
import { Router } from 'express';
import { uploadDocument } from '../middleware/upload.js';
import { extractDocument } from '../extractors/index.js';
import { addDocument, getDocument, deleteDocument } from '../store/documentStore.js';

const router = Router();

// What the browser is allowed to see
function publicDetails({ id, name, type, size, characters, skipped, sections }) {
  return { id, name, type, size, characters, skipped, sectionCount: sections.length };
}

function notBuiltYet(req, res) {
  res.status(501).json({ error: 'This feature is not built yet.' });
}

router.post('/upload', uploadDocument, async (req, res) => {
  const { originalname, size, buffer } = req.file;
  const type = path.extname(originalname).slice(1).toLowerCase();

  // If this throws, Express 5 passes the error to our error handler
  const { sections, characters, skipped } = await extractDocument(type, buffer);

  const document = addDocument({
    // The name is for display only. It is never used as a file path.
    name: originalname.replace(/\p{Cc}/gu, '').slice(-120),
    type,
    size,
    sections, // we keep the text, not the original file
    characters,
    skipped,
  });

  res.status(201).json(publicDetails(document));
});

router.get('/:id/summary', async (req, res) => {
  const document = getDocument(req.params.id);
  if (!document) return res.status(404).json({ error: 'Document not found.' });

  // Generate once, then reuse, to save your free quota
  document.summary ??= await generateSummary(document.sections);
  res.json(document.summary);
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