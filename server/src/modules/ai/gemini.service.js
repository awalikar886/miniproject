/**
 * Gemini AI Service for Financial Explanations (FR-20)
 * Evaluates period totals, cash flow velocity, top expense categories,
 * and reconciliation discrepancies to produce human-readable business advice.
 */
export async function explainFinancialSummary(summaryData, businessName) {
  const apiKey = process.env.GEMINI_API_KEY;

  const prompt = `
You are an expert Chief Financial Officer and Chartered Accountant advising a local business owner ("${businessName}").
Analyze the following authentic, derived ledger metrics and provide:
1. Executive Summary (2-3 concise sentences on whether the business is cash positive and healthy).
2. Key Cash Flow Drivers (Highlight income vs expense ratio, major outflows, and customer dues).
3. Risk & Anomaly Alerts (Note any heavy expenses, unpaid customer receivables, or supplier obligations).
4. Concrete Actionable Next Steps (2-3 immediate, high-priority operational recommendations).

Data:
- Total Cash & Bank Balances: ₹${summaryData.totals.totalCashAndBankRupees}
- Period Income: ₹${summaryData.totals.periodIncomeRupees}
- Period Expenses: ₹${summaryData.totals.periodExpenseRupees}
- Period Refunds: ₹${summaryData.totals.periodRefundRupees}
- Net Cash Flow: ₹${summaryData.totals.netPeriodCashFlowRupees}
- Customer Outstanding Dues (Receivables): ₹${summaryData.totals.customerDuesRupees}
- Supplier Outstanding Payables: ₹${summaryData.totals.supplierPayablesRupees}
- Accounts Breakdown: ${JSON.stringify(summaryData.accounts.map((a) => ({ name: a.name, kind: a.kind, balance: a.balanceRupees })))}

Write in a professional, encouraging, and razor-sharp tone. Keep it under 250 words.
`;

  if (apiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 600,
            },
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (aiText) {
          return {
            source: 'gemini-1.5-flash',
            analysis: aiText,
            timestamp: new Date().toISOString(),
          };
        }
      } else {
        console.warn('[Gemini AI] API call returned non-200:', response.status);
      }
    } catch (err) {
      console.warn('[Gemini AI] Network or API error:', err.message);
    }
  }

  // Built-in intelligent heuristic financial advisor (Fallback / Offline)
  const isCashPositive = summaryData.totals.netPeriodCashFlowMinor >= 0;
  const netRupees = summaryData.totals.netPeriodCashFlowRupees;
  const dues = summaryData.totals.customerDuesRupees;
  const payables = summaryData.totals.supplierPayablesRupees;

  const analysis = `
### 📊 Executive Financial Diagnosis for ${businessName}
* **Cash Flow Position:** Your business is currently **${isCashPositive ? 'CASH FLOW POSITIVE' : 'CASH FLOW NEGATIVE'}** for this reporting cycle, with a net liquidity change of **₹${netRupees}**.
* **Liquidity Buffer:** You hold a combined liquid balance of **₹${summaryData.totals.totalCashAndBankRupees}** across your cash registers, bank accounts, and digital wallets.
* **Credit & Working Capital Alert:** 
  - Outstanding customer dues stand at **₹${dues}**. Prompt collection follow-ups will immediately strengthen counter liquidity.
  - Supplier obligations are **₹${payables}**. Ensure payments are scheduled inside terms to safeguard trade discounts.
* **Operational Recommendation:** Maintain a minimum 15-day operating expense buffer in your primary bank account and record daily counter reconciliations to prevent untraced cash leaks.
  `.trim();

  return {
    source: 'local-rule-engine-fallback',
    analysis,
    timestamp: new Date().toISOString(),
  };
}
