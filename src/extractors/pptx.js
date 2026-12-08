import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { openOfficeZip } from './zip.js';

const parser = new XMLParser({
  preserveOrder: true,      // keep text in its original order
  ignoreAttributes: false,  // we need ids, which are attributes
  attributeNamePrefix: '',
  parseTagValue: false,     // keep "007" as text, not the number 7
  trimValues: false,        // keep spaces between words
  htmlEntities: true,
});

// Find every element with this tag name, however deeply nested
function findAll(nodes, tagName, found = []) {
  for (const node of nodes) {
    for (const [key, value] of Object.entries(node)) {
      if (key === tagName) found.push(node);
      if (Array.isArray(value)) findAll(value, tagName, found);
    }
  }
  return found;
}

async function readXml(zip, fileName) {
  const file = zip.file(fileName);
  if (!file) throw new Error(`Missing ${fileName}`);
  return parser.parse(await file.async('string'));
}

// The visible text of one paragraph
function paragraphText(paragraph) {
  return findAll(paragraph['a:p'], 'a:t')
    .map((node) => node['a:t'].map((part) => part['#text'] ?? '').join(''))
    .join('');
}

// One section per slide
export async function extractPptx(buffer) {
  const zip = await openOfficeZip(buffer, 'ppt/presentation.xml');

  // File names do not tell us the slide order, so read it from the presentation
  const presentation = await readXml(zip, 'ppt/presentation.xml');
  const rels = await readXml(zip, 'ppt/_rels/presentation.xml.rels');

  const targets = new Map(
    findAll(rels, 'Relationship').map((node) => [node[':@'].Id, node[':@'].Target]),
  );

  const sections = [];
  const slideIds = findAll(presentation, 'p:sldId');

  for (const [index, slideId] of slideIds.entries()) {
    const target = targets.get(slideId[':@']['r:id']);
    const fileName = target.startsWith('/')
      ? target.slice(1)
      : path.posix.join('ppt', target);

    const slide = await readXml(zip, fileName);
    const text = findAll(slide, 'a:p').map(paragraphText).filter(Boolean).join('\n');
    sections.push({ ref: `Slide ${index + 1}`, text });
  }

  return sections;
}