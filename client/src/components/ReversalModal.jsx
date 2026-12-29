import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { reverseTransaction } from '../api/ledgerApi';
import { RotateCcw, AlertTriangle, X, Lock } from 'lucide-react';

export default function ReversalModal({ transaction, onClose, onSuccess }) {
  const { token, notifyDataChanged } = useAuth();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!transaction) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('A mandatory reason is required to perform a reversal.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await reverseTransaction(token, transaction._id, reason.trim());
      if (res.success) {
        notifyDataChanged();
        onSuccess && onSuccess(res);
        onClose();
      } else {
        setError(res.error || 'Failed to post reversal.');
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
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between bg-amber-500/10">
          <div className="flex items-center space-x-2">
            <RotateCcw className="w-5 h-5 text-amber-500" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Post Linked Reversal Entry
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

          {/* Original Transaction Summary */}
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div className="text-[11px] font-bold uppercase text-slate-400">Target Original Entry</div>
            <div className="flex justify-between font-mono">
              <span className="text-slate-500">ID: {transaction._id}</span>
              <span className="font-bold text-slate-900 dark:text-white">
                ₹{(transaction.amountMinor / 100).toFixed(2)}
              </span>
            </div>
            <div className="text-slate-700 dark:text-slate-300 font-medium">{transaction.description}</div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-700 dark:text-emerald-400 flex items-start gap-2">
            <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <span className="font-bold">Immutability Guarantee:</span> The original transaction will not be deleted or overwritten. An equal and opposite reversal entry will be posted, neutralizing the balance impact while preserving full historical evidence.
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Mandatory Reason for Reversal <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              placeholder="e.g. Counter cashier entered duplicate bill #4491 or incorrect customer account"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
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
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold shadow-sm"
            >
              {loading ? 'Posting Reversal...' : 'Post Reversal Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
