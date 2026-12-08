import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import JSZip from 'jszip';

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}/api/documents`;
let server;

// Start a real copy of the app. The key is blank, so no AI calls are made.
before(async () => {
  server = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(import.meta.dirname, '..'),
    env: { ...process.env, PORT: String(PORT), GEMINI_API_KEY: '' },
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', resolve); // it printed "Server running"
    server.on('exit', () => reject(new Error('Server did not start')));
  });
});

after(() => server.kill());

// Build a tiny one-slide presentation in memory
async function makePptx(text) {
  const zip = new JSZip();
  zip.file('ppt/presentation.xml',
    '<p:presentation><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>');
  zip.file('ppt/_rels/presentation.xml.rels',
    '<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/></Relationships>');
  zip.file('ppt/slides/slide1.xml', `<p:sld><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:sld>`);
  return zip.generateAsync({ type: 'nodebuffer' });
}

function upload(content, name) {
  const form = new FormData();
  form.append('document', new Blob([content]), name);
  return fetch(`${BASE}/upload`, { method: 'POST', body: form });
}

test('rejects an unsupported file type', async () => {
  assert.equal((await upload('hello', 'notes.txt')).status, 415);
});

test('rejects an empty file', async () => {
  assert.equal((await upload('', 'empty.pdf')).status, 400);
});

test('rejects a text file renamed to .pdf', async () => {
  assert.equal((await upload('hello', 'fake.pdf')).status, 415);
});

test('keeps documents separate and deletes them', async () => {
  const first = await (await upload(await makePptx('Apples'), 'a.pptx')).json();
  const second = await (await upload(await makePptx('Bananas'), 'b.pptx')).json();

  const stored = await (await fetch(`${BASE}/${first.id}`)).json();
  assert.deepEqual(stored.sections, [{ ref: 'Slide 1', text: 'Apples' }]);

  assert.equal((await fetch(`${BASE}/${first.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(`${BASE}/${first.id}`)).status, 404);
  assert.equal((await fetch(`${BASE}/${second.id}`)).status, 200);
});

test('says so when AI is not configured instead of inventing a summary', async () => {
  const document = await (await upload(await makePptx('Cherries'), 'c.pptx')).json();
  const response = await fetch(`${BASE}/${document.id}/summary`);

  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /not set up/);
});

test('rejects an empty question', async () => {
  const document = await (await upload(await makePptx('Dates'), 'd.pptx')).json();
  const response = await fetch(`${BASE}/${document.id}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: '   ' }),
  });

  assert.equal(response.status, 400);
});