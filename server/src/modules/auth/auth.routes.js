import express from 'express';
import {
  register,
  login,
  getProfile,
  createStaff,
  toggleStaffStatus,
  listStaff,
  updateStaffSalary,
  payStaffSalary,
  getStaffSalaryHistory,
} from './auth.controller.js';
import { authenticate, requireRole, requireBusiness } from './auth.middleware.js';

const router = express.Router();

// Public auth routes
router.post('/register', register);
router.post('/login', login);

// Protected routes (E1)
router.get('/profile', authenticate, getProfile);

// Staff management & salary payroll (Owner only for mutations)
router.get('/staff', authenticate, requireBusiness, requireRole('OWNER', 'ADMIN'), listStaff);
router.post('/staff', authenticate, requireBusiness, requireRole('OWNER'), createStaff);
router.patch('/staff/:staffId/status', authenticate, requireBusiness, requireRole('OWNER'), toggleStaffStatus);
router.patch('/staff/:staffId/salary', authenticate, requireBusiness, requireRole('OWNER'), updateStaffSalary);
router.post('/staff/:staffId/pay-salary', authenticate, requireBusiness, requireRole('OWNER'), payStaffSalary);
router.get('/staff/:staffId/salary-history', authenticate, requireBusiness, requireRole('OWNER', 'ADMIN'), getStaffSalaryHistory);

export default router;
