import mammoth from 'mammoth';
import { openOfficeZip } from './zip.js';

// Turn "&lt;" and friends back into normal characters
function decodeEntities(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&'); // must be last
}

// One section per heading. Word files have no reliable page numbers.
export async function extractDocx(buffer) {
  await openOfficeZip(buffer, 'word/document.xml');
  const { value: html } = await mammoth.convertToHtml({ buffer });

  const sections = [];
  let current = { ref: 'Start of document', text: '' };

  // Find headings, paragraphs and list items in reading order
  const blocks = html.matchAll(/<(h[1-6]|p|li)>(.*?)(?=<\/\1>|<[uo]l>)/gs);

  for (const [, tag, inner] of blocks) {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;

    if (tag.startsWith('h')) {
      if (current.text) sections.push(current);
      current = { ref: `Section: ${text}`, text: `${text}\n` };
    } else {
      current.text += `${text}\n`;
    }
  }

  if (current.text) sections.push(current);
  return sections;
}