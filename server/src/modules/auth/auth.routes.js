import express from 'express';
import {
  register,
  login,
  getProfile,
  createStaff,
  toggleStaffStatus,
  listStaff,
} from './auth.controller.js';
import { authenticate, requireRole, requireBusiness } from './auth.middleware.js';

const router = express.Router();

// Public auth routes
router.post('/register', register);
router.post('/login', login);

// Protected routes (E1)
router.get('/profile', authenticate, getProfile);

// Staff management (Owner only)
router.get('/staff', authenticate, requireBusiness, requireRole('OWNER', 'ADMIN'), listStaff);
router.post('/staff', authenticate, requireBusiness, requireRole('OWNER'), createStaff);
router.patch('/staff/:staffId/status', authenticate, requireBusiness, requireRole('OWNER'), toggleStaffStatus);

export default router;
