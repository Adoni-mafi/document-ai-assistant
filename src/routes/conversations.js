import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { aiLimit } from '../middleware/limits.js';
import { generateAnswer } from '../ai/generate.js';
import { findEvidence } from '../services/documentService.js';
import { validate, httpError } from '../validate.js';

// server.js puts requireUser in front of everything here
const router = Router();

const question = z.string('Send a question of 1 to 500 characters.').trim()
  .min(1, 'Send a question of 1 to 500 characters.')
  .max(500, 'Send a question of 1 to 500 characters.');
const newSchema = z.object({ documentId: z.string('Choose a document.'), question });
const messageSchema = z.object({ question });

const summaryOf = ({ id, title, documentId, updatedAt }) => ({ id, title, documentId, updatedAt });
const messageOf = ({ id, role, content, grounding, sources }) => ({ id, role, content, grounding, sources });

async function findConversation(userId, id) {
  const conversation = await db.conversation.findFirst({ where: { id, userId } });
  if (!conversation) throw httpError(404, 'Conversation not found.');
  return conversation;
}

// Ask Gemini first. Nothing is saved if that fails.
async function answer(userId, documentId, text) {
  const evidence = await findEvidence(userId, documentId, text);
  const reply = await generateAnswer(text, evidence);
  const now = Date.now(); // one millisecond apart keeps the order
  return [
    { role: 'user', content: text, createdAt: new Date(now) },
    {
      role: 'assistant',
      content: reply.answer,
      grounding: reply.found ? 'document' : 'not_found',
      sources: reply.sources,
      createdAt: new Date(now + 1),
    },
  ];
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
router.post('/', aiLimit, async (req, res) => {
  const { documentId, question } = validate(newSchema, req.body);
  const messages = await answer(req.user.id, documentId, question);

  const conversation = await db.conversation.create({
    data: {
      userId: req.user.id,
      documentId,
      title: question.slice(0, 60),
      messages: { create: messages },
    },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });
  res.status(201).json({ ...summaryOf(conversation), messages: conversation.messages.map(messageOf) });
});

router.post('/:id/messages', aiLimit, async (req, res) => {
  const { question } = validate(messageSchema, req.body);
  const conversation = await findConversation(req.user.id, req.params.id);
  if (!conversation.documentId) {
    throw httpError(409, 'The document for this chat was deleted, so it can only be read.');
  }
  const messages = await answer(req.user.id, conversation.documentId, question);

  const [asked, replied] = await db.$transaction([
    ...messages.map((data) => db.message.create({ data: { ...data, conversationId: conversation.id } })),
    db.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } }),
  ]);
  res.status(201).json({ messages: [asked, replied].map(messageOf) });
});

router.delete('/:id', async (req, res) => {
  const conversation = await findConversation(req.user.id, req.params.id);
  await db.conversation.delete({ where: { id: conversation.id } });
  res.status(204).end();
});

export default router;
