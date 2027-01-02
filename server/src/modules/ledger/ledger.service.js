import mongoose from 'mongoose';
import Transaction from '../../models/transaction.model.js';
import Account from '../../models/account.model.js';
import AuditEvent from '../../models/auditEvent.model.js';
import { withTransaction } from '../../db/withTransaction.js';
import { validateTransactionInput } from './ledger.validators.js';

const RECEIPT_PREFIX = {
  SALE: 'RCP',
  EXPENSE: 'EXP',
  REFUND: 'REF',
  PAYMENT_IN: 'PAY',
  PAYMENT_OUT: 'PAY',
  TRANSFER: 'TRF',
  OPENING: 'OPN',
  ADJUSTMENT: 'ADJ',
  REVERSAL: 'REV',
};

export async function generateReceiptNumber(businessId, type, occurredOn, session = null) {
  const prefix = RECEIPT_PREFIX[type] || 'RCP';
  const d = occurredOn ? new Date(occurredOn) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const base = `${prefix}-${y}${m}${day}-`;

  const query = Transaction.find({
    businessId,
    reference: { $regex: `^${base}\\d+$` },
  })
    .select('reference')
    .lean();
  if (session) query.session(session);
  const existing = await query;

  let maxSeq = 0;
  for (const row of existing) {
    const suffix = row.reference.slice(base.length);
    const num = parseInt(suffix, 10);
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
  }

  return `${base}${String(maxSeq + 1).padStart(4, '0')}`;
}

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

    // Auto-generate sequential receipt number if user left reference blank (after R-15/R-16 validation)
    const txnPayload = { ...validation.validatedData };
    if (!txnPayload.reference) {
      txnPayload.reference = await generateReceiptNumber(
        ctx.businessId,
        txnPayload.type,
        txnPayload.occurredOn,
        session
      );
    }

    // 1. Insert transaction document
    const [txn] = await Transaction.create([txnPayload], options);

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
    const str = input.amountRupees.toString().trim();
    const dec = str.includes('.') ? str.split('.')[1].length : 0;
    if (!/^\d+(\.\d+)?$/.test(str) || dec > 2) {
      const err = new Error('Amount must be between ₹0.01 and ₹1,00,00,000 with at most 2 decimals.');
      err.status = 422;
      err.code = 'INVALID_AMOUNT';
      throw err;
    }
    amountMinor = Math.round(Number(str) * 100);
  }

  if (!Number.isInteger(amountMinor) || amountMinor <= 0 || amountMinor > 1000000000) {
    const err = new Error('Amount must be between ₹0.01 and ₹1,00,00,000 in valid paise.');
    err.status = 422;
    err.code = 'INVALID_AMOUNT';
    throw err;
  }

  if (!mongoose.Types.ObjectId.isValid(fromAccountId) || !mongoose.Types.ObjectId.isValid(toAccountId)) {
    const err = new Error('Invalid source or destination account ID.');
    err.status = 422;
    err.code = 'INVALID_ACCOUNT';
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

  // R-17 (HARD RULE): Block transfers that would make the source account negative
  const balAgg = await Transaction.aggregate([
    {
      $match: {
        businessId: new mongoose.Types.ObjectId(ctx.businessId),
        accountId: fromAccount._id,
        settlement: 'SETTLED',
      },
    },
    {
      $group: {
        _id: null,
        totalInMinor: {
          $sum: { $cond: [{ $eq: ['$direction', 'IN'] }, '$amountMinor', 0] },
        },
        totalOutMinor: {
          $sum: { $cond: [{ $eq: ['$direction', 'OUT'] }, '$amountMinor', 0] },
        },
      },
    },
  ]);
  const currentBalanceMinor =
    balAgg.length > 0 ? balAgg[0].totalInMinor - balAgg[0].totalOutMinor : 0;
  if (currentBalanceMinor - amountMinor < 0) {
    const curStr = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(currentBalanceMinor / 100);
    const outStr = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amountMinor / 100);
    const err = new Error(
      `Insufficient balance: ${fromAccount.name} currently holds ${curStr}. Transferring ${outStr} out would make it negative.`
    );
    err.status = 422;
    err.code = 'INSUFFICIENT_BALANCE';
    err.errors = [{ rule: 'R-17', field: 'amount', message: err.message }];
    throw err;
  }

  const transferGroupId = new mongoose.Types.ObjectId();
  const date = occurredOn ? new Date(occurredOn) : new Date();
  const desc = description && description.trim() ? description.trim() : `Transfer from ${fromAccount.name} to ${toAccount.name}`;

  // Atomic double-entry transfer transaction
  const result = await withTransaction(async (session) => {
    const options = session ? { session } : {};
    const finalReference =
      reference && reference.trim()
        ? reference.trim()
        : await generateReceiptNumber(ctx.businessId, 'TRANSFER', date, session);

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
      reference: finalReference,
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
      reference: finalReference,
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

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error('Transaction not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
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

  // Check if this transaction already has an existing REVERSAL (do not block on linked REFUNDs)
  const existingReversal = await Transaction.findOne({
    businessId: ctx.businessId,
    type: 'REVERSAL',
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

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error('Original transaction not found.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const original = await Transaction.findOne({ _id: id, businessId: ctx.businessId });
  if (!original) {
    const err = new Error('Original transaction not found.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const corrStr = (correctedRupees ?? '').toString().trim();
  const corrDec = corrStr.includes('.') ? corrStr.split('.')[1].length : 0;
  if (!/^\d+(\.\d+)?$/.test(corrStr) || corrDec > 2) {
    const err = new Error('Corrected amount must be between ₹0.01 and ₹1,00,00,000 with at most 2 decimals.');
    err.status = 422;
    err.code = 'INVALID_AMOUNT';
    throw err;
  }
  const newAmountMinor = Math.round(Number(corrStr) * 100);
  if (!Number.isInteger(newAmountMinor) || newAmountMinor <= 0 || newAmountMinor > 1000000000) {
    const err = new Error('Corrected amount must be a valid positive number up to ₹1,00,00,000.');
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
 * Settle a PENDING transaction (full or partial) by posting an immutable linked PAYMENT_IN / PAYMENT_OUT entry
 */
export async function settlePendingTransaction(ctx, originalEntryId, input = {}) {
  const original = await Transaction.findOne({
    _id: originalEntryId,
    businessId: ctx.businessId,
  }).lean();

  if (!original) {
    const err = new Error('Pending transaction not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (original.settlement !== 'PENDING') {
    const err = new Error('This transaction is already settled.');
    err.status = 422;
    err.code = 'NOT_PENDING';
    throw err;
  }

  const reversal = await Transaction.findOne({
    businessId: ctx.businessId,
    type: 'REVERSAL',
    reversesEntryId: original._id,
  }).lean();

  if (reversal) {
    const err = new Error('Cannot settle a reversed transaction.');
    err.status = 409;
    err.code = 'ALREADY_REVERSED';
    throw err;
  }

  // Sum existing non-reversed settled payments linked to this pending entry
  const existingSettlements = await Transaction.find({
    businessId: ctx.businessId,
    settlesEntryId: original._id,
    settlement: 'SETTLED',
  })
    .select('_id amountMinor')
    .lean();

  const existingIds = existingSettlements.map((s) => s._id);
  const reversedSettlements = existingIds.length
    ? await Transaction.find({
        businessId: ctx.businessId,
        type: 'REVERSAL',
        reversesEntryId: { $in: existingIds },
      })
        .select('reversesEntryId')
        .lean()
    : [];
  const reversedSet = new Set(reversedSettlements.map((r) => r.reversesEntryId.toString()));

  const alreadySettledMinor = existingSettlements
    .filter((s) => !reversedSet.has(s._id.toString()))
    .reduce((sum, s) => sum + s.amountMinor, 0);

  const remainingMinor = Math.max(0, original.amountMinor - alreadySettledMinor);
  if (remainingMinor <= 0) {
    const err = new Error('This pending amount is already fully settled.');
    err.status = 409;
    err.code = 'ALREADY_SETTLED';
    throw err;
  }

  let amountMinor = input.amountMinor;
  if (amountMinor === undefined || amountMinor === null || amountMinor === '') {
    if (input.amountRupees !== undefined && input.amountRupees !== null && input.amountRupees !== '') {
      const str = String(input.amountRupees).trim();
      const parsed = Number(str);
      const dec = str.includes('.') ? str.split('.')[1].length : 0;
      if (Number.isNaN(parsed) || parsed <= 0 || dec > 2) {
        const err = new Error('Settlement amount must be greater than zero with at most 2 decimals.');
        err.status = 422;
        err.code = 'VALIDATION_ERROR';
        throw err;
      }
      amountMinor = Math.round(parsed * 100);
    } else {
      amountMinor = remainingMinor;
    }
  } else {
    amountMinor = Number(amountMinor);
  }

  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    const err = new Error('Settlement amount must be a positive integer in paise.');
    err.status = 422;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  if (amountMinor > remainingMinor) {
    const err = new Error(
      `Settlement exceeds the remaining due of ₹${(remainingMinor / 100).toFixed(2)}.`
    );
    err.status = 422;
    err.code = 'EXCEEDS_REMAINING_DUE';
    throw err;
  }

  const settlementType = original.direction === 'IN' ? 'PAYMENT_IN' : 'PAYMENT_OUT';
  const settlementDirection = original.direction === 'IN' ? 'IN' : 'OUT';
  const shortId = original._id.toString().slice(-6).toUpperCase();
  const defaultRef = `SET-${shortId}`;
  const cleanRef = input.reference && input.reference.trim() ? input.reference.trim().slice(0, 50) : defaultRef;
  const noteSuffix = input.notes && input.notes.trim() ? ` - ${input.notes.trim()}` : '';
  const description = `Settlement for: ${original.description}${noteSuffix}`.slice(0, 200);

  const result = await postTransaction(ctx, {
    accountId: input.accountId || original.accountId,
    type: settlementType,
    direction: settlementDirection,
    amountMinor,
    occurredOn: input.occurredOn || new Date().toISOString().split('T')[0],
    settlement: 'SETTLED',
    description,
    reference: cleanRef,
    paymentMethod: input.paymentMethod || 'CASH',
    partyName: original.partyName || '',
    partyPhone: original.partyPhone || '',
    settlesEntryId: original._id,
    confirmedSoftRules: input.confirmedSoftRules || [],
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
  });

  const remainingAfterMinor = remainingMinor - amountMinor;
  return {
    ...result,
    settlementType,
    originalEntryId: original._id,
    settledAmountMinor: amountMinor,
    remainingAfterMinor,
    fullySettled: remainingAfterMinor === 0,
  };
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

  // Enrich PENDING entries with live settled/remaining due amounts (reversal-aware)
  const pendingIds = transactions
    .filter((t) => t.settlement === 'PENDING' && t.type !== 'REVERSAL')
    .map((t) => t._id);

  const settledMap = new Map();
  const reversedPendingSet = new Set();

  if (pendingIds.length > 0) {
    const [pendingReversals, settlements] = await Promise.all([
      Transaction.find({
        businessId: ctx.businessId,
        type: 'REVERSAL',
        reversesEntryId: { $in: pendingIds },
      })
        .select('reversesEntryId')
        .lean(),
      Transaction.find({
        businessId: ctx.businessId,
        settlesEntryId: { $in: pendingIds },
        settlement: 'SETTLED',
      })
        .select('_id settlesEntryId amountMinor')
        .lean(),
    ]);

    for (const r of pendingReversals) {
      reversedPendingSet.add(r.reversesEntryId.toString());
    }

    const sIds = settlements.map((s) => s._id);
    const revSettlements = sIds.length
      ? await Transaction.find({
          businessId: ctx.businessId,
          type: 'REVERSAL',
          reversesEntryId: { $in: sIds },
        })
          .select('reversesEntryId')
          .lean()
      : [];
    const revSettlementSet = new Set(revSettlements.map((r) => r.reversesEntryId.toString()));

    for (const s of settlements) {
      if (revSettlementSet.has(s._id.toString())) continue;
      const key = s.settlesEntryId.toString();
      settledMap.set(key, (settledMap.get(key) || 0) + s.amountMinor);
    }
  }

  const enrichedTransactions = transactions.map((t) => {
    if (t.settlement === 'PENDING' && t.type !== 'REVERSAL') {
      const key = t._id.toString();
      const isReversed = reversedPendingSet.has(key);
      const settledMinor = isReversed ? 0 : settledMap.get(key) || 0;
      const remainingDueMinor = isReversed ? 0 : Math.max(0, t.amountMinor - settledMinor);
      return {
        ...t,
        settledMinor,
        remainingDueMinor,
        isFullySettled: !isReversed && remainingDueMinor === 0,
        isReversed,
      };
    }
    return t;
  });

  return {
    transactions: enrichedTransactions,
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
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error('Transaction not found.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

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
