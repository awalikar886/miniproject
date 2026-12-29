import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../../models/user.model.js';
import Business from '../../models/business.model.js';
import Account from '../../models/account.model.js';
import Category from '../../models/category.model.js';
import AuditEvent from '../../models/auditEvent.model.js';
import Transaction from '../../models/transaction.model.js';
import { postTransaction } from '../ledger/ledger.service.js';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';
const BCRYPT_SALT_ROUNDS = 10;

function parseSalaryMinor(monthlySalaryMinor, monthlySalaryRupees) {
  if (monthlySalaryMinor !== undefined && monthlySalaryMinor !== null && monthlySalaryMinor !== '') {
    const val = Number(monthlySalaryMinor);
    if (!Number.isInteger(val) || val < 0 || val > 1000000000) {
      return { error: 'Monthly salary must be between ₹0 and ₹1,00,00,000.' };
    }
    return { value: val };
  }
  if (monthlySalaryRupees === undefined || monthlySalaryRupees === null || monthlySalaryRupees === '') {
    return { value: 0 };
  }
  const str = String(monthlySalaryRupees).trim();
  const parsed = Number(str);
  const dec = str.includes('.') ? str.split('.')[1].length : 0;
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 10000000 || dec > 2) {
    return { error: 'Monthly salary must be between ₹0 and ₹1,00,00,000 with at most 2 decimals.' };
  }
  return { value: Math.round(parsed * 100) };
}

