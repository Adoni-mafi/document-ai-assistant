import { findEvidence } from '../../services/documentService.js';
import { httpError } from '../../validate.js';

export async function searchDocuments(userId, args = {}) {
  const documentId = typeof args.documentId === 'string' ? args.documentId.trim() : '';
  const query = typeof args.query === 'string' ? args.query.trim() : '';

  if (!documentId || !query) {
    throw httpError(400, 'Both documentId and query are required to search documents.');
  }

  const evidence = await findEvidence(userId, documentId, query);
  return {
    documentId,
    query,
    passages: evidence.map(({ id, ref, text }) => ({
      id,
      ref,
      text: text.slice(0, 1200),
    })),
  };
}