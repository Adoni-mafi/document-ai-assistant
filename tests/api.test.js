// Documents without any AI: validation, deletion and error messages
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, client, makePptx } from './helpers/app.js';

let app;
let user;

before(async () => {
  app = await startApp({ port: 3999 });
  user = client(app.base);
  assert.equal((await user.register('files@example.com')).status, 201);
});

after(async () => {
  await app.stop();
  app.remove();
});

test('rejects an unsupported file type', async () => {
  assert.equal((await user.upload('hello', 'notes.txt')).status, 415);
});

test('rejects an empty file', async () => {
  assert.equal((await user.upload('', 'empty.pdf')).status, 400);
});

test('rejects a text file renamed to .pdf', async () => {
  assert.equal((await user.upload('hello', 'fake.pdf')).status, 415);
});

test('keeps documents separate and deletes them', async () => {
  const first = (await user.upload(await makePptx('Apples'), 'a.pptx')).body;
  const second = (await user.upload(await makePptx('Bananas'), 'b.pptx')).body;

  const stored = (await user(`/api/documents/${first.id}`)).body;
  assert.deepEqual(stored.sections, [{ ref: 'Slide 1', text: 'Apples' }]);

  assert.equal((await user(`/api/documents/${first.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await user(`/api/documents/${first.id}`)).status, 404);
  assert.equal((await user(`/api/documents/${second.id}`)).status, 200);
});

test('says so when AI is not configured instead of inventing a summary', async () => {
  const document = (await user.upload(await makePptx('Cherries'), 'c.pptx')).body;
  assert.equal(document.status, 'failed'); // kept, but not indexed yet

  const response = await user(`/api/documents/${document.id}/summary`);
  assert.equal(response.status, 503);
  assert.match(response.body.error, /not set up/);
});

test('rejects an empty question', async () => {
  const document = (await user.upload(await makePptx('Dates'), 'd.pptx')).body;
  const response = await user('/api/conversations', {
    method: 'POST',
    body: { documentId: document.id, question: '   ' },
  });
  assert.equal(response.status, 400);
});
