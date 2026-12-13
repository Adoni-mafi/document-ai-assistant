import { Router } from 'express';
import { db } from '../db/client.js';
import { httpError } from '../validate.js';

const router = Router();

function gradeQuizAnswers(questions, submittedAnswers) {
  const list = Array.isArray(questions) ? questions : [];
  const answers = Array.isArray(submittedAnswers) ? submittedAnswers : [];
  const total = list.length;
  let score = 0;

  for (let i = 0; i < total; i += 1) {
    const expected = String(list[i]?.answer ?? '').trim().toLowerCase();
    const given = String(answers[i] ?? '').trim().toLowerCase();
    if (expected && given && expected === given) {
      score += 1;
    }
  }

  return { score, total };
}

async function loadPendingAction(userId, actionId) {
  const action = await db.pendingAction.findFirst({
    where: { id: actionId, userId },
  });

  if (!action) {
    throw httpError(404, 'Action not found.');
  }

  if (action.status !== 'pending') {
    throw httpError(409, `Action has already been ${action.status}.`);
  }

  if (new Date(action.expiresAt) <= new Date()) {
    await db.pendingAction.update({
      where: { id: action.id },
      data: { status: 'expired' },
    });
    throw httpError(410, 'This confirmation request has expired.');
  }

  return action;
}

router.post('/:id/confirm', async (req, res) => {
  const action = await loadPendingAction(req.user.id, req.params.id);

  if (action.tool !== 'save_quiz_result') {
    throw httpError(400, `Unsupported action tool: ${action.tool}`);
  }

  const quizId = action.args?.quizId;
  const answers = Array.isArray(action.args?.answers) ? action.args.answers : [];

  const quiz = await db.quiz.findFirst({
    where: { id: quizId, userId: req.user.id },
  });

  if (!quiz) {
    throw httpError(404, 'Quiz not found.');
  }

  const { score, total } = gradeQuizAnswers(quiz.questions, answers);

  const [result, updatedAction] = await db.$transaction([
    db.quizResult.create({
      data: {
        userId: req.user.id,
        quizId: quiz.id,
        score,
        total,
        answers,
      },
    }),
    db.pendingAction.update({
      where: { id: action.id },
      data: { status: 'confirmed' },
    }),
  ]);

  res.status(201).json({
    status: updatedAction.status,
    result: {
      id: result.id,
      quizId: result.quizId,
      score: result.score,
      total: result.total,
      createdAt: result.createdAt,
    },
  });
});

router.post('/:id/cancel', async (req, res) => {
  const action = await loadPendingAction(req.user.id, req.params.id);

  const updated = await db.pendingAction.update({
    where: { id: action.id },
    data: { status: 'cancelled' },
  });

  res.json({
    id: updated.id,
    status: updated.status,
  });
});

export default router;