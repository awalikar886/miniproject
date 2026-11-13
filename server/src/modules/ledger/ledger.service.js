import mongoose from 'mongoose';
import Transaction from '../../models/transaction.model.js';
import Account from '../../models/account.model.js';
import AuditEvent from '../../models/auditEvent.model.js';
import { withTransaction } from '../../db/withTransaction.js';
import { validateTransactionInput } from './ledger.validators.js';

/**
 * Interface I2: Post a single transaction entry
 */
export async function postTransaction(ctx, input) {
  // Idempotency check before transaction
  if (input.idempotencyKey) {
    const existing = await Transaction.findOne({
      businessId: ctx.businessId,
      idempotencyKey: input.idempotencyKey,
    });
    if (existing) {
      return {
        isDuplicate: true,
        transaction: existing,
        transactionId: existing._id,
      };
    }
  }

  // Validate all rules (R-01 to R-16)
  const validation = await validateTransactionInput(ctx, input);

  if (!validation.isValid) {
    const error = new Error(validation.hardErrors[0].message);
    error.status = 422;
    error.code = 'VALIDATION_ERROR';
    error.hardErrors = validation.hardErrors;
    throw error;
  }

  // If soft warnings exist and user hasn't explicitly confirmed them, return warnings for confirmation
  if (validation.hasSoftWarnings && (!input.confirmedSoftRules || input.confirmedSoftRules.length === 0)) {
    const warningErr = new Error('Transaction requires confirmation due to soft rule warnings.');
    warningErr.status = 422;
    warningErr.code = 'SOFT_WARNING';
    warningErr.softWarnings = validation.softWarnings;
    throw warningErr;
  }

  // Atomic database transaction (Gate 2 Section 7.1)
  const result = await withTransaction(async (session) => {
    const options = session ? { session } : {};

    // 1. Insert transaction document
    const [txn] = await Transaction.create([validation.validatedData], options);

    // 2. Insert audit event
    const auditData = {
      businessId: ctx.businessId,
      actorId: ctx.userId,
      action: 'POSTED',
      entityType: 'Transaction',
      entityId: txn._id,
      before: null,
      after: txn.toObject(),
      notes: validation.hasSoftWarnings
        ? `Posted with soft warnings confirmed: ${input.confirmedSoftRules.join(', ')}`
        : 'Posted standard transaction',
    };

    const [audit] = await AuditEvent.create([auditData], options);

    return {
      transactionId: txn._id,
      auditEventId: audit._id,
      transaction: txn,
    };
  });

  return result;
}

/**
 * Interface I3: Transfer funds between two accounts of the same business
 */
