import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adjustTransaction } from '../api/ledgerApi';
import { Sliders, AlertTriangle, X, Lock } from 'lucide-react';

export default function AdjustmentModal({ transaction, onClose, onSuccess }) {
  const { token, notifyDataChanged } = useAuth();
  const [correctedRupees, setCorrectedRupees] = useState(
    transaction ? (transaction.amountMinor / 100).toFixed(2) : ''
  );
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!transaction) return null;

  const originalRupees = (transaction.amountMinor / 100).toFixed(2);
  const diffRupees = (parseFloat(correctedRupees || 0) - parseFloat(originalRupees)).toFixed(2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Adjustment reason is required.');
      return;
    }
    if (parseFloat(diffRupees) === 0) {
      setError('Corrected amount is identical to the current amount.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await adjustTransaction(token, transaction._id, {
        correctedRupees,
        reason: reason.trim(),
      });
      if (res.success) {
        notifyDataChanged();
        onSuccess && onSuccess(res);
        onClose();
      } else {
        setError(res.error || 'Failed to apply adjustment.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between bg-indigo-500/10">
          <div className="flex items-center space-x-2">
            <Sliders className="w-5 h-5 text-indigo-500" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Correct Entry via Linked Adjustment (FR-10)
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
              {error}
            </div>
          )}

          {/* Original Values */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-mono">
            <div>
              <span className="text-[10px] text-slate-400 block font-sans">ORIGINAL AMOUNT</span>
              <span className="font-bold text-slate-900 dark:text-white">₹{originalRupees}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-sans">DIRECTION</span>
              <span className="font-bold text-slate-900 dark:text-white">{transaction.direction}</span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Corrected Total Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              required
              value={correctedRupees}
              onChange={(e) => setCorrectedRupees(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-base font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {diffRupees !== '0.00' && !isNaN(parseFloat(diffRupees)) && (
              <div className="text-[11px] font-mono mt-1 font-semibold text-indigo-600 dark:text-indigo-400">
                Calculated Delta: {parseFloat(diffRupees) > 0 ? `+₹${diffRupees}` : `-₹${Math.abs(diffRupees)}`}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Correction Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              placeholder="e.g. Typographical error in retail bill #8812"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-700 dark:text-emerald-400 flex items-start gap-2">
            <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              Both the original entry and this adjustment will remain visible with an audit event linking them.
            </div>
          </div>

          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold shadow-glow"
            >
              {loading ? 'Posting Adjustment...' : 'Post Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
