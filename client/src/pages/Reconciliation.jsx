import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchAccountBalance,
  submitReconciliation,
  fetchReconciliations,
} from '../api/balanceApi';
import { formatINRMinor } from '../utils/formatCurrency';
import confetti from 'canvas-confetti';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  History,
  Lock,
  Sparkles,
  Banknote,
  Coins,
} from 'lucide-react';

export default function Reconciliation() {
  const { token, accounts, business, dataVersion, notifyDataChanged } = useAuth();

  const [accountId, setAccountId] = useState(accounts[0]?._id || '');
  const [expectedData, setExpectedData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Cash denomination counts
  const [denominations, setDenominations] = useState({
    500: '',
    200: '',
    100: '',
    50: '',
    20: '',
    10: '',
    coins: '',
  });

  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [recentReconciliations, setRecentReconciliations] = useState([]);
  const [resultMsg, setResultMsg] = useState(null);

  // Compute total counted amount from denominations
  const totalCountedRupees = Object.entries(denominations).reduce((acc, [denom, count]) => {
    const qty = parseInt(count, 10);
    if (isNaN(qty) || qty <= 0) return acc;
    if (denom === 'coins') return acc + qty;
    return acc + parseInt(denom, 10) * qty;
  }, 0);

  const loadData = async () => {
    if (!token || !accountId) return;
    setLoading(true);
    try {
      const [balRes, recRes] = await Promise.all([
        fetchAccountBalance(token, accountId),
        fetchReconciliations(token, accountId),
      ]);
      if (balRes.success) setExpectedData(balRes);
      if (recRes.success) setRecentReconciliations(recRes.records || []);
    } catch (err) {
      console.error(err);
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
    loadData();
  }, [token, accountId, dataVersion]);

  const expectedRupees = expectedData ? parseFloat(expectedData.balanceRupees) : 0;
  const differenceRupees = totalCountedRupees - expectedRupees;

  const handleDenominationChange = (key, val) => {
    setDenominations((prev) => ({ ...prev, [key]: val }));
  };

  const handleClearKeypad = () => {
    setDenominations({ 500: '', 200: '', 100: '', 50: '', 20: '', 10: '', coins: '' });
    setNotes('');
    setResultMsg(null);
  };

  const handleSubmitReconciliation = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setResultMsg(null);

    try {
      const res = await submitReconciliation(token, {
        accountId,
        countedRupees: totalCountedRupees.toFixed(2),
        notes: notes.trim() || 'Physical counter cash audit',
      });

      if (res.success) {
        setResultMsg(res);
        if (res.status === 'MATCHED') {
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        }
        notifyDataChanged();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-brand-500" />
            Physical Cash & Bank Reconciliation (FR-17)
          </h1>
          <p className="text-xs text-slate-500">
            Compare physically counted cash against derived ledger balance. Mismatches never altered silently.
          </p>
        </div>

        <select
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
        >
          {accounts.map((a) => (
            <option key={a._id} value={a._id}>
              {a.name} ({a.kind})
            </option>
          ))}
        </select>
      </div>

      {/* Main Reconciliation Station Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Physical Denomination Calculator */}
        <div className="lg:col-span-7 bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <Banknote className="w-4 h-4 text-brand-500" />
              Cash Drawer Denomination Tally
            </h3>
            <button
              onClick={handleClearKeypad}
              className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-semibold"
            >
              Reset Counts
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[500, 200, 100, 50, 20, 10].map((d) => (
              <div
                key={d}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
              >
                <div className="flex justify-between items-center text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  <span>₹{d} notes</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    = ₹{((parseInt(denominations[d], 10) || 0) * d).toLocaleString()}
                  </span>
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={denominations[d]}
                  onChange={(e) => handleDenominationChange(d, e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-darkCard border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            ))}

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between items-center text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                <span>Coins & Others</span>
                <span className="font-mono text-[10px] text-slate-400">
                  = ₹{(parseInt(denominations.coins, 10) || 0).toLocaleString()}
                </span>
              </div>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={denominations.coins}
                onChange={(e) => handleDenominationChange('coins', e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-darkCard border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
              Reconciliation Audit Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Evening closing cash physical verification by Akash Walikar"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <button
            onClick={handleSubmitReconciliation}
            disabled={submitting || totalCountedRupees <= 0}
            className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-glow transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            <span>Lock & Commit Reconciliation Audit Event (I7)</span>
          </button>
        </div>

        {/* Right: Discrepancy & Match Engine */}
        <div className="lg:col-span-5 space-y-5">
          {/* Status Metric Card */}
          <div
            className={`p-6 rounded-3xl border shadow-sm space-y-4 ${
              differenceRupees === 0 && totalCountedRupees > 0
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : differenceRupees < 0 && totalCountedRupees > 0
                ? 'bg-rose-500/10 border-rose-500/30'
                : 'bg-white dark:bg-darkCard border-slate-200 dark:border-darkBorder'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Reconciliation Comparison
              </span>
              <span
                className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold ${
                  differenceRupees === 0 && totalCountedRupees > 0
                    ? 'bg-emerald-500 text-white'
                    : differenceRupees !== 0 && totalCountedRupees > 0
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {totalCountedRupees === 0
                  ? 'AWAITING COUNT'
                  : differenceRupees === 0
                  ? '100% MATCHED'
                  : 'DISCREPANCY DETECTED'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/50 dark:border-slate-800/50">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Expected (Derived)
                </span>
                <span className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {formatINRMinor(expectedData?.balanceMinor || 0)}
                </span>
                <span className="text-[10px] text-slate-400 block font-mono">from saved transactions</span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Physically Counted
                </span>
                <span className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {formatINRMinor(Math.round(totalCountedRupees * 100))}
                </span>
                <span className="text-[10px] text-slate-400 block font-mono">from denomination tally</span>
              </div>
            </div>

            {/* Discrepancy Differential */}
            <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800/50 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Difference:
              </span>
              <span
                className={`text-lg font-black font-mono ${
                  Math.round(differenceRupees * 100) === 0
                    ? 'text-emerald-500'
                    : differenceRupees > 0
                    ? 'text-indigo-500'
                    : 'text-rose-500'
                }`}
              >
                {Math.round(differenceRupees * 100) > 0
                  ? `+${formatINRMinor(Math.round(differenceRupees * 100))} (Surplus)`
                  : Math.round(differenceRupees * 100) < 0
                  ? `${formatINRMinor(Math.round(differenceRupees * 100))} (Shortage)`
                  : '₹0.00 (Zero Difference)'}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              Note: The system never alters historical transactions silently. A discrepancy remains recorded as an audit fact, and adjustments must be posted explicitly as linked correction entries (FR-10).
            </p>
          </div>

          {/* Recent Reconciliations Log */}
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-3xl p-5 shadow-sm space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Recent Reconciliations
            </h4>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {recentReconciliations.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-2">No prior reconciliations logged.</p>
              ) : (
                recentReconciliations.map((rec) => (
                  <div
                    key={rec._id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between font-mono"
                  >
                    <div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {new Date(rec.asOf).toLocaleDateString('en-IN')}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Exp: ₹{rec.expectedRupees} · Count: ₹{rec.countedRupees}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        rec.status === 'MATCHED'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/10 text-rose-500'
                      }`}
                    >
                      {rec.status} ({rec.differenceRupees})
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
