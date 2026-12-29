import mongoose from 'mongoose';
import Account from '../../models/account.model.js';
import Category from '../../models/category.model.js';
import Transaction from '../../models/transaction.model.js';

export const HARD_RULES = [
  'R-01',
  'R-02',
  'R-03',
  'R-04',
  'R-05',
  'R-06',
  'R-07',
  'R-08',
  'R-09',
  'R-10',
  'R-11',
  'R-12',
];

export const SOFT_RULES = ['R-13', 'R-14', 'R-15', 'R-16', 'R-17'];

/**
 * Validates a transaction entry against rules R-01 to R-16.
 *
 * @param {Object} ctx - { userId, businessId, role }
 * @param {Object} input - { accountId, categoryId, type, direction, amountMinor, amountRupees, occurredOn, description, reference, settlement, confirmedSoftRules }
 * @returns {Promise<{ isValid: boolean, hardErrors: Array<{ rule: string, field: string, message: string }>, softWarnings: Array<{ rule: string, field: string, message: string }>, validatedData: Object }>}
 */
export async function validateTransactionInput(ctx, input) {
  const hardErrors = [];
  const softWarnings = [];

  const {
    accountId,
    categoryId,
    type,
    direction: clientDirection,
    occurredOn,
    description,
    reference = '',
    paymentMethod = 'CASH',
    partyName = '',
    partyPhone = '',
    settlement = 'SETTLED',
    reversesEntryId,
    adjustedEntryId,
    idempotencyKey,
    staffId,
    settlesEntryId,
    confirmedSoftRules = [],
  } = input;

  // Amount parsing: accept amountMinor (in paise) or amountRupees (e.g. 500.50)
  let amountMinor = input.amountMinor;
  if (amountMinor === undefined && input.amountRupees !== undefined) {
    const str = input.amountRupees.toString().trim();
    if (!/^-?\d+(\.\d+)?$/.test(str)) {
      amountMinor = NaN;
    } else {
      const parsedRupees = Number(str);
      if (!Number.isNaN(parsedRupees)) {
        const dec = str.includes('.') ? str.split('.')[1].length : 0;
        if (dec > 2) {
          hardErrors.push({
            rule: 'R-02',
            field: 'amount',
            message: 'Amount must be between ₹0.01 and ₹1,00,00,000 with at most 2 decimals.',
          });
        }
        amountMinor = Math.round(parsedRupees * 100);
      } else {
        amountMinor = NaN;
      }
    }
  }

  // R-01: Amount is greater than 0
  if (amountMinor === undefined || isNaN(amountMinor) || amountMinor <= 0) {
    hardErrors.push({
      rule: 'R-01',
      field: 'amount',
      message: 'Amount must be greater than zero. Choose the type (expense, refund) instead of a minus sign.',
    });
  }

  // R-02: Maximum amount (₹1,00,00,000 = 1,000,000,000 paise) and integer check
  if (amountMinor !== undefined && !isNaN(amountMinor)) {
    if (!Number.isInteger(amountMinor) || amountMinor > 1000000000) {
      hardErrors.push({
        rule: 'R-02',
        field: 'amount',
        message: 'Amount must be between ₹0.01 and ₹1,00,00,000 with at most 2 decimals.',
      });
    }
  }

  // R-03: Real calendar date
  let parsedDate = null;
  if (!occurredOn) {
    hardErrors.push({
      rule: 'R-03',
      field: 'occurredOn',
      message: 'Date is required and must be a valid calendar date.',
    });
  } else {
    parsedDate = new Date(occurredOn);
    if (isNaN(parsedDate.getTime())) {
      hardErrors.push({
        rule: 'R-03',
        field: 'occurredOn',
        message: `"${occurredOn}" is not a valid date.`,
      });
    }
  }

  // R-04: Date is not in the future (compared to start of tomorrow in local time)
  if (parsedDate && !isNaN(parsedDate.getTime())) {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    if (parsedDate > endOfToday) {
      hardErrors.push({
        rule: 'R-04',
        field: 'occurredOn',
        message: 'Date cannot be in the future.',
      });
    }
  }

  // R-06: Type is one of the known types
  const validTypes = [
    'OPENING',
    'SALE',
    'EXPENSE',
    'REFUND',
    'PAYMENT_IN',
    'PAYMENT_OUT',
    'TRANSFER',
    'ADJUSTMENT',
    'REVERSAL',
  ];
  if (!type || !validTypes.includes(type)) {
    hardErrors.push({
      rule: 'R-06',
      field: 'type',
      message: 'Choose a valid type and category.',
    });
  }

  // Determine direction based on type if not explicitly supplied
  let direction = clientDirection;
  if (!direction && type) {
    if (['SALE', 'PAYMENT_IN', 'OPENING'].includes(type)) {
      direction = 'IN';
    } else if (['EXPENSE', 'PAYMENT_OUT', 'REFUND'].includes(type)) {
      direction = 'OUT';
    } else {
      direction = 'IN';
    }
  }

  // R-07: Ownership checks - account belongs to ctx.businessId
  let accountDoc = null;
  if (!accountId || !mongoose.Types.ObjectId.isValid(accountId)) {
    hardErrors.push({
      rule: 'R-07',
      field: 'accountId',
      message: accountId ? 'Invalid account identifier.' : 'Account is required.',
    });
  } else {
    accountDoc = await Account.findOne({ _id: accountId, businessId: ctx.businessId });
    if (!accountDoc) {
      hardErrors.push({
        rule: 'R-07',
        field: 'accountId',
        message: 'You cannot post to another business or account does not exist.',
      });
    }
  }

  // Category check if provided
  if (categoryId) {
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      hardErrors.push({
        rule: 'R-06',
        field: 'categoryId',
        message: 'Choose a valid active category.',
      });
    } else {
      const catDoc = await Category.findOne({ _id: categoryId, businessId: ctx.businessId });
      if (!catDoc || !catDoc.isActive) {
        hardErrors.push({
          rule: 'R-06',
          field: 'categoryId',
          message: 'Choose a valid active category.',
        });
      }
    }
  }

  // R-11: Text field lengths
  if (!description || description.trim().length === 0 || description.length > 200) {
    hardErrors.push({
      rule: 'R-11',
      field: 'description',
      message: 'Description must be 1 to 200 characters; reference at most 50.',
    });
  }

  if (reference && reference.length > 50) {
    hardErrors.push({
      rule: 'R-11',
      field: 'reference',
      message: 'Description must be 1 to 200 characters; reference at most 50.',
    });
  }

  // R-12: Role check
  if (ctx.role === 'STAFF') {
    if (['OPENING'].includes(type)) {
      hardErrors.push({
        rule: 'R-12',
        field: 'role',
        message: 'Your role cannot perform this action.',
      });
    }
  }

  // R-08 & R-09: Refund validation (accept full _id, full/partial receipt reference, or short _id suffix)
  let resolvedReversesEntryId = reversesEntryId;
  if (type === 'REFUND') {
    const rawRef = typeof reversesEntryId === 'string' ? reversesEntryId.trim() : reversesEntryId ? String(reversesEntryId).trim() : '';
    if (!rawRef) {
      hardErrors.push({
        rule: 'R-08',
        field: 'reversesEntryId',
        message: 'A refund must refer to an existing sale (select a sale or enter its Receipt # / ID).',
      });
    } else {
      let originalSale = null;
      if (mongoose.Types.ObjectId.isValid(rawRef)) {
        originalSale = await Transaction.findOne({
          _id: rawRef,
          businessId: ctx.businessId,
        });
      }
      if (!originalSale) {
        const escapedRef = rawRef.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        originalSale = await Transaction.findOne({
          businessId: ctx.businessId,
          type: 'SALE',
          reference: { $regex: `^(RCP-)?${escapedRef}$`, $options: 'i' },
        }).sort({ createdAt: -1 });
      }
      if (!originalSale && /^[0-9a-fA-F]{6,23}$/.test(rawRef)) {
        const recentSales = await Transaction.find({
          businessId: ctx.businessId,
          type: 'SALE',
        })
          .sort({ createdAt: -1 })
          .limit(200);
        originalSale = recentSales.find((s) => s._id.toString().toLowerCase().endsWith(rawRef.toLowerCase())) || null;
      }

      if (!originalSale || originalSale.type !== 'SALE') {
        hardErrors.push({
          rule: 'R-08',
          field: 'reversesEntryId',
          message: 'A refund must refer to an existing sale of your business (check the Receipt # or Sale ID).',
        });
      } else {
        resolvedReversesEntryId = originalSale._id;
        // Calculate prior non-reversed refunds for this sale
        const priorRefundDocs = await Transaction.find({
          businessId: originalSale.businessId,
          reversesEntryId: originalSale._id,
          type: 'REFUND',
        })
          .select('_id amountMinor')
          .lean();

        const refundIds = priorRefundDocs.map((r) => r._id);
        const refundReversals = refundIds.length
          ? await Transaction.find({
              businessId: originalSale.businessId,
              type: 'REVERSAL',
              reversesEntryId: { $in: refundIds },
            })
              .select('reversesEntryId')
              .lean()
          : [];
        const reversedRefundSet = new Set(refundReversals.map((r) => r.reversesEntryId.toString()));

        const totalAlreadyRefunded = priorRefundDocs
          .filter((r) => !reversedRefundSet.has(r._id.toString()))
          .reduce((sum, r) => sum + r.amountMinor, 0);
        const remainingMinor = originalSale.amountMinor - totalAlreadyRefunded;

        if (amountMinor > remainingMinor) {
          const remainingRupees = (remainingMinor / 100).toFixed(2);
          hardErrors.push({
            rule: 'R-09',
            field: 'amount',
            message: `Refund exceeds the remaining ₹${remainingRupees} of this sale.`,
          });
        }
      }
    }
  }

  // --- SOFT RULES (Warn only; bypass if in confirmedSoftRules) ---
  // Only evaluate soft rules if all hard rules pass (as required in Gate 1 Section B2)
  if (hardErrors.length === 0) {
    // R-13: Large amount (> ₹1,00,000 = 10,000,000 paise)
    if (amountMinor > 10000000 && !confirmedSoftRules.includes('R-13')) {
      softWarnings.push({
        rule: 'R-13',
        field: 'amount',
        message: 'This is a large amount (exceeds ₹1,00,000). Check it and confirm.',
      });
    }

    // R-14: Backdated date (more than 30 days before today)
    if (parsedDate) {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      thirtyDaysAgo.setHours(0, 0, 0, 0);

      if (parsedDate < thirtyDaysAgo && !confirmedSoftRules.includes('R-14')) {
        softWarnings.push({
          rule: 'R-14',
          field: 'occurredOn',
          message: 'This entry is dated more than 30 days ago. Confirm the date.',
        });
      }
    }

    // R-15: Possible duplicate within 10 minutes (match account, date, category, amount, type, description, partyName & reference; ignore reversed)
    if (!confirmedSoftRules.includes('R-15') && parsedDate && description) {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      const dayStart = new Date(parsedDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(parsedDate);
      dayEnd.setHours(23, 59, 59, 999);
      const escapeRx = (s) => (s || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const escapedDesc = escapeRx(description);
      const escapedParty = escapeRx(partyName);
      const escapedRef = escapeRx(reference);
      const refFilter = escapedRef
        ? { $regex: `^${escapedRef}$`, $options: 'i' }
        : { $regex: '^(|(RCP|EXP|REF|PAY|TRF|OPN|ADJ|REV)-\\d{8}-\\d+)$', $options: 'i' };

      const candidates = await Transaction.find({
        businessId: ctx.businessId,
        accountId,
        type,
        amountMinor,
        categoryId: categoryId || null,
        occurredOn: { $gte: dayStart, $lte: dayEnd },
        description: { $regex: `^${escapedDesc}$`, $options: 'i' },
        partyName: { $regex: `^${escapedParty}$`, $options: 'i' },
        reference: refFilter,
        createdAt: { $gte: tenMinutesAgo },
      })
        .select('_id')
        .lean();

      if (candidates.length > 0) {
        const candidateIds = candidates.map((c) => c._id);
        const reversals = await Transaction.find({
          businessId: ctx.businessId,
          type: 'REVERSAL',
          reversesEntryId: { $in: candidateIds },
        })
          .select('reversesEntryId')
          .lean();
        const reversedSet = new Set(reversals.map((r) => r.reversesEntryId.toString()));
        const activeDuplicate = candidates.find((c) => !reversedSet.has(c._id.toString()));

        if (activeDuplicate) {
          softWarnings.push({
            rule: 'R-15',
            field: 'duplicate',
            message: `This looks like a duplicate of entry ${activeDuplicate._id}. Save anyway?`,
            duplicateId: activeDuplicate._id,
          });
        }
      }
    }

    // R-16: Missing reference for payment made or payment received
    if (
      ['PAYMENT_IN', 'PAYMENT_OUT'].includes(type) &&
      (!reference || !reference.trim()) &&
      !confirmedSoftRules.includes('R-16')
    ) {
      softWarnings.push({
        rule: 'R-16',
        field: 'reference',
        message: 'No reference given. Add one so the payment can be traced.',
      });
    }

    // R-17: Insufficient balance / negative balance warning on SETTLED OUT entries
    if (
      settlement === 'SETTLED' &&
      direction === 'OUT' &&
      type !== 'REVERSAL' &&
      accountDoc &&
      !confirmedSoftRules.includes('R-17')
    ) {
      const balAgg = await Transaction.aggregate([
        {
          $match: {
            businessId: new mongoose.Types.ObjectId(ctx.businessId),
            accountId: accountDoc._id,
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
      const projectedMinor = currentBalanceMinor - amountMinor;

      if (projectedMinor < 0) {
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
        const projStr = new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          minimumFractionDigits: 2,
        }).format(projectedMinor / 100);

        softWarnings.push({
          rule: 'R-17',
          field: 'amount',
          message: `Insufficient balance: ${accountDoc.name} currently holds ${curStr}. Posting ${outStr} out will make it ${projStr}. Add an Opening Balance first or confirm to continue.`,
          currentBalanceMinor,
          projectedMinor,
        });
      }
    }
  }

  return {
    isValid: hardErrors.length === 0,
    hasSoftWarnings: softWarnings.length > 0,
    hardErrors,
    softWarnings,
    validatedData: {
      businessId: ctx.businessId,
      accountId,
      ...(categoryId ? { categoryId } : {}),
      type,
      direction,
      amountMinor,
      occurredOn: parsedDate,
      description: description.trim(),
      reference: (reference || '').trim(),
      paymentMethod,
      partyName: (partyName || '').trim(),
      partyPhone: (partyPhone || '').trim(),
      settlement,
      ...(resolvedReversesEntryId ? { reversesEntryId: resolvedReversesEntryId } : {}),
      ...(adjustedEntryId ? { adjustedEntryId } : {}),
      ...(idempotencyKey ? { idempotencyKey } : {}),
      ...(staffId ? { staffId } : {}),
      ...(settlesEntryId ? { settlesEntryId } : {}),
      createdBy: ctx.userId,
    },
  };
}
