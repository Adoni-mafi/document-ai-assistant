import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkSections } from '../src/rag/chunker.js';
import { cosineSimilarity, findRelevant } from '../src/rag/retriever.js';

test('long text is split into small chunks that keep their reference', () => {
  const text = 'word '.repeat(600).trim();
  const chunks = chunkSections([{ ref: 'Page 1', text }]);

  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.text.length <= 1000 && c.ref === 'Page 1'));
});

test('chunks never mix two sections', () => {
  const chunks = chunkSections([
    { ref: 'Slide 1', text: 'cats' },
    { ref: 'Slide 2', text: 'dogs' },
  ]);

  assert.deepEqual(chunks.map((c) => [c.ref, c.text]), [['Slide 1', 'cats'], ['Slide 2', 'dogs']]);
});

test('text with no spaces still gets split', () => {
  const chunks = chunkSections([{ ref: 'Page 1', text: 'x'.repeat(2500) }]);
  assert.equal(chunks.length, 3);
});

test('similar vectors score higher than different ones', () => {
  assert.ok(cosineSimilarity([1, 0], [1, 0.1]) > cosineSimilarity([1, 0], [0, 1]));
});

test('the best match comes first', () => {
  const index = [{ id: 1, vector: [0, 1] }, { id: 2, vector: [1, 0] }];
  assert.equal(findRelevant(index, [1, 0], 1)[0].id, 2);
});