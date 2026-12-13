import { getSummary } from '../../services/documentService.js';
import { httpError } from '../../validate.js';

export async function getDocumentSummary(userId, args = {}) {
  const documentId = typeof args.documentId === 'string' ? args.documentId.trim() : '';

  if (!documentId) {
    throw httpError(400, 'documentId is required to get a summary.');
  }

  const summary = await getSummary(userId, documentId);
  return { documentId, summary };
}