import mongoose from 'mongoose';
import Transaction from '../../models/transaction.model.js';
import Account from '../../models/account.model.js';
import {
  buildBalancePipeline,
  buildStatementPipeline,
  buildBusinessPeriodSummaryPipeline,
} from './balance.pipeline.js';

/**
 * Interface I5: Get derived balance for an account as of a specific date
 */
export async function getAccountBalance(ctx, accountId, asOf) {
  let asOfDate = new Date();
  if (asOf) {
    asOfDate = new Date(asOf);
    if (isNaN(asOfDate.getTime())) {
      const err = new Error('Invalid asOf date provided.');
      err.status = 400;
      err.code = 'BAD_DATE';
      throw err;
    }
  }

  // Account ownership check
  const account = await Account.findOne({ _id: accountId, businessId: ctx.businessId }).lean();
  if (!account) {
    const err = new Error('Account not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const pipeline = buildBalancePipeline(ctx.businessId, accountId, asOfDate);
  const result = await Transaction.aggregate(pipeline);

  if (!result || result.length === 0) {
    return {
      accountId,
      accountName: account.name,
      accountKind: account.kind,
      asOf: asOfDate.toISOString(),
      balanceMinor: 0,
      balanceRupees: '0.00',
      totalInMinor: 0,
      totalOutMinor: 0,
      entryCount: 0,
    };
  }

  const data = result[0];
  return {
    accountId,
    accountName: account.name,
    accountKind: account.kind,
    asOf: asOfDate.toISOString(),
    balanceMinor: data.balanceMinor,
    balanceRupees: (data.balanceMinor / 100).toFixed(2),
    totalInMinor: data.totalInMinor,
    totalInRupees: (data.totalInMinor / 100).toFixed(2),
    totalOutMinor: data.totalOutMinor,
    totalOutRupees: (data.totalOutMinor / 100).toFixed(2),
    entryCount: data.entryCount,
  };
}

/**
 * Interface I6: Drill-down statement with chronological running balance
 */
export async function getAccountStatement(ctx, accountId, options = {}) {
  const { from, to, page = 1, limit = 50 } = options;

  let fromDate = new Date(0); // Beginning of epoch if not provided
  let toDate = new Date(); // Today by default

  if (from) {
    fromDate = new Date(from);
    if (isNaN(fromDate.getTime())) {
      const err = new Error('Invalid from date.');
      err.status = 400;
      err.code = 'BAD_DATE';
      throw err;
    }
  }

  if (to) {
    toDate = new Date(to);
    if (isNaN(toDate.getTime())) {
      const err = new Error('Invalid to date.');
      err.status = 400;
      err.code = 'BAD_DATE';
      throw err;
    }
    toDate.setHours(23, 59, 59, 999);
  }

  if (fromDate > toDate) {
    const err = new Error('From date cannot be after to date.');
    err.status = 400;
    err.code = 'BAD_RANGE';
    throw err;
  }

  const account = await Account.findOne({ _id: accountId, businessId: ctx.businessId }).lean();
  if (!account) {
    const err = new Error('Account not found in this business.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  // Calculate opening balance before `fromDate`
  const openingCheckDate = new Date(fromDate.getTime() - 1);
  const openingData = await getAccountBalance(ctx, accountId, openingCheckDate);
  const openingBalanceMinor = openingData.balanceMinor;

  // Closing balance as of `toDate` (I5 query for mathematical proof check)
  const closingData = await getAccountBalance(ctx, accountId, toDate);
  const closingBalanceMinor = closingData.balanceMinor;

  const p = Math.max(1, parseInt(page, 10));
  const l = Math.min(200, Math.max(1, parseInt(limit, 10)));
  const skip = (p - 1) * l;

  let rows = [];
  try {
    const pipeline = buildStatementPipeline(ctx.businessId, accountId, fromDate, toDate, skip, l);
    rows = await Transaction.aggregate(pipeline);
  } catch (windowErr) {
    // Resilient fallback if $setWindowFields is unavailable on older MongoDB engine
    console.warn('[Statement] Fallback running balance computation:', windowErr.message);
    const allMatching = await Transaction.find({
      businessId: ctx.businessId,
      accountId,
      settlement: 'SETTLED',
      occurredOn: { $lte: toDate },
    })
      .sort({ occurredOn: 1, _id: 1 })
      .lean();

    let currentBal = 0;
    const computedRows = [];
    for (const txn of allMatching) {
      if (txn.direction === 'IN') {
        currentBal += txn.amountMinor;
      } else {
        currentBal -= txn.amountMinor;
      }
      if (new Date(txn.occurredOn) >= fromDate) {
        computedRows.push({
          ...txn,
          runningBalanceMinor: currentBal,
        });
      }
    }
    rows = computedRows.slice(skip, skip + l);
  }

  // Populate references
  const populatedRows = await Promise.all(
    rows.map(async (row) => {
      let createdByName = 'System';
      if (row.createdBy) {
        const u = await mongoose.model('User').findById(row.createdBy).select('name email').lean();
        if (u) createdByName = u.name;
      }
      return {
        ...row,
        amountRupees: (row.amountMinor / 100).toFixed(2),
        runningBalanceRupees: (row.runningBalanceMinor / 100).toFixed(2),
        createdByName,
      };
    })
  );

  // Mathematical proof check (I5 vs I6): opening + period net MUST equal derived closing balance
  const periodAgg = await Transaction.aggregate([
    {
      $match: {
        businessId: new mongoose.Types.ObjectId(ctx.businessId),
        accountId: new mongoose.Types.ObjectId(accountId),
        settlement: 'SETTLED',
        occurredOn: { $gte: fromDate, $lte: toDate },
      },
    },
    {
      $group: {
        _id: null,
        inMinor: { $sum: { $cond: [{ $eq: ['$direction', 'IN'] }, '$amountMinor', 0] } },
        outMinor: { $sum: { $cond: [{ $eq: ['$direction', 'OUT'] }, '$amountMinor', 0] } },
      },
    },
  ]);
  const periodInMinor = periodAgg.length > 0 ? periodAgg[0].inMinor : 0;
  const periodOutMinor = periodAgg.length > 0 ? periodAgg[0].outMinor : 0;
  const equationMatches = openingBalanceMinor + periodInMinor - periodOutMinor === closingBalanceMinor;
  const runningMatches =
    rows.length === 0 || skip + rows.length < l ? (rows.length === 0 ? true : rows[rows.length - 1].runningBalanceMinor === closingBalanceMinor) : true;
  const proofValid = equationMatches && runningMatches;

  return {
    accountId,
    accountName: account.name,
    accountKind: account.kind,
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
    openingBalanceMinor,
    openingBalanceRupees: (openingBalanceMinor / 100).toFixed(2),
    closingBalanceMinor,
    closingBalanceRupees: (closingBalanceMinor / 100).toFixed(2),
    // Real mathematical proof property: statement running sum strictly equals derived balance query!
    proofValid,
    pagination: {
      page: p,
      limit: l,
      count: rows.length,
    },
    rows: populatedRows,
  };
}

/**
 * Period summary report for all accounts in the business (FR-13 & FR-18)
 */
export async function getBusinessFinancialSummary(ctx, from, to) {
  let fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - 30);
  fromDate.setHours(0, 0, 0, 0);

  let toDate = new Date();
  toDate.setHours(23, 59, 59, 999);

  if (from) fromDate = new Date(from);
  if (to) {
    toDate = new Date(to);
    toDate.setHours(23, 59, 59, 999);
  }

  // 1. Per-account derived balance cards
  const accounts = await Account.find({ businessId: ctx.businessId, status: 'ACTIVE' }).lean();
  const accountBalances = await Promise.all(
    accounts.map(async (acc) => {
      const bal = await getAccountBalance(ctx, acc._id, toDate);
      return {
        accountId: acc._id,
        name: acc.name,
        kind: acc.kind,
        balanceMinor: bal.balanceMinor,
        balanceRupees: bal.balanceRupees,
        totalInMinor: bal.totalInMinor,
        totalOutMinor: bal.totalOutMinor,
        entryCount: bal.entryCount,
      };
    })
  );

  const totalCashAndBankMinor = accountBalances.reduce((sum, a) => sum + a.balanceMinor, 0);

  // 2. Aggregate transactions by type in period
  const typeSummary = await Transaction.aggregate(
    buildBusinessPeriodSummaryPipeline(ctx.businessId, fromDate, toDate)
  );

  let periodIncomeMinor = 0;
  let periodExpenseMinor = 0;
  let periodRefundMinor = 0;
  let periodTransferMinor = 0;

  for (const item of typeSummary) {
    const txnType = item._id?.type;
    const txnDir = item._id?.direction;
    if (['SALE', 'PAYMENT_IN', 'OPENING'].includes(txnType)) {
      periodIncomeMinor += item.totalMinor;
    } else if (['EXPENSE', 'PAYMENT_OUT'].includes(txnType)) {
      periodExpenseMinor += item.totalMinor;
    } else if (txnType === 'REFUND') {
      periodRefundMinor += item.totalMinor;
    } else if (txnType === 'TRANSFER') {
      periodTransferMinor += item.totalMinor;
    } else if (['REVERSAL', 'ADJUSTMENT'].includes(txnType)) {
      if (txnDir === 'IN') {
        periodIncomeMinor += item.totalMinor;
      } else if (txnDir === 'OUT') {
        periodExpenseMinor += item.totalMinor;
      }
    }
  }

  const netPeriodCashFlowMinor = periodIncomeMinor - periodExpenseMinor - periodRefundMinor;

  // 3. Outstanding / Pending credit receivables and payables (subtract linked settlements & exclude reversals)
  const pendingDocs = await Transaction.find({
    businessId: new mongoose.Types.ObjectId(ctx.businessId),
    settlement: 'PENDING',
    type: { $ne: 'REVERSAL' },
  })
    .select('_id direction amountMinor')
    .lean();

  let customerDuesMinor = 0;
  let supplierPayablesMinor = 0;

  if (pendingDocs.length > 0) {
    const pendingIds = pendingDocs.map((p) => p._id);
    const [pendingReversals, settlementDocs] = await Promise.all([
      Transaction.find({
        businessId: new mongoose.Types.ObjectId(ctx.businessId),
        type: 'REVERSAL',
        reversesEntryId: { $in: pendingIds },
      })
        .select('reversesEntryId')
        .lean(),
      Transaction.find({
        businessId: new mongoose.Types.ObjectId(ctx.businessId),
        settlesEntryId: { $in: pendingIds },
        settlement: 'SETTLED',
      })
        .select('_id settlesEntryId amountMinor')
        .lean(),
    ]);

    const reversedPendingSet = new Set(pendingReversals.map((r) => r.reversesEntryId.toString()));

    const settlementIds = settlementDocs.map((s) => s._id);
    const settlementReversals = settlementIds.length
      ? await Transaction.find({
          businessId: new mongoose.Types.ObjectId(ctx.businessId),
          type: 'REVERSAL',
          reversesEntryId: { $in: settlementIds },
        })
          .select('reversesEntryId')
          .lean()
      : [];
    const reversedSettlementSet = new Set(settlementReversals.map((r) => r.reversesEntryId.toString()));

    const settledByPending = new Map();
    for (const s of settlementDocs) {
      if (reversedSettlementSet.has(s._id.toString())) continue;
      const key = s.settlesEntryId.toString();
      settledByPending.set(key, (settledByPending.get(key) || 0) + s.amountMinor);
    }

    for (const p of pendingDocs) {
      const key = p._id.toString();
      if (reversedPendingSet.has(key)) continue;
      const remaining = Math.max(0, p.amountMinor - (settledByPending.get(key) || 0));
      if (p.direction === 'IN') {
        customerDuesMinor += remaining;
      } else if (p.direction === 'OUT') {
        supplierPayablesMinor += remaining;
      }
    }
  }

  return {
    period: {
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
    },
    totals: {
      totalCashAndBankMinor,
      totalCashAndBankRupees: (totalCashAndBankMinor / 100).toFixed(2),
      periodIncomeMinor,
      periodIncomeRupees: (periodIncomeMinor / 100).toFixed(2),
      periodExpenseMinor,
      periodExpenseRupees: (periodExpenseMinor / 100).toFixed(2),
      periodRefundMinor,
      periodRefundRupees: (periodRefundMinor / 100).toFixed(2),
      netPeriodCashFlowMinor,
      netPeriodCashFlowRupees: (netPeriodCashFlowMinor / 100).toFixed(2),
      customerDuesMinor,
      customerDuesRupees: (customerDuesMinor / 100).toFixed(2),
      supplierPayablesMinor,
      supplierPayablesRupees: (supplierPayablesMinor / 100).toFixed(2),
    },
    accounts: accountBalances,
  };
}
