import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../../models/user.model.js';
import Business from '../../models/business.model.js';
import Account from '../../models/account.model.js';
import Category from '../../models/category.model.js';
import AuditEvent from '../../models/auditEvent.model.js';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';
const BCRYPT_SALT_ROUNDS = 10;

/**
 * Register a new user and (if OWNER) initialize their business entity with default accounts & categories.
 */
export async function register(req, res) {
  try {
    const { name, email, password, businessName, businessCategory, role = 'OWNER', phone, address } = req.body;

    if (!name || !name.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Name is required.' });
    }

    if (!email || !email.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Email is required.' });
    }

    if (!password || password.length < 8) {
      return res.status(422).json({
        success: false,
        code: 'VALIDATION_ERROR',
        error: 'Password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_IN_USE',
        error: 'Email already in use. Please use another email or sign in.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    if (role === 'OWNER') {
      const bName = businessName && businessName.trim() ? businessName.trim() : `${name.trim()}'s Business`;

      // Create owner user record first
      const user = new User({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'OWNER',
        status: 'ACTIVE',
      });
      await user.save();

      // Create business entity
      const business = new Business({
        name: bName,
        ownerId: user._id,
        category: businessCategory || 'Retail & Local Commerce',
        phone: phone || '',
        address: address || '',
      });
      await business.save();

      // Update user with businessId
      user.businessId = business._id;
      await user.save();

      // Initialize standard default accounts for local business
      const cashAccount = await Account.create({
        businessId: business._id,
        name: 'Cash in Hand (Counter)',
        kind: 'CASH',
        isDefault: true,
      });

      const bankAccount = await Account.create({
        businessId: business._id,
        name: 'Primary Current/Bank Account',
        kind: 'BANK',
        isDefault: false,
      });

      const upiAccount = await Account.create({
        businessId: business._id,
        name: 'Shop UPI / QR Digital Wallet',
        kind: 'WALLET',
        isDefault: false,
      });

      // Initialize default business categories
      const defaultCategories = [
        { name: 'Daily Store Sales', flow: 'INCOME' },
        { name: 'Wholesale & Bulk Orders', flow: 'INCOME' },
        { name: 'Customer Credit Payment Received', flow: 'INCOME' },
        { name: 'Inventory & Stock Purchases', flow: 'EXPENSE' },
        { name: 'Shop Rent & Utilities', flow: 'EXPENSE' },
        { name: 'Staff Wages & Daily Allowances', flow: 'EXPENSE' },
        { name: 'Store Supplies & Maintenance', flow: 'EXPENSE' },
        { name: 'Customer Refund', flow: 'NEUTRAL' },
        { name: 'Inter-Account Transfer', flow: 'NEUTRAL' },
      ];

      for (const cat of defaultCategories) {
        await Category.create({
          businessId: business._id,
          name: cat.name,
          flow: cat.flow,
          isActive: true,
        });
      }

      // Audit registration
      await AuditEvent.create({
        businessId: business._id,
        actorId: user._id,
        action: 'LOGIN_SUCCESS',
        entityType: 'User',
        entityId: user._id,
        after: { email: user.email, role: user.role, businessName: business.name },
        notes: 'User registered and business workspace initialized.',
      });

      const token = jwt.sign(
        { userId: user._id, businessId: business._id, role: user.role },
        JWT_SECRET,
        { expiresIn: '8h' }
      );

      return res.status(201).json({
        success: true,
        message: 'Account and business workspace registered successfully.',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        business: {
          id: business._id,
          name: business.name,
          currency: business.currency,
        },
        accounts: [cashAccount, bankAccount, upiAccount],
      });
    } else if (role === 'ADMIN') {
      const user = new User({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      });
      await user.save();

      const token = jwt.sign(
        { userId: user._id, businessId: null, role: 'ADMIN' },
        JWT_SECRET,
        { expiresIn: '8h' }
      );

      return res.status(201).json({
        success: true,
        message: 'Administrator account registered.',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } else {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        error: 'Staff accounts must be created by a Business Owner.',
      });
    }
  } catch (err) {
    console.error('Registration error:', err);
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Log in with email and password, returning 8-hour JWT token and writing audit log.
 */
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(422).json({
        success: false,
        code: 'VALIDATION_ERROR',
        error: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      await AuditEvent.create({
        action: 'LOGIN_FAILED',
        entityType: 'User',
        notes: `Login attempt with non-existent email: ${normalizedEmail}`,
      });
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid email or password.',
      });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: 'Your account has been suspended. Please contact platform support.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await AuditEvent.create({
        businessId: user.businessId || null,
        actorId: user._id,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user._id,
        notes: 'Password verification failed.',
      });
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid email or password.',
      });
    }

    // Success: issue 8h JWT token
    const token = jwt.sign(
      { userId: user._id, businessId: user.businessId, role: user.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    await AuditEvent.create({
      businessId: user.businessId || null,
      actorId: user._id,
      action: 'LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user._id,
      notes: `User logged in from ${req.ip || 'client'}`,
    });

    let business = null;
    let accounts = [];
    if (user.businessId) {
      business = await Business.findById(user.businessId).lean();
      accounts = await Account.find({ businessId: user.businessId, status: 'ACTIVE' }).lean();
    }

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      business: business
        ? {
            id: business._id,
            name: business.name,
            currency: business.currency,
            phone: business.phone,
            address: business.address,
            category: business.category,
          }
        : null,
      accounts,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Get profile of currently authenticated user & business
 */
export async function getProfile(req, res) {
  try {
    const user = await User.findById(req.ctx.userId).select('-passwordHash').lean();
    let business = null;
    let accounts = [];
    let categories = [];

    if (req.ctx.businessId) {
      business = await Business.findById(req.ctx.businessId).lean();
      accounts = await Account.find({ businessId: req.ctx.businessId }).lean();
      categories = await Category.find({ businessId: req.ctx.businessId, isActive: true }).lean();
    }

    return res.json({
      success: true,
      user,
      business,
      accounts,
      categories,
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Add staff member for owner's business (FR-05)
 */
export async function createStaff(req, res) {
  try {
    const { name, email, password } = req.body;

    if (!name || !name.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Staff name is required.' });
    }
    if (!email || !email.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Staff email is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Password must be at least 8 characters long.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, code: 'EMAIL_IN_USE', error: 'Email already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const staffUser = new User({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'STAFF',
      businessId: req.ctx.businessId,
      status: 'ACTIVE',
    });
    await staffUser.save();

    await AuditEvent.create({
      businessId: req.ctx.businessId,
      actorId: req.ctx.userId,
      action: 'STAFF_CREATED',
      entityType: 'User',
      entityId: staffUser._id,
      after: { name: staffUser.name, email: staffUser.email, role: 'STAFF' },
      notes: `Staff account created by owner ${req.ctx.name}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Staff account created successfully.',
      staff: {
        id: staffUser._id,
        name: staffUser.name,
        email: staffUser.email,
        role: staffUser.role,
        status: staffUser.status,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Toggle staff active/suspended status (FR-05)
 */
export async function toggleStaffStatus(req, res) {
  try {
    const { staffId } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Status must be ACTIVE or SUSPENDED.' });
    }

    const staffUser = await User.findOne({ _id: staffId, businessId: req.ctx.businessId });
    if (!staffUser) {
      return res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'Staff account not found in this business.' });
    }

    const prevStatus = staffUser.status;
    staffUser.status = status;
    await staffUser.save();

    await AuditEvent.create({
      businessId: req.ctx.businessId,
      actorId: req.ctx.userId,
      action: 'STAFF_DEACTIVATED',
      entityType: 'User',
      entityId: staffUser._id,
      before: { status: prevStatus },
      after: { status },
      notes: `Staff status changed from ${prevStatus} to ${status} by ${req.ctx.name}`,
    });

    return res.json({
      success: true,
      message: `Staff status successfully updated to ${status}.`,
      staff: {
        id: staffUser._id,
        name: staffUser.name,
        email: staffUser.email,
        status: staffUser.status,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * List staff accounts for current business
 */
export async function listStaff(req, res) {
  try {
    const staff = await User.find({ businessId: req.ctx.businessId, role: 'STAFF' })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, staff });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}
