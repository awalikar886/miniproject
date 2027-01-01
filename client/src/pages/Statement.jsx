import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAccountStatement, fetchBusinessSummary } from '../api/balanceApi';
import { fetchTransactions } from '../api/ledgerApi';
import { formatINRMinor } from '../utils/formatCurrency';
import { exportStatementPdf } from '../utils/exportPdfReport';
import {
  FileCheck2,
  ShieldCheck,
  Calendar,
  Lock,
  Download,
  CheckCircle2,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';

export default function Statement() {
  const { token, business, accounts, dataVersion } = useAuth();

  const [accountId, setAccountId] = useState(accounts[0]?._id || '');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [to, setTo] = useState(() => new Date().toISOString().split('T')[0]);

  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  const loadStatement = async () => {
    if (!token || !accountId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAccountStatement(token, accountId, { from, to, limit: 100 });
      if (res.success) {
        setStatement(res);
      } else {
        setError(res.error || 'Failed to fetch statement');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accounts.length > 0 && !accountId) {
      setAccountId(accounts[0]._id);
    }
  }, [accounts]);

  useEffect(() => {
    loadStatement();
  }, [token, accountId, from, to, dataVersion]);

  const handleExport = async () => {
    if (!token || exporting) return;
    setExporting(true);
    setError(null);
    try {
      const allTxns = [];
      let page = 1;
      let totalPages = 1;
      while (page <= totalPages) {
        const res = await fetchTransactions(token, { page, limit: 100 });
        if (!res.success) {
          throw new Error(res.error || 'Failed to load all transactions for PDF export.');
        }
        allTxns.push(...(res.transactions || []));
        totalPages = res.pagination?.totalPages || 1;
        page += 1;
      }

      const summaryRes = await fetchBusinessSummary(token);
      exportStatementPdf({
        business,
        summary: summaryRes?.success ? summaryRes : null,
        transactions: allTxns,
      });
    } catch (err) {
      setError(err.message || 'Failed to generate PDF statement.');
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
            <FileCheck2 className="w-5 h-5 text-brand-500" />
            Mathematical Statement & Proof Engine
          </h1>
          <p className="text-xs text-slate-500">
            Proof property: closingBalanceMinor (Statement) strictly equals balanceMinor (Aggregation)
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          title="Exports ALL transactions across all accounts & dates, grouped into separate sections by type"
          className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-sm"
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? 'Generating PDF...' : 'Export Statement PDF'}</span>
        </button>
      </div>

      {/* Selectors Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Select Account to Prove
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
            >
              {accounts.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} ({a.kind})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                From Date
              </label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                To Date
              </label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono focus:outline-none"
              />
            </div>
          </div>
        </div>

        <button
          onClick={loadStatement}
          className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-500 shadow-glow"
        >
          Verify Invariant
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Proof Banner */}
      {statement && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-indigo-500/10 to-transparent border border-emerald-500/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {statement.proofValid ? 'Mathematical Invariant Verified' : 'Mathematical Invariant Mismatch'}
                </span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full text-white font-bold ${statement.proofValid ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                  {statement.proofValid ? 'PASS' : 'FAIL'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono mt-0.5">
                Opening ({formatINRMinor(statement.openingBalanceMinor)}) + Inflow - Outflow = Closing (
                {formatINRMinor(statement.closingBalanceMinor)})
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 text-right">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block font-mono">
                Closing Derived Balance
              </span>
              <span className={`text-xl font-black font-mono ${statement.closingBalanceMinor < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {formatINRMinor(statement.closingBalanceMinor)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Statement Table with Running Balance */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Chronological Statement Rows ({statement?.rows?.length || 0} entries)
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Running Balance Computed via $setWindowFields
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Party & Description</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4 text-right">Inflow (IN)</th>
                <th className="py-3 px-4 text-right">Outflow (OUT)</th>
                <th className="py-3 px-4 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400 font-sans">
                    <div className="animate-spin w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                    Computing running balance proof...
                  </td>
                </tr>
              ) : statement?.rows?.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400 font-sans italic">
                    No transactions occurred in this reporting window.
                  </td>
                </tr>
              ) : (
                statement?.rows?.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                      {new Date(row.occurredOn).toISOString().split('T')[0]}
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          row.type === 'SALE'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : row.type === 'EXPENSE'
                            ? 'bg-rose-500/10 text-rose-500'
                            : row.type === 'REFUND'
                            ? 'bg-amber-500/10 text-amber-500'
                            : 'bg-indigo-500/10 text-indigo-500'
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans max-w-xs truncate">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {row.description}
                      </div>
                      {row.partyName && (
                        <div className="text-[10px] text-slate-400">Party: {row.partyName}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400">{row.reference || '—'}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
                      {row.direction === 'IN' ? `+${formatINRMinor(row.amountMinor)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-rose-500 font-semibold whitespace-nowrap">
                      {row.direction === 'OUT' ? `-${formatINRMinor(row.amountMinor)}` : '—'}
                    </td>
                    <td className={`py-3 px-4 text-right font-black whitespace-nowrap ${row.runningBalanceMinor < 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                      {formatINRMinor(row.runningBalanceMinor)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
