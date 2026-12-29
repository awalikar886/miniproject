import * as ledgerService from './ledger.service.js';
import Category from '../../models/category.model.js';
import Account from '../../models/account.model.js';
import AuditEvent from '../../models/auditEvent.model.js';

export async function createTransaction(req, res) {
  try {
    const result = await ledgerService.postTransaction(req.ctx, req.body);
    if (result.isDuplicate) {
      return res.status(200).json({
        success: true,
        message: 'Transaction already posted (idempotent result).',
        transactionId: result.transactionId,
        transaction: result.transaction,
      });
    }
    return res.status(201).json({
      success: true,
      message: 'Transaction posted successfully and audit event recorded.',
      transactionId: result.transactionId,
      auditEventId: result.auditEventId,
      transaction: result.transaction,
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      success: false,
      code: err.code || 'SERVER_ERROR',
      error: err.message,
      hardErrors: err.hardErrors,
      softWarnings: err.softWarnings,
    });
  }
}

export async function createTransfer(req, res) {
  try {
    const result = await ledgerService.postTransfer(req.ctx, req.body);
    if (result.isDuplicate) {
      return res.status(200).json({
        success: true,
        message: 'Transfer already processed (idempotent result).',
        transferGroupId: result.transferGroupId,
      });
    }
    return res.status(201).json({
      success: true,
      message: 'Transfer posted successfully between accounts.',
      transferGroupId: result.transferGroupId,
      outEntryId: result.outEntryId,
      inEntryId: result.inEntryId,
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      success: false,
      code: err.code || 'SERVER_ERROR',
      error: err.message,
    });
  }
}

export async function reverseTransaction(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const result = await ledgerService.reverseTransaction(req.ctx, id, reason);
    return res.status(201).json({
      success: true,
      message: 'Reversal entry posted successfully. Original entry remains immutable.',
      reversalId: result.reversalId,
      transaction: result.transaction,
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      success: false,
      code: err.code || 'SERVER_ERROR',
      error: err.message,
    });
  }
}

export async function adjustTransaction(req, res) {
  try {
    const { id } = req.params;
    const result = await ledgerService.postAdjustment(req.ctx, id, req.body);
    return res.status(201).json({
      success: true,
      message: 'Adjustment entry posted successfully referencing original entry.',
      adjustmentId: result.adjustmentId,
      deltaRupees: result.deltaRupees,
      adjustmentTxn: result.adjustmentTxn,
    });
  } catch (err) {
    console.error('adjustTransaction caught error:', err);
    const status = err.status || 500;
    return res.status(status).json({
      success: false,
      code: err.code || 'SERVER_ERROR',
      error: err.message,
    });
  }
}

export async function settleTransaction(req, res) {
  try {
    const result = await ledgerService.settlePendingTransaction(req.ctx, req.params.id, req.body);
    return res.status(result.isDuplicate ? 200 : 201).json({
      success: true,
      message: result.fullySettled
        ? 'Pending amount fully settled!'
        : `Partial settlement recorded. Remaining due: ₹${(result.remainingAfterMinor / 100).toFixed(2)}.`,
      ...result,
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      success: false,
      code: err.code || 'SERVER_ERROR',
      error: err.message,
      hardErrors: err.hardErrors,
      softWarnings: err.softWarnings,
    });
  }
}

export async function listTransactions(req, res) {
  try {
    const result = await ledgerService.listTransactions(req.ctx, req.query);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

export async function getTransaction(req, res) {
  try {
    const result = await ledgerService.getTransactionById(req.ctx, req.params.id);
    return res.json({ success: true, ...result });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, code: err.code || 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Category management endpoints (FR-11)
 */
export async function listCategories(req, res) {
  try {
    const categories = await Category.find({ businessId: req.ctx.businessId }).sort({ flow: 1, name: 1 }).lean();
    return res.json({ success: true, categories });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

export async function createCategory(req, res) {
  try {
    const { name, flow } = req.body;
    if (!name || !name.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Category name is required.' });
    }
    if (!['INCOME', 'EXPENSE', 'NEUTRAL'].includes(flow)) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Flow must be INCOME, EXPENSE, or NEUTRAL.' });
    }

    const category = await Category.create({
      businessId: req.ctx.businessId,
      name: name.trim(),
      flow,
      isActive: true,
    });

    await AuditEvent.create({
      businessId: req.ctx.businessId,
      actorId: req.ctx.userId,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: category._id,
      after: category.toObject(),
      notes: `Category "${category.name}" created`,
    });

    return res.status(201).json({ success: true, category });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, code: 'DUPLICATE', error: 'A category with this name already exists in your business.' });
    }
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * Account management endpoints
 */
export async function listAccounts(req, res) {
  try {
    const accounts = await Account.find({ businessId: req.ctx.businessId }).sort({ isDefault: -1, name: 1 }).lean();
    return res.json({ success: true, accounts });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

export async function createAccount(req, res) {
  try {
    const { name, kind, openingBalanceRupees = 0 } = req.body;
    if (!name || !name.trim()) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Account name is required.' });
    }
    if (!['CASH', 'BANK', 'WALLET'].includes(kind)) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Kind must be CASH, BANK, or WALLET.' });
    }

    const account = await Account.create({
      businessId: req.ctx.businessId,
      name: name.trim(),
      kind,
    });

    await AuditEvent.create({
      businessId: req.ctx.businessId,
      actorId: req.ctx.userId,
      action: 'ACCOUNT_CREATED',
      entityType: 'Account',
      entityId: account._id,
      after: account.toObject(),
      notes: `Account "${account.name}" created`,
    });

    // If initial opening balance provided, post atomic OPENING transaction
    const openingMinor = Math.round(parseFloat(openingBalanceRupees) * 100);
    if (!isNaN(openingMinor) && openingMinor > 0) {
      await ledgerService.postTransaction(req.ctx, {
        accountId: account._id,
        type: 'OPENING',
        direction: 'IN',
        amountMinor: openingMinor,
        occurredOn: new Date(),
        description: `Initial Opening Balance for ${account.name}`,
        reference: 'OPENING-BAL',
      });
    }

    return res.status(201).json({ success: true, account });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, code: 'DUPLICATE', error: 'An account with this name already exists in your business.' });
    }
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}
