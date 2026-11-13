import * as geminiService from './gemini.service.js';
import * as balanceService from '../balance/balance.service.js';
import Business from '../../models/business.model.js';

export async function explainSummary(req, res) {
  try {
    const { from, to } = req.query;
    const summaryData = await balanceService.getBusinessFinancialSummary(req.ctx, from, to);
    const business = await Business.findById(req.ctx.businessId).lean();
    const businessName = business ? business.name : 'Your Local Store';

    const result = await geminiService.explainFinancialSummary(summaryData, businessName);

    return res.json({
      success: true,
      businessName,
      ...result,
      summaryData,
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}
