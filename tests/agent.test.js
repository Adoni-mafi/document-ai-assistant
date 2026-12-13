import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import Database from 'better-sqlite3';
import { startApp, client } from './helpers/app.js';

function seedDocument(storageDir, { userId, filename = 'notes.pdf' }) {
  const db = new Database(path.join(storageDir, 'app.db'));
  try {
    const nowMs = Date.now();
    const documentId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO Document (id, userId, name, type, size, storagePath, status, characters, skipped, sections, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(
      documentId,
      userId,
      filename,
      'application/pdf',
      1024,
      `fake/${documentId}.pdf`,
      'ready',
      0,
      0,
      '[]',
      nowMs,
      nowMs,
    );
    return documentId;
  } finally {
    db.close();
  }
}

function seedQuiz(storageDir, { userId, documentId }) {
  const db = new Database(path.join(storageDir, 'app.db'));
  try {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const quizId = crypto.randomUUID();
    const questions = [
      { id: 'q1', prompt: 'Capital of France?', options: ['Paris', 'Rome'], answer: 'Paris' },
      { id: 'q2', prompt: '2 * 3?', options: ['5', '6'], answer: '6' },
    ];
    db.prepare(
      'INSERT INTO Quiz (id, userId, documentId, title, questions, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(quizId, userId, documentId, 'Geography & Math', JSON.stringify(questions), nowIso);
    return quizId;
  } finally {
    db.close();
  }
}

function seedQuizAndPendingAction(
  storageDir,
  { userId, conversationId = null, answers, expiresOffsetMs = 10 * 60 * 1000, status = 'pending' },
) {
  const db = new Database(path.join(storageDir, 'app.db'));
  try {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresMs = nowMs + expiresOffsetMs;

    const quizId = crypto.randomUUID();
    const questions = [
      { id: 'q1', prompt: 'Capital of France?', options: ['Paris', 'Rome'], answer: 'Paris' },
      { id: 'q2', prompt: '2 * 3?', options: ['5', '6'], answer: '6' },
    ];

    db.prepare(
      'INSERT INTO Quiz (id, userId, title, questions, createdAt) VALUES (?, ?, ?, ?, ?)',
    ).run(quizId, userId, 'Geography & Math', JSON.stringify(questions), nowIso);

    let convId = conversationId;
    if (!convId) {
      convId = crypto.randomUUID();
      db.prepare(
        'INSERT INTO Conversation (id, userId, title, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
      ).run(convId, userId, 'Quiz Session', nowIso, nowIso);
    }

    const actionId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO PendingAction (id, userId, conversationId, tool, args, status, expiresAt, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(
      actionId,
      userId,
      convId,
      'save_quiz_result',
      JSON.stringify({ quizId, answers }),
      status,
      expiresMs,
      nowMs,
    );

    return { quizId, conversationId: convId, actionId };
  } finally {
    db.close();
  }
}

describe('Phase 5 agent loop, confirmation, and rate limit flow', () => {
  let app;
  let userA;
  let userB;
  let userAId;
  let userBId;
  let postHeaders;

  before(async () => {
    app = await startApp({ port: 3115, fakeAi: true });
    postHeaders = { Origin: app.base };
    userA = client(app.base);
    userB = client(app.base);

    const regA = await userA('/api/auth/register', {
      method: 'POST',
      headers: postHeaders,
      body: { name: 'User A', email: 'agent-a@example.com', password: 'correct horse' },
    });
    assert.equal(regA.status, 201);
    userAId = regA.body?.user?.id ?? regA.body?.id;

    const regB = await userB('/api/auth/register', {
      method: 'POST',
      headers: postHeaders,
      body: { name: 'User B', email: 'agent-b@example.com', password: 'correct horse' },
    });
    assert.equal(regB.status, 201);
    userBId = regB.body?.user?.id ?? regB.body?.id;
  });

  after(async () => {
    await app?.stop?.();
    app?.remove?.();
  });

  it('rejects unauthenticated confirmation requests', async () => {
    const anon = client(app.base);
    const res = await anon('/api/actions/nonexistent/confirm', {
      method: 'POST',
      headers: postHeaders,
    });
    assert.ok([400, 401, 403].includes(res.status), `Unexpected status: ${res.status}`);
  });

  it('prevents another user from confirming a pending action', async () => {
    const { actionId } = seedQuizAndPendingAction(app.storage, {
      userId: userAId,
      answers: ['Paris', '6'],
    });

    const res = await userB(`/api/actions/${actionId}/confirm`, {
      method: 'POST',
      headers: postHeaders,
    });
    assert.equal(res.status, 404);
  });

  it('confirms a pending quiz action once and records QuizResult', async () => {
    const { actionId, quizId } = seedQuizAndPendingAction(app.storage, {
      userId: userAId,
      answers: ['Paris', '5'],
    });

    const confirmRes = await userA(`/api/actions/${actionId}/confirm`, {
      method: 'POST',
      headers: postHeaders,
    });
    assert.equal(confirmRes.status, 201, `Got ${confirmRes.status}: ${JSON.stringify(confirmRes.body)}`);
    assert.equal(confirmRes.body.status, 'confirmed');
    assert.equal(confirmRes.body.result.quizId, quizId);
    assert.equal(confirmRes.body.result.score, 1);
    assert.equal(confirmRes.body.result.total, 2);

    const replayRes = await userA(`/api/actions/${actionId}/confirm`, {
      method: 'POST',
      headers: postHeaders,
    });
    assert.equal(replayRes.status, 409);
  });

  it('cancels a pending action cleanly', async () => {
    const { actionId } = seedQuizAndPendingAction(app.storage, {
      userId: userAId,
      answers: ['Paris', '6'],
    });

    const cancelRes = await userA(`/api/actions/${actionId}/cancel`, {
      method: 'POST',
      headers: postHeaders,
    });
    assert.equal(cancelRes.status, 200, `Got ${cancelRes.status}: ${JSON.stringify(cancelRes.body)}`);
    assert.equal(cancelRes.body.status, 'cancelled');
  });

  it('rejects expired pending actions with 410', async () => {
    const { actionId } = seedQuizAndPendingAction(app.storage, {
      userId: userAId,
      answers: ['Paris', '6'],
      expiresOffsetMs: -5_000,
    });

    const res = await userA(`/api/actions/${actionId}/confirm`, {
      method: 'POST',
      headers: postHeaders,
    });
    assert.equal(res.status, 410, `Got ${res.status}: ${JSON.stringify(res.body)}`);
  });

  it('executes agent tool calls and records toolActivity', async () => {
    const docId = seedDocument(app.storage, { userId: userAId, filename: 'lecture.pdf' });

    const res = await userA('/api/conversations', {
      method: 'POST',
      headers: postHeaders,
      body: {
        documentId: docId,
        question: 'List my uploaded documents',
        mode: 'agent',
      },
    });

    assert.equal(res.status, 201, `Got ${res.status}: ${JSON.stringify(res.body)}`);
    const assistantMsg = res.body.messages.find((m) => m.role === 'assistant');
    assert.ok(assistantMsg, 'Expected assistant message');
    assert.equal(assistantMsg.mode, 'agent');
    assert.ok(
      Array.isArray(assistantMsg.toolActivity) && assistantMsg.toolActivity.includes('Checking your documents'),
      `Expected toolActivity to include Checking your documents, got ${JSON.stringify(assistantMsg.toolActivity)}`,
    );
  });

  it('creates a pending action via save_quiz_result tool call and confirms it', async () => {
    const docId = seedDocument(app.storage, { userId: userAId, filename: 'quiz-source.pdf' });
    const quizId = seedQuiz(app.storage, { userId: userAId, documentId: docId });

    const convRes = await userA('/api/conversations', {
      method: 'POST',
      headers: postHeaders,
      body: {
        documentId: docId,
        question: 'Start quiz session',
        mode: 'agent',
      },
    });
    assert.equal(convRes.status, 201);
    const convId = convRes.body.id;

    const res = await userA(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      headers: postHeaders,
      body: {
        question: `Save my answers for quizId: ${quizId}`,
        mode: 'agent',
      },
    });

    assert.equal(res.status, 201, `Got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.pendingActions.length, 1);
    const pending = res.body.pendingActions[0];
    assert.equal(pending.requiresConfirmation, true);
    assert.ok(pending.pendingActionId);

    const confirmRes = await userA(`/api/actions/${pending.pendingActionId}/confirm`, {
      method: 'POST',
      headers: postHeaders,
    });
    assert.equal(confirmRes.status, 201);
    assert.equal(confirmRes.body.status, 'confirmed');
    assert.equal(confirmRes.body.result.score, 2);
    assert.equal(confirmRes.body.result.total, 2);
  });

  it('enforces the per-user agent rate limit (10 requests/minute)', async () => {
    const docId = seedDocument(app.storage, { userId: userBId, filename: 'rate-limit.pdf' });

    const first = await userB('/api/conversations', {
      method: 'POST',
      headers: postHeaders,
      body: {
        documentId: docId,
        question: 'List my documents',
        mode: 'agent',
      },
    });
    assert.equal(first.status, 201);
    const convId = first.body.id;

    for (let i = 0; i < 9; i += 1) {
      const res = await userB(`/api/conversations/${convId}/messages`, {
        method: 'POST',
        headers: postHeaders,
        body: {
          question: `List my documents attempt ${i + 2}`,
          mode: 'agent',
        },
      });
      assert.equal(res.status, 201, `Request ${i + 2} failed with ${res.status}`);
    }

    const blocked = await userB(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      headers: postHeaders,
      body: {
        question: 'List my documents attempt 11',
        mode: 'agent',
      },
    });
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.error, /too many requests/i);
  });
});