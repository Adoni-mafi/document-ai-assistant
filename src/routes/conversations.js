import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { aiLimit, agentUserLimit } from '../middleware/limits.js';
import { generateAnswer } from '../ai/generate.js';
import { findEvidence } from '../services/documentService.js';
import { runAgent } from '../agent/loop.js';
import { validate, httpError } from '../validate.js';

// server.js puts requireUser in front of everything here
const router = Router();

const question = z
  .string('Send a question of 1 to 500 characters.')
  .trim()
  .min(1, 'Send a question of 1 to 500 characters.')
  .max(500, 'Send a question of 1 to 500 characters.');
const modeSchema = z.enum(['chat', 'agent']).optional().default('chat');
const newSchema = z.object({
  documentId: z.string('Choose a document.'),
  question,
  mode: modeSchema,
});
const messageSchema = z.object({
  question,
  mode: modeSchema,
});

const summaryOf = ({ id, title, documentId, updatedAt }) => ({ id, title, documentId, updatedAt });
const messageOf = ({ id, role, mode, content, grounding, sources, toolActivity }) => ({
  id,
  role,
  mode,
  content,
  grounding,
  sources,
  toolActivity,
});

async function findConversation(userId, id) {
  const conversation = await db.conversation.findFirst({ where: { id, userId } });
  if (!conversation) throw httpError(404, 'Conversation not found.');
  return conversation;
}

// Ask Gemini first. Nothing is saved if that fails.
async function answerChat(userId, documentId, text) {
  const evidence = await findEvidence(userId, documentId, text);
  const reply = await generateAnswer(text, evidence);
  const now = Date.now(); // one millisecond apart keeps the order
  return {
    messages: [
      { role: 'user', mode: 'chat', content: text, createdAt: new Date(now) },
      {
        role: 'assistant',
        mode: 'chat',
        content: reply.answer,
        grounding: reply.found ? 'document' : 'not_found',
        sources: reply.sources,
        createdAt: new Date(now + 1),
      },
    ],
    pendingActions: [],
  };
}

async function answerAgent(userId, conversationId, documentId, text, history = []) {
  const result = await runAgent({
    userId,
    conversationId,
    documentId,
    question: text,
    history,
  });
  const now = Date.now();
  return {
    messages: [
      { role: 'user', mode: 'agent', content: text, createdAt: new Date(now) },
      {
        role: 'assistant',
        mode: 'agent',
        content: result.answer,
        toolActivity: result.activity,
        createdAt: new Date(now + 1),
      },
    ],
    pendingActions: result.pendingActions ?? [],
  };
}

function checkAgentLimit(req, res, next) {
  if (req.body?.mode === 'agent') {
    return agentUserLimit(req, res, next);
  }
  return next();
}

router.get('/', async (req, res) => {
  const list = await db.conversation.findMany({
    where: { userId: req.user.id },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });
  res.json(list.map(summaryOf));
});

router.get('/:id', async (req, res) => {
  const conversation = await findConversation(req.user.id, req.params.id);
  const messages = await db.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ ...summaryOf(conversation), messages: messages.map(messageOf) });
});

// A conversation is created together with its first question and answer
router.post('/', aiLimit, checkAgentLimit, async (req, res) => {
  const { documentId, question, mode } = validate(newSchema, req.body);

  const built =
    mode === 'agent'
      ? await answerAgent(req.user.id, null, documentId, question, [])
      : await answerChat(req.user.id, documentId, question);

  const conversation = await db.conversation.create({
    data: {
      userId: req.user.id,
      documentId,
      title: question.slice(0, 60),
      messages: { create: built.messages },
    },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  for (const action of built.pendingActions) {
    if (action.pendingActionId) {
      await db.pendingAction.updateMany({
        where: { id: action.pendingActionId, userId: req.user.id },
        data: { conversationId: conversation.id },
      });
    }
  }

  res.status(201).json({
    ...summaryOf(conversation),
    messages: conversation.messages.map(messageOf),
    pendingActions: built.pendingActions,
  });
});

router.post('/:id/messages', aiLimit, checkAgentLimit, async (req, res) => {
  const { question, mode } = validate(messageSchema, req.body);
  const conversation = await findConversation(req.user.id, req.params.id);

  let built;
  if (mode === 'agent') {
    const priorMessages = await db.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: { role: true, content: true },
    });
    built = await answerAgent(
      req.user.id,
      conversation.id,
      conversation.documentId ?? null,
      question,
      priorMessages,
    );
  } else {
    if (!conversation.documentId) {
      throw httpError(409, 'The document for this chat was deleted, so it can only be read.');
    }
    built = await answerChat(req.user.id, conversation.documentId, question);
  }

  const [asked, replied] = await db.$transaction([
    ...built.messages.map((data) =>
      db.message.create({ data: { ...data, conversationId: conversation.id } }),
    ),
    db.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } }),
  ]);

  res.status(201).json({
    messages: [asked, replied].map(messageOf),
    pendingActions: built.pendingActions,
  });
});

router.delete('/:id', async (req, res) => {
  const conversation = await findConversation(req.user.id, req.params.id);
  await db.conversation.delete({ where: { id: conversation.id } });
  res.status(204).end();
});

export default router;