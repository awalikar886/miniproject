import Reconciliation from '../../models/reconciliation.model.js';
import AuditEvent from '../../models/auditEvent.model.js';
import { getAccountBalance } from './balance.service.js';

/**
 * Interface I7: Run reconciliation between derived ledger balance and counted physical balance.
 */
export async function runReconciliation(ctx, input) {
  const { accountId, asOf, notes = '' } = input;

  let countedMinor = input.countedMinor;
  if (countedMinor === undefined && input.countedRupees !== undefined) {
    countedMinor = Math.round(parseFloat(input.countedRupees) * 100);
  }

  if (countedMinor === undefined || isNaN(countedMinor)) {
    const err = new Error('Counted physical amount is required and must be a valid number.');
    err.status = 422;
    err.code = 'INVALID_COUNTED_AMOUNT';
    throw err;
  }

  const asOfDate = asOf ? new Date(asOf) : new Date();

  // 1. Derive expected balance dynamically from E3
  const balanceData = await getAccountBalance(ctx, accountId, asOfDate);
  const expectedMinor = balanceData.balanceMinor;

  // 2. Compute difference (counted - expected)
  const differenceMinor = countedMinor - expectedMinor;
  const status = differenceMinor === 0 ? 'MATCHED' : 'DISCREPANCY';

  // 3. Save reconciliation record
  const reconciliation = await Reconciliation.create({
    businessId: ctx.businessId,
    accountId,
    asOf: asOfDate,
    expectedMinor,
    countedMinor,
    differenceMinor,
    status,
    notes: notes.trim(),
    createdBy: ctx.userId,
  });

  // 4. Record audit event
  await AuditEvent.create({
    businessId: ctx.businessId,
    actorId: ctx.userId,
    action: 'RECONCILED',
    entityType: 'Reconciliation',
    entityId: reconciliation._id,
    after: {
      accountId,
      asOf: asOfDate,
      expectedMinor,
      countedMinor,
      differenceMinor,
      status,
    },
    notes:
      status === 'MATCHED'
        ? `Reconciliation matched to the paisa (₹${(expectedMinor / 100).toFixed(2)})`
        : `Reconciliation discrepancy: ₹${(differenceMinor / 100).toFixed(2)} (${differenceMinor > 0 ? 'Surplus' : 'Shortage'})`,
  });

  return {
    reconciliationId: reconciliation._id,
    accountId,
    accountName: balanceData.accountName,
    asOf: asOfDate.toISOString(),
    expectedMinor,
    expectedRupees: (expectedMinor / 100).toFixed(2),
    countedMinor,
    countedRupees: (countedMinor / 100).toFixed(2),
    differenceMinor,
    differenceRupees: (differenceMinor / 100).toFixed(2),
    status,
    notes: reconciliation.notes,
    createdAt: reconciliation.createdAt,
  };
}

/**
 * List historical reconciliations for current business
 */
export async function listReconciliations(ctx, accountId) {
  const filter = { businessId: ctx.businessId };
  if (accountId) filter.accountId = accountId;

  const records = await Reconciliation.find(filter)
    .populate('accountId', 'name kind')
    .populate('createdBy', 'name email')
    .sort({ asOf: -1, createdAt: -1 })
    .limit(100)
    .lean();

  return records.map((r) => ({
    ...r,
    expectedRupees: (r.expectedMinor / 100).toFixed(2),
    countedRupees: (r.countedMinor / 100).toFixed(2),
    differenceRupees: (r.differenceMinor / 100).toFixed(2),
  }));
}
