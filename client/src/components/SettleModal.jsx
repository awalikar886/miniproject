import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { settleTransaction } from '../api/ledgerApi';
import { formatINRMinor } from '../utils/formatCurrency';
import { CheckCircle2, AlertTriangle, X, Lock, IndianRupee, User, Phone, Calendar, FileText } from 'lucide-react';

export default function SettleModal({ transaction, onClose, onSuccess }) {
  const { token, accounts, notifyDataChanged } = useAuth();

  const remainingDueMinor =
    transaction?.remainingDueMinor !== undefined
      ? transaction.remainingDueMinor
      : transaction?.amountMinor || 0;
  const settledMinor = transaction?.settledMinor || 0;

  const activeAccounts = (accounts || []).filter((a) => a.status === 'ACTIVE');

  const [amountRupees, setAmountRupees] = useState((remainingDueMinor / 100).toFixed(2));
  const [accountId, setAccountId] = useState(
    transaction?.accountId?._id || transaction?.accountId || activeAccounts[0]?._id || ''
  );
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().split('T')[0]);
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [softWarnings, setSoftWarnings] = useState([]);

  useEffect(() => {
    if (transaction) {
      const rem =
        transaction.remainingDueMinor !== undefined
          ? transaction.remainingDueMinor
          : transaction.amountMinor || 0;
      setAmountRupees((rem / 100).toFixed(2));
      setAccountId(
        transaction.accountId?._id || transaction.accountId || activeAccounts[0]?._id || ''
      );
      setError(null);
      setSoftWarnings([]);
      setReference('');
      setNotes('');
    }
  }, [transaction]);

  if (!transaction) return null;

  const isReceivable = transaction.direction === 'IN';
  const shortId = transaction._id.toString().slice(-6).toUpperCase();

  const submitSettlement = async (confirmedSoftRules = []) => {
    setLoading(true);
    setError(null);
    try {
      const res = await settleTransaction(token, transaction._id, {
        accountId,
        amountRupees,
        occurredOn,
        paymentMethod,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
        confirmedSoftRules,
        idempotencyKey: `settle-${transaction._id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });

      if (res.success) {
        notifyDataChanged();
        onSuccess && onSuccess(res);
        onClose();
      } else if (res.code === 'SOFT_WARNING') {
        setSoftWarnings(res.softWarnings || []);
      } else {
        setError(res.error || 'Failed to settle pending amount.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSoftWarnings([]);
    await submitSettlement([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between bg-emerald-500/10">
          <div className="flex items-center space-x-2">
            <IndianRupee className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {isReceivable ? 'Receive Customer Due (Settle)' : 'Pay Supplier Due (Settle)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Posts a linked {isReceivable ? 'PAYMENT_IN' : 'PAYMENT_OUT'} (SETTLED) entry
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {softWarnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Soft Rule Warning (Confirmation Required)
              </div>
              <ul className="list-disc list-inside space-y-1">
                {softWarnings.map((w, i) => (
                  <li key={i}>
                    <span className="font-mono font-bold">[{w.rule}]</span> {w.message}
                  </li>
                ))}
              </ul>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSoftWarnings([])}
                  className="px-3 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitSettlement(softWarnings.map((w) => w.rule))}
                  className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs"
                >
                  Confirm &amp; Settle
                </button>
              </div>
            </div>
          )}

          {/* Original Pending Summary */}
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5">
            <div className="flex justify-between items-start gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {transaction.partyName ? (
                    <span className="inline-flex items-center gap-1 font-extrabold text-sm text-slate-900 dark:text-white">
                      <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      {isReceivable ? 'Customer: ' : 'Supplier: '}
                      {transaction.partyName}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-bold">
                      <User className="w-3.5 h-3.5" />
                      {isReceivable ? 'Customer: Not specified' : 'Supplier: Not specified'}
                    </span>
                  )}
                  {transaction.partyPhone && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                      <Phone className="w-3 h-3" />
                      {transaction.partyPhone}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {transaction.description}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {transaction.occurredOn
                      ? new Date(transaction.occurredOn).toISOString().split('T')[0]
                      : '—'}
                  </span>
                  {transaction.reference && (
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      Ref: {transaction.reference}
                    </span>
                  )}
                </div>
              </div>
              <span className="font-mono text-[10px] text-slate-400">#{shortId}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono">
              <div>
                <span className="text-[10px] text-slate-400 font-sans block">ORIGINAL</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {formatINRMinor(transaction.amountMinor)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-sans block">PAID SO FAR</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINRMinor(settledMinor)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-sans block">REMAINING</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">
                  {formatINRMinor(remainingDueMinor)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Settlement Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={(remainingDueMinor / 100).toFixed(2)}
                required
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-base font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                {isReceivable ? 'Receive Into Account' : 'Pay From Account'}
              </label>
              <select
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none"
              >
                {activeAccounts.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} ({a.kind})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CARD">Card</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Receipt / Ref # <span className="text-[10px] normal-case font-normal text-slate-400">(auto)</span>
              </label>
              <input
                type="text"
                maxLength={50}
                placeholder="Auto-generated if blank"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                maxLength={100}
                placeholder="e.g. Received via GPay"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-700 dark:text-emerald-400 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            <span>
              The original pending entry stays untouched. This creates a linked settlement record and updates your balances &amp; dues immediately.
            </span>
          </div>

          <div className="pt-1 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || remainingDueMinor <= 0}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{loading ? 'Settling...' : 'Confirm Settlement'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