export async function postTransfer(ctx, input) {
  const { fromAccountId, toAccountId, occurredOn, description, reference, idempotencyKey } = input;

  let amountMinor = input.amountMinor;
  if (amountMinor === undefined && input.amountRupees !== undefined) {
    amountMinor = Math.round(parseFloat(input.amountRupees) * 100);
  }

  if (!amountMinor || amountMinor <= 0) {
    const err = new Error('Amount must be greater than zero.');
    err.status = 422;
    err.code = 'INVALID_AMOUNT';
    throw err;
  }

  if (fromAccountId === toAccountId) {
    const err = new Error('Source and destination accounts cannot be the same.');
    err.status = 422;
    err.code = 'SAME_ACCOUNT';
    throw err;
  }

  // Idempotency check
  if (idempotencyKey) {
    const existing = await Transaction.findOne({
      businessId: ctx.businessId,
      idempotencyKey,
    });
    if (existing) {
      return {
        isDuplicate: true,
        transferGroupId: existing.transferGroupId,
      };
    }
  }

  // Verify both accounts belong to user's business
  const [fromAccount, toAccount] = await Promise.all([
    Account.findOne({ _id: fromAccountId, businessId: ctx.businessId }),
    Account.findOne({ _id: toAccountId, businessId: ctx.businessId }),
  ]);

  if (!fromAccount || !toAccount) {
    const err = new Error('One or both accounts not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const transferGroupId = new mongoose.Types.ObjectId();
  const date = occurredOn ? new Date(occurredOn) : new Date();
  const desc = description && description.trim() ? description.trim() : `Transfer from ${fromAccount.name} to ${toAccount.name}`;

  // Atomic double-entry transfer transaction
  const result = await withTransaction(async (session) => {
    const options = session ? { session } : {};

    // 1. OUT leg on source account
    const outData = {
      businessId: ctx.businessId,
      accountId: fromAccountId,
      type: 'TRANSFER',
      direction: 'OUT',
      amountMinor,
      occurredOn: date,
      settlement: 'SETTLED',
      description: desc,
      reference: reference || '',
      transferGroupId,
      idempotencyKey: idempotencyKey || null,
      createdBy: ctx.userId,
    };
    const [outTxn] = await Transaction.create([outData], options);

    // 2. IN leg on destination account
    const inData = {
      businessId: ctx.businessId,
      accountId: toAccountId,
      type: 'TRANSFER',
      direction: 'IN',
      amountMinor,
      occurredOn: date,
      settlement: 'SETTLED',
      description: desc,
      reference: reference || '',
      transferGroupId,
      createdBy: ctx.userId,
    };
    const [inTxn] = await Transaction.create([inData], options);

    // 3. Single audit event linking both legs
    const auditData = {
      businessId: ctx.businessId,
      actorId: ctx.userId,
      action: 'TRANSFERRED',
      entityType: 'Transaction',
      entityId: transferGroupId,
      before: null,
      after: {
        transferGroupId,
        outEntryId: outTxn._id,
        inEntryId: inTxn._id,
        amountMinor,
        fromAccount: fromAccount.name,
        toAccount: toAccount.name,
      },
      notes: `Transferred ₹${(amountMinor / 100).toFixed(2)} between accounts`,
    };
    await AuditEvent.create([auditData], options);

    return {
      transferGroupId,
      outEntryId: outTxn._id,
      inEntryId: inTxn._id,
    };
  });

  return result;
}

/**
 * Interface I4: Reverse a transaction entry (Owner only)
 */
export async function reverseTransaction(ctx, id, reason) {
  if (ctx.role === 'STAFF') {
    const err = new Error('Staff are not authorized to reverse transactions. Only the Business Owner can reverse.');
    err.status = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }

  if (!reason || !reason.trim()) {
    const err = new Error('A mandatory reason is required to perform a reversal.');
    err.status = 422;
    err.code = 'REASON_REQUIRED';
    throw err;
  }

  const original = await Transaction.findOne({ _id: id, businessId: ctx.businessId });
  if (!original) {
    const err = new Error('Transaction not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (original.type === 'REVERSAL') {
    const err = new Error('Cannot reverse a transaction that is already a reversal.');
    err.status = 422;
    err.code = 'CANNOT_REVERSE_REVERSAL';
    throw err;
  }

  if (original.reversesEntryId) {
    const err = new Error('This transaction is linked to a reversal and cannot be reversed again.');
    err.status = 409;
    err.code = 'ALREADY_REVERSED';
    throw err;
  }

  // Check if this transaction already has an existing reversal
  const existingReversal = await Transaction.findOne({
    businessId: ctx.businessId,
    reversesEntryId: original._id,
  });

  if (existingReversal) {
    const err = new Error('This transaction has already been reversed.');
    err.status = 409;
    err.code = 'ALREADY_REVERSED';
    throw err;
  }

  // Atomic reversal creation (Gate 2 Section 7.1)
  const result = await withTransaction(async (session) => {
    const options = session ? { session } : {};

    const oppositeDirection = original.direction === 'IN' ? 'OUT' : 'IN';
    const reversalData = {
      businessId: ctx.businessId,
      accountId: original.accountId,
      categoryId: original.categoryId,
      type: 'REVERSAL',
      direction: oppositeDirection,
      amountMinor: original.amountMinor,
      occurredOn: new Date(),
      settlement: original.settlement,
      description: `Reversal of txn ${original._id}: ${reason.trim()}`,
      reference: original.reference ? `REV-${original.reference}` : `REV-${original._id}`,
      paymentMethod: original.paymentMethod,
      partyName: original.partyName,
      partyPhone: original.partyPhone,
      reversesEntryId: original._id,
      createdBy: ctx.userId,
    };

    const [reversalTxn] = await Transaction.create([reversalData], options);

    // Write audit event with before and after snapshots
    const auditData = {
      businessId: ctx.businessId,
      actorId: ctx.userId,
      action: 'REVERSED',
      entityType: 'Transaction',
      entityId: reversalTxn._id,
      before: original.toObject(),
      after: reversalTxn.toObject(),
      notes: `Reversed original transaction ${original._id}. Reason: ${reason.trim()}`,
    };
    await AuditEvent.create([auditData], options);

    return {
      reversalId: reversalTxn._id,
      transaction: reversalTxn,
    };
  });

  return result;
}

/**
 * FR-10: Correct a transaction by adding a referenced adjustment entry
 */
export async function postAdjustment(ctx, id, input) {
  if (ctx.role === 'STAFF') {
    const err = new Error('Only Business Owners can post adjustments.');
    err.status = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }

  const { correctedRupees, reason } = input;
  if (!reason || !reason.trim()) {
    const err = new Error('Adjustment reason is required.');
    err.status = 422;
    err.code = 'REASON_REQUIRED';
    throw err;
  }

  const original = await Transaction.findOne({ _id: id, businessId: ctx.businessId });
  if (!original) {
    const err = new Error('Original transaction not found.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const newAmountMinor = Math.round(parseFloat(correctedRupees) * 100);
  if (isNaN(newAmountMinor) || newAmountMinor <= 0) {
    const err = new Error('Corrected amount must be a valid positive number.');
    err.status = 422;
    err.code = 'INVALID_AMOUNT';
    throw err;
  }

  // Calculate delta
  const diffMinor = newAmountMinor - original.amountMinor;
  if (diffMinor === 0) {
    const err = new Error('Corrected amount is identical to the original amount. No adjustment needed.');
    err.status = 422;
    err.code = 'NO_CHANGE';
    throw err;
  }

  const adjustmentAmountMinor = Math.abs(diffMinor);
  // If original was IN:
  // - If new > original (diff > 0): add extra IN
  // - If new < original (diff < 0): subtract via OUT
  let adjustmentDirection;
  if (original.direction === 'IN') {
    adjustmentDirection = diffMinor > 0 ? 'IN' : 'OUT';
  } else {
    // If original was OUT:
    // - If new > original (more spent): add extra OUT
    // - If new < original (less spent): return via IN
    adjustmentDirection = diffMinor > 0 ? 'OUT' : 'IN';
  }

  const result = await withTransaction(async (session) => {
    const options = session ? { session } : {};

    // Ensure description stays within 200 chars limit (R-11)
    const cleanReason = reason.trim().slice(0, 100);
    const shortDesc = `Adjustment for txn ${original._id}: ${cleanReason}`.slice(0, 200);

    const adjData = {
      businessId: ctx.businessId,
      accountId: original.accountId,
      ...(original.categoryId ? { categoryId: original.categoryId } : {}),
      type: 'ADJUSTMENT',
      direction: adjustmentDirection,
      amountMinor: adjustmentAmountMinor,
      occurredOn: new Date(),
      settlement: original.settlement,
      description: shortDesc,
      reference: `ADJ-${original._id.toString().slice(-8)}`,
      partyName: original.partyName || '',
      partyPhone: original.partyPhone || '',
      adjustedEntryId: original._id,
      createdBy: ctx.userId,
    };

    const [adjTxn] = await Transaction.create([adjData], options);

    const auditData = {
      businessId: ctx.businessId,
      actorId: ctx.userId,
      action: 'ADJUSTED',
      entityType: 'Transaction',
      entityId: adjTxn._id,
      before: { amountMinor: original.amountMinor, description: original.description },
      after: {
        adjustedByEntryId: adjTxn._id,
        newEffectiveAmountMinor: newAmountMinor,
        deltaMinor: diffMinor,
      },
      notes: `Adjustment applied to ${original._id}. ${reason.trim()}`,
    };
    await AuditEvent.create([auditData], options);

    return {
      adjustmentId: adjTxn._id,
      adjustmentTxn: adjTxn,
      deltaRupees: (diffMinor / 100).toFixed(2),
    };
  });

  return result;
}

/**
 * List, filter and search transactions (FR-12)
 */
export async function listTransactions(ctx, query) {
  const {
    accountId,
    categoryId,
    type,
    direction,
    settlement,
    from,
    to,
    search,
    page = 1,
    limit = 25,
  } = query;

  const filter = { businessId: ctx.businessId };

  if (accountId) filter.accountId = accountId;
  if (categoryId) filter.categoryId = categoryId;
  if (type) filter.type = type;
  if (direction) filter.direction = direction;
  if (settlement) filter.settlement = settlement;

  if (from || to) {
    filter.occurredOn = {};
    if (from) filter.occurredOn.$gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      filter.occurredOn.$lte = toDate;
    }
  }

  if (search && search.trim()) {
    const s = search.trim();
    filter.$or = [
      { description: { $regex: s, $options: 'i' } },
      { reference: { $regex: s, $options: 'i' } },
      { partyName: { $regex: s, $options: 'i' } },
    ];
  }

  const p = Math.max(1, parseInt(page, 10));
  const l = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (p - 1) * l;

  const [transactions, totalCount] = await Promise.all([
    Transaction.find(filter)
      .populate('accountId', 'name kind')
      .populate('categoryId', 'name flow')
      .populate('createdBy', 'name email')
      .populate('reversesEntryId', '_id description amountMinor')
      .populate('adjustedEntryId', '_id description amountMinor')
      .sort({ occurredOn: -1, createdAt: -1 })
      .skip(skip)
      .limit(l)
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  return {
    transactions,
    pagination: {
      page: p,
      limit: l,
      totalCount,
      totalPages: Math.ceil(totalCount / l),
    },
  };
}

/**
 * Get single transaction details
 */
export async function getTransactionById(ctx, id) {
  const transaction = await Transaction.findOne({ _id: id, businessId: ctx.businessId })
    .populate('accountId', 'name kind')
    .populate('categoryId', 'name flow')
    .populate('createdBy', 'name email role')
    .populate('reversesEntryId')
    .populate('adjustedEntryId')
    .lean();

  if (!transaction) {
    const err = new Error('Transaction not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const auditEvents = await AuditEvent.find({
    entityId: transaction._id,
  })
    .populate('actorId', 'name email role')
    .sort({ at: 1 })
    .lean();

  return { transaction, auditEvents };
}
