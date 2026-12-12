import { randomUUID } from 'node:crypto';
import { db } from '../db/client.js';
import { chunkSections } from '../rag/chunker.js';
import { embedChunks, embedQuestion } from '../rag/embeddings.js';
import { findRelevant } from '../rag/retriever.js';
import { generateSummary } from '../ai/generate.js';
import { saveFile, deleteFile } from '../storage/files.js';
import { httpError } from '../validate.js';

// Up to this many chunks, the whole document is sent and no search is needed
const SMALL_DOCUMENT_CHUNKS = 8;
const MAX_DOCUMENTS_PER_USER = 20;

// What the browser is allowed to see
export function publicDetails({ id, name, type, size, characters, skipped, sections, status, summary, createdAt }) {
  return { id, name, type, size, characters, skipped, sectionCount: sections.length, status, summary, createdAt };
}

// Every lookup includes the user id, so nobody can reach another user's data.
// "Not yours" and "does not exist" give the same answer.
export async function findDocument(userId, id) {
  const document = await db.document.findFirst({ where: { id, userId } });
  if (!document) throw httpError(404, 'Document not found.');
  return document;
}

export function listDocuments(userId) {
  return db.document.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
}

// Vectors are stored as raw 32-bit numbers
const toBytes = (vector) => new Uint8Array(new Float32Array(vector).buffer);
const toVector = (bytes) => Array.from(new Float32Array(Uint8Array.from(bytes).buffer));

// Embed every chunk once and keep the result in the database
async function indexDocument(documentId) {
  const model = process.env.GEMINI_EMBEDDING_MODEL;
  const chunks = await db.documentChunk.findMany({ where: { documentId }, orderBy: { position: 'asc' } });
  const embedded = await embedChunks(chunks);

  await db.$transaction([
    ...embedded.map(({ id, vector }) =>
      db.documentChunk.update({ where: { id }, data: { vector: toBytes(vector) } })),
    db.document.update({
      where: { id: documentId },
      data: { status: 'ready', embeddingModel: model, embeddingSize: embedded[0].vector.length },
    }),
  ]);
}

export async function createDocument(userId, { name, type, size, buffer, sections, characters, skipped }) {
  if (await db.document.count({ where: { userId } }) >= MAX_DOCUMENTS_PER_USER) {
    throw httpError(409, `You can keep ${MAX_DOCUMENTS_PER_USER} documents. Delete one first.`);
  }

  const id = randomUUID();
  const storagePath = await saveFile(userId, id, type, buffer);
  try {
    await db.document.create({
      data: {
        id, userId, name, type, size, storagePath, characters, skipped, sections,
        chunks: {
          create: chunkSections(sections).map(({ id: position, ref, text }) => ({ position, ref, text })),
        },
      },
    });
  } catch (error) {
    await deleteFile(storagePath); // do not leave a file nobody owns
    throw error;
  }

  // If Gemini is unavailable the document is still kept.
  // Indexing is tried again at the first question that needs it.
  try {
    await indexDocument(id);
  } catch (error) {
    console.warn('Indexing failed:', error.message);
    await db.document.update({ where: { id }, data: { status: 'failed' } });
  }

  return findDocument(userId, id);
}

// Two requests for the same summary share one Gemini call
const summariesInProgress = new Map();

export async function getSummary(userId, id) {
  const document = await findDocument(userId, id);
  if (document.summary) return document.summary;

  if (!summariesInProgress.has(id)) {
    const work = generateSummary(document.sections)
      .then(async (summary) => {
        // updateMany does not fail if the document was deleted meanwhile
        await db.document.updateMany({ where: { id, userId }, data: { summary } });
        return summary;
      })
      .finally(() => summariesInProgress.delete(id));
    summariesInProgress.set(id, work);
  }
  return summariesInProgress.get(id);
}

// Choose the evidence for one question, from one document of this user
export async function findEvidence(userId, documentId, question) {
  const document = await findDocument(userId, documentId);
  const load = () => db.documentChunk.findMany({ where: { documentId }, orderBy: { position: 'asc' } });
  const shape = ({ position, ref, text }) => ({ id: position, ref, text });

  let chunks = await load();
  if (chunks.length <= SMALL_DOCUMENT_CHUNKS) return chunks.map(shape);

  // Vectors from a different model cannot be compared, so index again
  const stale = document.embeddingModel !== process.env.GEMINI_EMBEDDING_MODEL;
  if (stale || chunks.some((chunk) => !chunk.vector)) {
    await indexDocument(documentId);
    chunks = await load();
  }

  const index = chunks.map((chunk) => ({ ...shape(chunk), vector: toVector(chunk.vector) }));
  return findRelevant(index, await embedQuestion(question));
}

export async function removeDocument(userId, id) {
  const document = await findDocument(userId, id);
  await db.document.delete({ where: { id: document.id } }); // chunks go with it
  await deleteFile(document.storagePath);
}
