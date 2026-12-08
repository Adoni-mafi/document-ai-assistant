import { randomUUID } from 'node:crypto';

const MAX_DOCUMENTS = 10;
const MAX_IDLE_MS = 60 * 60 * 1000; // one hour

// Kept in memory: everything is lost when the server restarts
const documents = new Map();

// Forget documents nobody has used for a while
function removeExpired() {
  const oldest = Date.now() - MAX_IDLE_MS;
  for (const [id, document] of documents) {
    if (document.lastUsed < oldest) documents.delete(id);
  }
}

// Check once a minute. unref() lets the program exit normally.
setInterval(removeExpired, 60_000).unref();

export function addDocument(data) {
  // If full, drop the document that has been unused the longest
  if (documents.size >= MAX_DOCUMENTS) {
    const [stalest] = [...documents.values()].sort((a, b) => a.lastUsed - b.lastUsed);
    documents.delete(stalest.id);
  }

  const id = randomUUID();
  documents.set(id, { ...data, id, lastUsed: Date.now() });
  return documents.get(id);
}

export function getDocument(id) {
  removeExpired();
  const document = documents.get(id);
  if (document) document.lastUsed = Date.now();
  return document;
}

// Returns true if something was deleted
export function deleteDocument(id) {
  return documents.delete(id);
}