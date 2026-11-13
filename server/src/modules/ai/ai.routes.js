import express from 'express';
import { explainSummary } from './ai.controller.js';
import { authenticate, requireBusiness } from '../auth/auth.middleware.js';

const router = express.Router();

router.use(authenticate, requireBusiness);

// FR-20: AI plain-language explainer
router.get('/explain-summary', explainSummary);

export default router;
