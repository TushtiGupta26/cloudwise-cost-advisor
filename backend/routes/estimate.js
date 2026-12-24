import { Router } from 'express';
import { calculateEstimate } from '../services/calculator.js';
import {
  SYSTEM_PARAMS,
  RATE_CARD,
  INPUT_LIMITS,
  WORKLOAD_TEMPLATES,
  DECISION_RULES,
} from '../config/systemParams.js';

const router = Router();

/**
 * GET /api/config
 * Returns the single-source-of-truth config so the frontend always displays the
 * exact system parameters, ABES Cloud rate card, templates, and decision rules.
 */
router.get('/config', (_req, res) => {
  res.json({
    systemParams: SYSTEM_PARAMS,
    rateCard: RATE_CARD,
    inputLimits: INPUT_LIMITS,
    templates: WORKLOAD_TEMPLATES,
    decisionRules: DECISION_RULES,
  });
});

/**
 * POST /api/estimate
 * Mandatory REST API endpoint from Problem 2 PDF.
 * Accepts a workload JSON payload and returns the full cost breakdown,
 * recommendation, 24-hour elasticity simulation, mixed plan, and break-even data.
 */
router.post('/estimate', (req, res) => {
  const result = calculateEstimate(req.body);
  if (!result.ok) {
    return res.status(400).json({
      error: 'Invalid workload input.',
      details: result.errors,
    });
  }
  return res.json(result);
});

export default router;
