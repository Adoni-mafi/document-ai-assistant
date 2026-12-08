import { Router } from 'express';

const router = Router();

// Placeholder until each feature is built. 501 means "Not Implemented".
function notBuiltYet(req, res) {
  res.status(501).json({ error: 'This feature is not built yet.' });
}

router.post('/upload', notBuiltYet);      // Milestone 4
router.get('/:id', notBuiltYet);          // Milestone 5
router.get('/:id/summary', notBuiltYet);  // Milestone 6
router.post('/:id/chat', notBuiltYet);    // Milestone 8
router.delete('/:id', notBuiltYet);       // Milestone 4

export default router;