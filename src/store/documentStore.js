import { randomUUID } from 'node:crypto';

// Kept in memory: everything is lost when the server restarts
const documents = new Map();

export function addDocument(data) {
  const id = randomUUID();
  documents.set(id, { id, ...data });
  return documents.get(id);
}

export function getDocument(id) {
  return documents.get(id);
}

// Returns true if something was deleted
export function deleteDocument(id) {
  return documents.delete(id);
}