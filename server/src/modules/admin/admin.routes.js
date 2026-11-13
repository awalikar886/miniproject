import express from 'express';
import { listAllBusinesses, toggleBusinessStatus, getAuditEvents } from './admin.controller.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

// Audit history view for owners, accountants and admins (FR-16)
router.get('/audit-events', getAuditEvents);

// Platform Admin specific routes (FR-19)
router.get('/businesses', requireRole('ADMIN'), listAllBusinesses);
router.patch('/businesses/:id/status', requireRole('ADMIN'), toggleBusinessStatus);

export default router;
