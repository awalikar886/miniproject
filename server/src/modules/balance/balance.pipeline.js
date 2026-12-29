import mongoose from 'mongoose';

/**
 * Gate 2 Section 6.1: Balance Query Pipeline (I5)
 * Derives the exact balance for a given account up to asOf date.
 */
export function buildBalancePipeline(businessId, accountId, asOfDate) {
  const bId = typeof businessId === 'string' ? new mongoose.Types.ObjectId(businessId) : businessId;
  const aId = typeof accountId === 'string' ? new mongoose.Types.ObjectId(accountId) : accountId;

  return [
    {
      $match: {
        businessId: bId,
        accountId: aId,
        settlement: 'SETTLED',
        occurredOn: { $lte: asOfDate },
      },
    },
    {
      $group: {
        _id: '$accountId',
        totalInMinor: {
          $sum: {
            $cond: [{ $eq: ['$direction', 'IN'] }, '$amountMinor', 0],
          },
        },
        totalOutMinor: {
          $sum: {
            $cond: [{ $eq: ['$direction', 'OUT'] }, '$amountMinor', 0],
          },
        },
        entryCount: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        totalInMinor: 1,
        totalOutMinor: 1,
        entryCount: 1,
        balanceMinor: { $subtract: ['$totalInMinor', '$totalOutMinor'] },
      },
    },
  ];
}

/**
 * Gate 2 Section 6.2: Drill-down statement pipeline with running balance (I6)
 */
export function buildStatementPipeline(businessId, accountId, fromDate, toDate, skip = 0, limit = 50) {
  const bId = typeof businessId === 'string' ? new mongoose.Types.ObjectId(businessId) : businessId;
  const aId = typeof accountId === 'string' ? new mongoose.Types.ObjectId(accountId) : accountId;

  return [
    {
      $match: {
        businessId: bId,
        accountId: aId,
        settlement: 'SETTLED',
        occurredOn: { $lte: toDate },
      },
    },
    {
      $sort: { occurredOn: 1, _id: 1 },
    },
    {
      $setWindowFields: {
        sortBy: { occurredOn: 1, _id: 1 },
        output: {
          runningBalanceMinor: {
            $sum: {
              $cond: [
                { $eq: ['$direction', 'IN'] },
                '$amountMinor',
                { $multiply: ['$amountMinor', -1] },
              ],
            },
            window: { documents: ['unbounded', 'current'] },
          },
        },
      },
    },
    {
      $match: {
        occurredOn: { $gte: fromDate },
      },
    },
    { $skip: skip },
    { $limit: limit },
  ];
}

/**
 * Overall business totals aggregation across all accounts for a period
 */
export function buildBusinessPeriodSummaryPipeline(businessId, fromDate, toDate) {
  const bId = typeof businessId === 'string' ? new mongoose.Types.ObjectId(businessId) : businessId;

  return [
    {
      $match: {
        businessId: bId,
        settlement: 'SETTLED',
        occurredOn: { $gte: fromDate, $lte: toDate },
      },
    },
    {
      $group: {
        _id: { type: '$type', direction: '$direction' },
        totalMinor: { $sum: '$amountMinor' },
        count: { $sum: 1 },
      },
    },
  ];
}
