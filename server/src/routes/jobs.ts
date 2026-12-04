import { Router } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { dbStore } from '../models/store.js';

const router = Router();
router.use(requireAuth);

router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const job = await dbStore.jobs.findById(String(req.params.id));
    if (!job || job.userId !== req.userId) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

router.get('/project/:projectId', async (req: AuthRequest, res, next) => {
  try {
    const jobs = await dbStore.jobs.findAll({ projectId: String(req.params.projectId) });
    res.json({ jobs: jobs.filter((j) => j.userId === req.userId) });
  } catch (err) {
    next(err);
  }
});

export default router;
