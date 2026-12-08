import path from 'node:path';
import { Router } from 'express';
import { uploadDocument } from '../middleware/upload.js';
import { extractDocument } from '../extractors/index.js';
import { generateSummary, generateAnswer } from '../ai/generate.js';
import { chunkSections } from '../rag/chunker.js';
import { embedChunks, embedQuestion } from '../rag/embeddings.js';
import { findRelevant } from '../rag/retriever.js';
import { addDocument, getDocument, deleteDocument } from '../store/documentStore.js';

const router = Router();

// Up to this many chunks, the whole document is sent and no search is needed
const SMALL_DOCUMENT_CHUNKS = 8;

// What the browser is allowed to see
function publicDetails({ id, name, type, size, characters, skipped, sections }) {
  return { id, name, type, size, characters, skipped, sectionCount: sections.length };
}

// Look up the document named in the URL, or reply 404
function loadDocument(req, res, next) {
  req.document = getDocument(req.params.id);
  if (!req.document) return res.status(404).json({ error: 'Document not found.' });
  next();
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

router.get('/:id', loadDocument, (req, res) => {
  res.json({ ...publicDetails(req.document), sections: req.document.sections });
});

router.get('/:id/summary', loadDocument, async (req, res) => {
  // Generate once, then reuse, to save your free quota
  req.document.summary ??= await generateSummary(req.document.sections);
  res.json(req.document.summary);
});

// Choose the evidence for one question, from this document only
async function findEvidence(document, question) {
  const chunks = chunkSections(document.sections);
  if (chunks.length <= SMALL_DOCUMENT_CHUNKS) return chunks;

  // Build the index on first use, then keep it with the document
  document.index ??= await embedChunks(chunks);
  return findRelevant(document.index, await embedQuestion(question));
}

router.post('/:id/chat', loadDocument, async (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 500) {
    return res.status(400).json({ error: 'Send a question of 1 to 500 characters.' });
  }

  const evidence = await findEvidence(req.document, question);
  res.json(await generateAnswer(question, evidence));
});

router.delete('/:id', (req, res) => {
  if (!deleteDocument(req.params.id)) {
    return res.status(404).json({ error: 'Document not found.' });
  }
  res.status(204).end();
});

export default router;