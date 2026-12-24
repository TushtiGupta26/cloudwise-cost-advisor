import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { calculateEstimate } from '../services/calculator.js';
import {
  listScenariosByUser,
  findScenarioById,
  createScenario,
  deleteScenarioById,
} from '../db/pool.js';

const router = Router();

/**
 * GET /api/scenarios — list all saved scenarios owned by the authenticated user.
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const scenarios = await listScenariosByUser(req.user.id);
    return res.json({ scenarios });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/scenarios/:id — public shareable link endpoint (/scenario/:id).
 * Returns the scenario if it is public OR owned by the requester.
 */
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const scenario = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found. It may have been deleted.' });
    }
    if (!scenario.is_public && (!req.user || req.user.id !== scenario.user_id)) {
      return res.status(403).json({ error: 'You do not have permission to view this scenario.' });
    }
    return res.json({ scenario });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/scenarios — validate & recalculate on the server before saving to Postgres.
 * Never trusts client-supplied cost totals.
 */
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const notes = String(req.body?.notes || '').trim().slice(0, 500);
    const workloadInput = req.body?.workload;

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Scenario name must be between 2 and 100 characters.' });
    }

    const estimate = calculateEstimate(workloadInput);
    if (!estimate.ok) {
      return res.status(400).json({
        error: 'Invalid workload data.',
        details: estimate.errors,
      });
    }

    const scenario = await createScenario({
      userId: req.user.id,
      name,
      notes,
      workload: estimate.workload,
      estimate,
    });

    return res.status(201).json({ scenario });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/scenarios/:id — owner-only delete.
 */
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const deleted = await deleteScenarioById(req.params.id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Scenario not found or not owned by your account.' });
    }
    return res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

export default router;
