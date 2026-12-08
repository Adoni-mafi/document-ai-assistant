import { getDocumentProxy, extractText } from 'unpdf';

// One section per page
export async function extractPdf(buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  try {
    const { text } = await extractText(pdf, { mergePages: false });
    return text.map((pageText, index) => ({ ref: `Page ${index + 1}`, text: pageText }));
  } finally {
    await pdf.loadingTask.destroy(); // free memory
  }
}