function getMonthKeyAndLabel(dateOrKey) {
  let year;
  let monthIndex;
  if (typeof dateOrKey === 'string' && /^\d{4}-\d{2}$/.test(dateOrKey.trim())) {
    const [y, m] = dateOrKey.trim().split('-').map(Number);
    year = y;
    monthIndex = m - 1;
  } else {
    const d = dateOrKey ? new Date(dateOrKey) : new Date();
    year = d.getFullYear();
    monthIndex = d.getMonth();
  }
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const label = new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  return { monthKey, label, year, monthIndex };
}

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
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        error: 'Administrator accounts cannot be self-registered. Contact system administration.',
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
    const { email, password, storeName } = req.body;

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
      business = await Business.findById(user.businessId);
      const trimmedStoreName = typeof storeName === 'string' ? storeName.trim().slice(0, 120) : '';
      const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedStoreName);
      if (business && trimmedStoreName && !looksLikeEmail && user.role === 'OWNER') {
        business.name = trimmedStoreName;
        await business.save();
      }
      if (business) business = business.toObject();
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
    const { name, email, password, designation, monthlySalaryMinor, monthlySalaryRupees } = req.body;

    if (!name || !name.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Staff name is required.' });
    }
    if (!email || !email.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Staff email is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Password must be at least 8 characters long.' });
    }

    const salaryCheck = parseSalaryMinor(monthlySalaryMinor, monthlySalaryRupees);
    if (salaryCheck.error) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: salaryCheck.error });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, code: 'EMAIL_IN_USE', error: 'Email already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const cleanDesignation = designation && designation.trim() ? designation.trim().slice(0, 60) : 'Cashier';

    const staffUser = new User({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'STAFF',
      businessId: req.ctx.businessId,
      designation: cleanDesignation,
      monthlySalaryMinor: salaryCheck.value,
      status: 'ACTIVE',
    });
    await staffUser.save();

    await AuditEvent.create({
      businessId: req.ctx.businessId,
      actorId: req.ctx.userId,
      action: 'STAFF_CREATED',
      entityType: 'User',
      entityId: staffUser._id,
      after: {
        name: staffUser.name,
        email: staffUser.email,
        role: 'STAFF',
        designation: staffUser.designation,
        monthlySalaryMinor: staffUser.monthlySalaryMinor,
      },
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
        designation: staffUser.designation,
        monthlySalaryMinor: staffUser.monthlySalaryMinor,
        status: staffUser.status,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Update staff designation and monthly salary
 */
export async function updateStaffSalary(req, res) {
  try {
    const { staffId } = req.params;
    const { designation, monthlySalaryMinor, monthlySalaryRupees } = req.body;

    const staffUser = await User.findOne({ _id: staffId, businessId: req.ctx.businessId, role: 'STAFF' });
    if (!staffUser) {
      return res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'Staff account not found in this business.' });
    }

    const salaryCheck = parseSalaryMinor(monthlySalaryMinor, monthlySalaryRupees);
    if (salaryCheck.error) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: salaryCheck.error });
    }

    const before = {
      designation: staffUser.designation || 'Cashier',
      monthlySalaryMinor: staffUser.monthlySalaryMinor || 0,
    };

    if (designation !== undefined) {
      staffUser.designation = designation.trim() ? designation.trim().slice(0, 60) : 'Cashier';
    }
    staffUser.monthlySalaryMinor = salaryCheck.value;
    await staffUser.save();

    await AuditEvent.create({
      businessId: req.ctx.businessId,
      actorId: req.ctx.userId,
      action: 'STAFF_UPDATED',
      entityType: 'User',
      entityId: staffUser._id,
      before,
      after: {
        designation: staffUser.designation,
        monthlySalaryMinor: staffUser.monthlySalaryMinor,
      },
      notes: `Updated salary/designation for ${staffUser.name} by ${req.ctx.name}`,
    });

    return res.json({
      success: true,
      message: 'Staff salary details updated.',
      staff: {
        id: staffUser._id,
        name: staffUser.name,
        email: staffUser.email,
        designation: staffUser.designation,
        monthlySalaryMinor: staffUser.monthlySalaryMinor,
        status: staffUser.status,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Pay salary to a staff member by posting an immutable EXPENSE ledger transaction
 */
export async function payStaffSalary(req, res) {
  try {
    const { staffId } = req.params;
    const {
      accountId,
      amountRupees,
      amountMinor,
      salaryMonth,
      occurredOn,
      paymentMethod = 'CASH',
      reference = '',
      notes = '',
      confirmedSoftRules = [],
      idempotencyKey,
    } = req.body;

    const staffUser = await User.findOne({ _id: staffId, businessId: req.ctx.businessId, role: 'STAFF' });
    if (!staffUser) {
      return res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'Staff account not found in this business.' });
    }

    if (!accountId) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Select the account to pay salary from.' });
    }

    // Default to staff's configured monthly salary if no explicit amount sent
    let resolvedAmountMinor = amountMinor;
    let resolvedAmountRupees = amountRupees;
    if (
      (resolvedAmountMinor === undefined || resolvedAmountMinor === null || resolvedAmountMinor === '') &&
      (resolvedAmountRupees === undefined || resolvedAmountRupees === null || resolvedAmountRupees === '')
    ) {
      resolvedAmountMinor = staffUser.monthlySalaryMinor || 0;
    }

    // Ensure "Staff Wages & Daily Allowances" category exists for this business
    let salaryCategory = await Category.findOne({
      businessId: req.ctx.businessId,
      name: 'Staff Wages & Daily Allowances',
      flow: 'EXPENSE',
    });
    if (!salaryCategory) {
      salaryCategory = await Category.create({
        businessId: req.ctx.businessId,
        name: 'Staff Wages & Daily Allowances',
        flow: 'EXPENSE',
        isActive: true,
      });
    } else if (!salaryCategory.isActive) {
      salaryCategory.isActive = true;
      await salaryCategory.save();
    }

    const { monthKey, label: monthLabel } = getMonthKeyAndLabel(salaryMonth || occurredOn || new Date());
    const cleanRef = reference && reference.trim() ? reference.trim() : `SAL-${monthKey}`;
    const finalRef = cleanRef.slice(0, 50);
    const cleanNotes = notes && notes.trim() ? ` - ${notes.trim()}` : '';
    const description = `Salary for ${staffUser.name} (${monthLabel})${cleanNotes}`.slice(0, 200);

    const txnInput = {
      accountId,
      categoryId: salaryCategory._id.toString(),
      type: 'EXPENSE',
      direction: 'OUT',
      ...(resolvedAmountMinor !== undefined && resolvedAmountMinor !== null && resolvedAmountMinor !== ''
        ? { amountMinor: Number(resolvedAmountMinor) }
        : { amountRupees: resolvedAmountRupees }),
      occurredOn: occurredOn || new Date().toISOString().split('T')[0],
      settlement: 'SETTLED',
      description,
      reference: finalRef,
      paymentMethod,
      partyName: staffUser.name,
      staffId: staffUser._id,
      confirmedSoftRules,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    };

    const result = await postTransaction(req.ctx, txnInput);

    if (result.isDuplicate) {
      return res.status(200).json({
        success: true,
        isDuplicate: true,
        message: 'This salary payment was already recorded.',
        transactionId: result.transactionId,
        transaction: result.transaction,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Salary paid to ${staffUser.name} and posted to the ledger.`,
      transactionId: result.transactionId,
      auditEventId: result.auditEventId,
      transaction: result.transaction,
    });
  } catch (err) {
    if (err.code === 'SOFT_WARNING') {
      return res.status(422).json({
        success: false,
        code: 'SOFT_WARNING',
        error: err.message,
        softWarnings: err.softWarnings,
      });
    }
    if (err.code === 'VALIDATION_ERROR') {
      return res.status(422).json({
        success: false,
        code: 'VALIDATION_ERROR',
        error: err.message,
        hardErrors: err.hardErrors,
      });
    }
    return res.status(err.status || 500).json({
      success: false,
      code: err.code || 'SERVER_ERROR',
      error: err.message,
    });
  }
}

/**
 * Get salary payment history for a specific staff member (linked to immutable ledger)
 */
export async function getStaffSalaryHistory(req, res) {
  try {
    const { staffId } = req.params;
    const staffUser = await User.findOne({ _id: staffId, businessId: req.ctx.businessId, role: 'STAFF' })
      .select('-passwordHash')
      .lean();

    if (!staffUser) {
      return res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'Staff account not found in this business.' });
    }

    const payments = await Transaction.find({
      businessId: req.ctx.businessId,
      staffId: staffUser._id,
      type: 'EXPENSE',
    })
      .populate('accountId', 'name kind')
      .sort({ occurredOn: -1, createdAt: -1 })
      .lean();

    const paymentIds = payments.map((p) => p._id);
    const reversals = paymentIds.length
      ? await Transaction.find({
          businessId: req.ctx.businessId,
          type: 'REVERSAL',
          reversesEntryId: { $in: paymentIds },
        })
          .select('reversesEntryId occurredOn description')
          .lean()
      : [];

    const reversalMap = new Map(reversals.map((r) => [r.reversesEntryId.toString(), r]));

    const enriched = payments.map((p) => {
      const rev = reversalMap.get(p._id.toString());
      return {
        ...p,
        accountName: p.accountId?.name || 'Deleted Account',
        accountKind: p.accountId?.kind || '',
        isReversed: !!rev,
        reversal: rev || null,
      };
    });

    const totalPaidMinor = enriched
      .filter((p) => !p.isReversed)
      .reduce((sum, p) => sum + p.amountMinor, 0);

    return res.json({
      success: true,
      staff: staffUser,
      totalPaidMinor,
      payments: enriched,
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

    const staffUser = await User.findOne({ _id: staffId, businessId: req.ctx.businessId, role: 'STAFF' });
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
 * List staff accounts for current business with derived salary summaries
 */
export async function listStaff(req, res) {
  try {
    const staff = await User.find({ businessId: req.ctx.businessId, role: 'STAFF' })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const { monthKey, label: monthLabel, year, monthIndex } = getMonthKeyAndLabel(req.query.month || new Date());
    const startOfMonth = new Date(year, monthIndex, 1);
    const startOfNextMonth = new Date(year, monthIndex + 1, 1);

    const staffIds = staff.map((s) => s._id);
    const salaryTxns = staffIds.length
      ? await Transaction.find({
          businessId: req.ctx.businessId,
          staffId: { $in: staffIds },
          type: 'EXPENSE',
        })
          .select('staffId amountMinor occurredOn reference description')
          .lean()
      : [];

    const txnIds = salaryTxns.map((t) => t._id);
    const reversals = txnIds.length
      ? await Transaction.find({
          businessId: req.ctx.businessId,
          type: 'REVERSAL',
          reversesEntryId: { $in: txnIds },
        })
          .select('reversesEntryId')
          .lean()
      : [];
    const reversedSet = new Set(reversals.map((r) => r.reversesEntryId.toString()));

    const statsMap = new Map();
    for (const s of staff) {
      statsMap.set(s._id.toString(), {
        paidThisMonthMinor: 0,
        totalPaidMinor: 0,
        paymentCount: 0,
        lastPaidOn: null,
      });
    }

    for (const txn of salaryTxns) {
      if (reversedSet.has(txn._id.toString())) continue;
      const key = txn.staffId.toString();
      const stat = statsMap.get(key);
      if (!stat) continue;

      stat.totalPaidMinor += txn.amountMinor;
      stat.paymentCount += 1;
      if (!stat.lastPaidOn || new Date(txn.occurredOn) > new Date(stat.lastPaidOn)) {
        stat.lastPaidOn = txn.occurredOn;
      }

      const refMatchesMonth = txn.reference && txn.reference.includes(`SAL-${monthKey}`);
      const descMatchesMonth = txn.description && txn.description.includes(`(${monthLabel})`);
      const txnDate = new Date(txn.occurredOn);
      const dateInMonth = !txn.reference?.startsWith('SAL-') && txnDate >= startOfMonth && txnDate < startOfNextMonth;

      if (refMatchesMonth || descMatchesMonth || dateInMonth) {
        stat.paidThisMonthMinor += txn.amountMinor;
      }
    }

    const enrichedStaff = staff.map((s) => {
      const stat = statsMap.get(s._id.toString());
      const monthlySalaryMinor = s.monthlySalaryMinor || 0;
      const remainingThisMonthMinor = Math.max(0, monthlySalaryMinor - stat.paidThisMonthMinor);
      return {
        ...s,
        designation: s.designation || 'Cashier',
        monthlySalaryMinor,
        paidThisMonthMinor: stat.paidThisMonthMinor,
        remainingThisMonthMinor,
        totalPaidMinor: stat.totalPaidMinor,
        paymentCount: stat.paymentCount,
        lastPaidOn: stat.lastPaidOn,
      };
    });

    const summary = enrichedStaff.reduce(
      (acc, s) => {
        if (s.status === 'ACTIVE') {
          acc.activeStaff += 1;
          acc.totalMonthlyPayrollMinor += s.monthlySalaryMinor;
          acc.totalRemainingMinor += s.remainingThisMonthMinor;
        }
        acc.totalPaidThisMonthMinor += s.paidThisMonthMinor;
        return acc;
      },
      {
        monthKey,
        monthLabel,
        activeStaff: 0,
        totalMonthlyPayrollMinor: 0,
        totalPaidThisMonthMinor: 0,
        totalRemainingMinor: 0,
      }
    );

    return res.json({ success: true, staff: enrichedStaff, summary });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}
