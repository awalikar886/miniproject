import * as balanceService from './balance.service.js';
import * as reconcileService from './reconcile.service.js';
import Transaction from '../../models/transaction.model.js';

export async function getBalance(req, res) {
  try {
    const { id } = req.params;
    const { asOf } = req.query;
    const result = await balanceService.getAccountBalance(req.ctx, id, asOf);
    return res.json({ success: true, ...result });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, code: err.code || 'SERVER_ERROR', error: err.message });
  }
}

export async function getStatement(req, res) {
  try {
    const { id } = req.params;
    const { from, to, page, limit } = req.query;
    const result = await balanceService.getAccountStatement(req.ctx, id, { from, to, page, limit });
    return res.json({ success: true, ...result });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, code: err.code || 'SERVER_ERROR', error: err.message });
  }
}

export async function getSummary(req, res) {
  try {
    const { from, to } = req.query;
    const result = await balanceService.getBusinessFinancialSummary(req.ctx, from, to);
    return res.json({ success: true, ...result });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, code: err.code || 'SERVER_ERROR', error: err.message });
  }
}

export async function postReconciliation(req, res) {
  try {
    const result = await reconcileService.runReconciliation(req.ctx, req.body);
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ success: false, code: err.code || 'SERVER_ERROR', error: err.message });
  }
}

export async function getReconciliations(req, res) {
  try {
    const { accountId } = req.query;
    const records = await reconcileService.listReconciliations(req.ctx, accountId);
    return res.json({ success: true, records });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

/**
 * FR-18: Export period transactions to CSV format with matching totals (AC-15)
 */
export async function exportPeriodCsv(req, res) {
  try {
    const { from, to, accountId } = req.query;
    const filter = { businessId: req.ctx.businessId };

    if (accountId) filter.accountId = accountId;
    if (from || to) {
      filter.occurredOn = {};
      if (from) filter.occurredOn.$gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        filter.occurredOn.$lte = toDate;
      }
    }

    const txns = await Transaction.find(filter)
      .populate('accountId', 'name')
      .populate('categoryId', 'name')
      .sort({ occurredOn: 1, _id: 1 })
      .lean();

    // Generate CSV
    const headers = [
      'Transaction ID',
      'Date',
      'Type',
      'Account',
      'Category',
      'Direction',
      'Amount (Rupees)',
      'Amount (Paise)',
      'Settlement',
      'Party Name',
      'Reference',
      'Description',
    ];

    const escapeCsv = (str) => {
      if (str === null || str === undefined) return '""';
      const s = String(str).replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows = txns.map((t) => [
      escapeCsv(t._id),
      escapeCsv(new Date(t.occurredOn).toISOString().split('T')[0]),
      escapeCsv(t.type),
      escapeCsv(t.accountId ? t.accountId.name : ''),
      escapeCsv(t.categoryId ? t.categoryId.name : ''),
      escapeCsv(t.direction),
      escapeCsv((t.amountMinor / 100).toFixed(2)),
      escapeCsv(t.amountMinor),
      escapeCsv(t.settlement),
      escapeCsv(t.partyName || ''),
      escapeCsv(t.reference || ''),
      escapeCsv(t.description),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ledger_export_${new Date().toISOString().split('T')[0]}.csv"`
    );
    return res.status(200).send(csvContent);
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}
