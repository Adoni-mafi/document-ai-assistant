import { db } from '../../db/client.js';
import { AGENT_LIMITS } from '../limits.js';
import { httpError } from '../../validate.js';

export async function saveQuizResult(userId, conversationId, args = {}) {
  const quizId = typeof args.quizId === 'string' ? args.quizId.trim() : '';
  const answers = Array.isArray(args.answers) ? args.answers.map((a) => String(a)) : null;

  if (!quizId || !answers) {
    throw httpError(400, 'quizId and answers array are required to save a quiz result.');
  }

  if (!conversationId) {
    throw httpError(400, 'A conversationId is required to propose a confirmed action.');
  }

  const quiz = await db.quiz.findFirst({
    where: { id: quizId, userId },
    select: { id: true, title: true },
  });
  if (!quiz) {
    throw httpError(404, 'Quiz not found.');
  }

  const conversation = await db.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true },
  });
  if (!conversation) {
    throw httpError(404, 'Conversation not found.');
  }

  const expiresAt = new Date(Date.now() + AGENT_LIMITS.pendingActionTtlMs);
  const pending = await db.pendingAction.create({
    data: {
      userId,
      conversationId: conversation.id,
      tool: 'save_quiz_result',
      args: { quizId: quiz.id, answers },
      status: 'pending',
      expiresAt,
    },
  });

  return {
    requiresConfirmation: true,
    pendingActionId: pending.id,
    tool: pending.tool,
    quizId: quiz.id,
    quizTitle: quiz.title,
    answerCount: answers.length,
    expiresAt: pending.expiresAt.toISOString(),
    message: 'Confirmation required before saving this quiz result.',
  };
}