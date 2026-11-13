import express from 'express';
import {
  getBalance,
  getStatement,
  getSummary,
  postReconciliation,
  getReconciliations,
  exportPeriodCsv,
} from './balance.controller.js';
import { authenticate, requireBusiness } from '../auth/auth.middleware.js';

const router = express.Router();

router.use(authenticate, requireBusiness);

// Interface I5: derived balance
router.get('/accounts/:id/balance', getBalance);

// Interface I6: drill-down statement with running balance
router.get('/accounts/:id/statement', getStatement);

// Period financial dashboard summary (FR-13)
router.get('/summary', getSummary);

// Interface I7: reconciliation
router.post('/reconciliations', postReconciliation);
router.get('/reconciliations', getReconciliations);

// Export CSV report (FR-18)
router.get('/export-csv', exportPeriodCsv);

export default router;
