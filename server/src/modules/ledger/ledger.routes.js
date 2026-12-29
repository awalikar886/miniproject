import express from 'express';
import {
  createTransaction,
  createTransfer,
  reverseTransaction,
  adjustTransaction,
  settleTransaction,
  listTransactions,
  getTransaction,
  listCategories,
  createCategory,
  listAccounts,
  createAccount,
} from './ledger.controller.js';
import { authenticate, requireRole, requireBusiness } from '../auth/auth.middleware.js';

const router = express.Router();

// Apply auth & tenant check to all ledger routes
router.use(authenticate, requireBusiness);

// Transaction creation (Interface I2)
router.post('/transactions', createTransaction);

// Double-entry transfer (Interface I3)
router.post('/transfers', createTransfer);

// Reversal (Interface I4 - Owner only)
router.post('/transactions/:id/reverse', requireRole('OWNER'), reverseTransaction);

// Adjustment (FR-10 - Owner only)
router.post('/transactions/:id/adjust', requireRole('OWNER'), adjustTransaction);

// Settle pending amount via linked PAYMENT_IN / PAYMENT_OUT (Owner or Staff)
router.post('/transactions/:id/settle', settleTransaction);

// Transaction querying (FR-12)
router.get('/transactions', listTransactions);
router.get('/transactions/:id', getTransaction);

// Category routes (FR-11)
router.get('/categories', listCategories);
router.post('/categories', requireRole('OWNER'), createCategory);

// Account routes
router.get('/accounts', listAccounts);
router.post('/accounts', requireRole('OWNER'), createAccount);

// IMMUTABILITY ENFORCEMENT: AC-06, FR-08, R-10, NFR-05
const rejectMutation = (req, res) => {
  return res.status(405).json({
    success: false,
    code: 'IMMUTABLE_RECORD',
    error: 'Saved entries cannot be changed or deleted. Add a reversal or adjustment entry instead.',
  });
};

router.put('/transactions/:id', rejectMutation);
router.patch('/transactions/:id', rejectMutation);
router.delete('/transactions/:id', rejectMutation);
router.delete('/transactions', rejectMutation);

export default router;
