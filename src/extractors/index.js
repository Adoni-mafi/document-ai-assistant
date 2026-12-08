import { extractPdf } from './pdf.js';
import { extractDocx } from './docx.js';
import { extractPptx } from './pptx.js';

const EXTRACTORS = { pdf: extractPdf, docx: extractDocx, pptx: extractPptx };
const MAX_CHARACTERS = 200_000;

function extractionError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Every format comes out in the same shape: [{ ref, text }]
export async function extractDocument(type, buffer) {
  let sections;
  try {
    sections = await EXTRACTORS[type](buffer);
  } catch (error) {
    if (error.status) throw error;
    console.warn('Extraction failed:', error.message);
    if (error.name === 'PasswordException') {
      throw extractionError(422, 'That PDF is password protected.');
    }
    throw extractionError(422, 'Could not read that file. It may be damaged or not a real document.');
  }

  const cleaned = sections.map(({ ref, text }) => ({ ref, text: text.trim() }));
  const readable = cleaned.filter((section) => section.text);
  const characters = readable.reduce((sum, section) => sum + section.text.length, 0);

  if (characters === 0) {
    throw extractionError(422, 'No readable text found. Scanned or image-only documents are not supported.');
  }
  if (characters > MAX_CHARACTERS) {
    throw extractionError(413, 'That document has too much text for this app.');
  }

  return { sections: readable, characters, skipped: cleaned.length - readable.length };
}