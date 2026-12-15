// Accounts, ownership and saved data
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { startApp, client, makePptx } from './helpers/app.js';

let app;
let alice;
let bob;
let document;
let chat;

const query = (sql, ...values) => {
  const database = new Database(path.join(app.storage, 'app.db'), { readonly: true });
  try {
    return database.prepare(sql).all(...values);
  } finally {
    database.close();
  }
};

before(async () => {
  app = await startApp({ port: 3998, fakeAi: true });
  alice = client(app.base);
  bob = client(app.base);
});

after(async () => {
  await app.stop();
  app.remove();
});

test('private routes need a login', async () => {
  const stranger = client(app.base);
  for (const url of ['/api/documents', '/api/conversations', '/api/auth/me']) {
    assert.equal((await stranger(url)).status, 401, url);
  }
  assert.equal((await stranger.upload(await makePptx('x'), 'x.pptx')).status, 401);
});

test('registers with an HTTP-only cookie and a hashed password', async () => {
  const response = await alice.register('Alice@Example.com');
  assert.equal(response.status, 201);
  assert.match(response.setCookie, /HttpOnly/);
  assert.match(response.setCookie, /SameSite=Lax/);
  assert.equal(response.body.email, 'alice@example.com');
  assert.equal(response.body.passwordHash, undefined);

  const [row] = query('SELECT passwordHash FROM User');
  assert.ok(!row.passwordHash.includes('correct horse'));
  assert.equal((await bob.register('bob@example.com')).status, 201);
});

test('refuses bad registration and login details', async () => {
  const stranger = client(app.base);
  assert.equal((await stranger.register('alice@example.com')).status, 409);
  const short = await stranger('/api/auth/register', {
    method: 'POST', body: { name: 'A', email: 'a@b.co', password: 'short' },
  });
  assert.equal(short.status, 400);
  const wrong = await stranger('/api/auth/login', {
    method: 'POST', body: { email: 'alice@example.com', password: 'wrong password' },
  });
  assert.equal(wrong.status, 401);
});

test('saves a document, its file, its vectors and a conversation', async () => {
  document = (await alice.upload(await makePptx('Secret apples'), 'a.pptx')).body;
  assert.equal(document.status, 'ready');
  assert.equal(query('SELECT length(vector) AS size FROM DocumentChunk')[0].size, 12);

  const [{ storagePath }] = query('SELECT storagePath FROM Document');
  assert.ok(existsSync(path.join(app.storage, storagePath)));

  const created = await alice('/api/conversations', {
    method: 'POST', body: { documentId: document.id, question: 'What is it about?' },
  });
  assert.equal(created.status, 201);
  chat = created.body;
  const next = await alice(`/api/conversations/${chat.id}/messages`, {
    method: 'POST', body: { question: 'And then?' },
  });
  assert.equal(next.status, 201);

  const saved = (await alice(`/api/conversations/${chat.id}`)).body;
  assert.deepEqual(saved.messages.map((m) => m.role), ['user', 'assistant', 'user', 'assistant']);
  assert.equal(saved.messages[1].sources[0].ref, 'Slide 1');
});

test('one user cannot see, ask about or delete another user\'s data', async () => {
  assert.deepEqual((await bob('/api/documents')).body, []);
  assert.deepEqual((await bob('/api/conversations')).body, []);

  const attempts = [
    [`/api/documents/${document.id}`],
    [`/api/documents/${document.id}/summary`],
    [`/api/documents/${document.id}`, { method: 'DELETE' }],
    [`/api/conversations/${chat.id}`],
    [`/api/conversations/${chat.id}`, { method: 'DELETE' }],
    [`/api/conversations/${chat.id}/messages`, { method: 'POST', body: { question: 'Hi' } }],
    ['/api/conversations', { method: 'POST', body: { documentId: document.id, question: 'Hi' } }],
  ];
  for (const [url, options] of attempts) {
    assert.equal((await bob(url, options)).status, 404, `${options?.method ?? 'GET'} ${url}`);
  }
  assert.equal((await alice(`/api/documents/${document.id}`)).status, 200);
});

test('refuses changes sent from another website', async () => {
  const response = await alice(`/api/documents/${document.id}`, {
    method: 'DELETE', headers: { Origin: 'https://evil.example' },
  });
  assert.equal(response.status, 403);
});

test('keeps everything after a restart', async () => {
  await app.stop();
  app = await startApp({ port: 3998, fakeAi: true, storage: app.storage });

  assert.equal((await alice('/api/documents')).body.length, 1);
  assert.equal((await alice(`/api/conversations/${chat.id}`)).body.messages.length, 4);
});

test('deleting a document removes its file and chunks but keeps the chat', async () => {
  const [{ storagePath }] = query('SELECT storagePath FROM Document');
  assert.equal((await alice(`/api/documents/${document.id}`, { method: 'DELETE' })).status, 204);

  assert.ok(!existsSync(path.join(app.storage, storagePath)));
  assert.equal(query('SELECT * FROM DocumentChunk').length, 0);
  assert.equal((await alice(`/api/conversations/${chat.id}`)).body.documentId, null);
  const more = await alice(`/api/conversations/${chat.id}/messages`, {
    method: 'POST', body: { question: 'Still there?' },
  });
  assert.equal(more.status, 409);

  assert.equal((await alice(`/api/conversations/${chat.id}`, { method: 'DELETE' })).status, 204);
  assert.equal(query('SELECT * FROM Message').length, 0);
});

test('logging out ends the session on the server', async () => {
  const stolen = (await bob('/api/auth/login', {
    method: 'POST', body: { email: 'bob@example.com', password: 'correct horse' },
  })).setCookie.split(';')[0];
  assert.equal((await bob('/api/auth/logout', { method: 'POST' })).status, 204);

  const replay = await client(app.base)('/api/auth/me', { headers: { cookie: stolen } });
  assert.equal(replay.status, 401);
});
