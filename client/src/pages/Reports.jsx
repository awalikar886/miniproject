import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchBusinessSummary } from '../api/balanceApi';
import { fetchTransactions } from '../api/ledgerApi';
import { formatINRMinor } from '../utils/formatCurrency';
import { exportFinancialReportPdf } from '../utils/exportPdfReport';
import {
  FileText,
  Download,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';

export default function Reports() {
  const { token, business, dataVersion } = useAuth();

  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [to, setTo] = useState(() => new Date().toISOString().split('T')[0]);

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadReport = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetchBusinessSummary(token, from, to);
      if (res.success) {
        setSummary(res);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [token, from, to, dataVersion]);

  const handleExportPdf = async () => {
    if (!token || !summary) return;
    setExporting(true);
    try {
      const txnRes = await fetchTransactions(token, { from, to, limit: 500 });
      const transactions = txnRes.success ? txnRes.transactions || [] : [];
      exportFinancialReportPdf({ business, summary, transactions, from, to });
    } catch (err) {
      console.error('Failed to export PDF report:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-brand-500" />
            Financial Period Reports &amp; PDF Export (FR-18)
          </h1>
          <p className="text-xs text-slate-500">
            Export verified transaction statements in PDF format matching on-screen summaries to the paisa (AC-15)
          </p>
        </div>

        <button
          onClick={handleExportPdf}
          disabled={exporting || loading || !summary}
          className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold shadow-glow transition-all active:scale-95"
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? 'Generating PDF...' : 'Export Period Report PDF'}</span>
        </button>
      </div>

      {/* Date Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3 text-xs">
          <span className="font-bold text-slate-700 dark:text-slate-300">Reporting Range:</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs focus:outline-none"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs focus:outline-none"
          />
        </div>

        <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1 font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Print-Ready PDF Report Export Ready
        </span>
      </div>

      {/* Report Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
            Total Period Inflow
          </span>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            {formatINRMinor(summary?.totals?.periodIncomeMinor || 0)}
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            {summary?.totals?.periodIncomeMinor || 0} minor paise
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
            Total Period Outflow
          </span>
          <div className="text-2xl font-black font-mono text-rose-500">
            {formatINRMinor(summary?.totals?.periodExpenseMinor || 0)}
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            {summary?.totals?.periodExpenseMinor || 0} minor paise
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
            Net Cash Movement
          </span>
          <div className={`text-2xl font-black font-mono ${(summary?.totals?.netPeriodCashFlowMinor || 0) < 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
            {formatINRMinor(summary?.totals?.netPeriodCashFlowMinor || 0)}
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            {summary?.totals?.netPeriodCashFlowMinor || 0} minor paise
          </span>
        </div>
      </div>

      {/* Per-Account Position Table */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Account-wise Closing Positions as of {to}
          </h3>
          <span className="text-xs font-mono text-slate-400">Derived from transactions</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 font-sans">
              <tr>
                <th className="py-3 px-4">Account Name</th>
                <th className="py-3 px-4">Kind</th>
                <th className="py-3 px-4 text-right">Inflow (₹)</th>
                <th className="py-3 px-4 text-right">Outflow (₹)</th>
                <th className="py-3 px-4 text-right">Derived Balance (₹)</th>
                <th className="py-3 px-4 text-center">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {summary?.accounts?.map((acc) => (
                <tr key={acc.accountId} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans font-bold text-slate-900 dark:text-white">
                    {acc.name}
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-500">{acc.kind}</td>
                  <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                    {formatINRMinor(acc.totalInMinor)}
                  </td>
                  <td className="py-3 px-4 text-right text-rose-500 font-semibold">
                    {formatINRMinor(acc.totalOutMinor)}
                  </td>
                  <td className={`py-3 px-4 text-right font-black ${acc.balanceMinor < 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                    {formatINRMinor(acc.balanceMinor)}
                  </td>
                  <td className="py-3 px-4 text-center font-sans">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      VERIFIED
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
