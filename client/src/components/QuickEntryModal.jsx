import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { postTransaction, fetchTransactions } from '../api/ledgerApi';
import { formatINRMinor } from '../utils/formatCurrency';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Clock,
  Sparkles,
} from 'lucide-react';

export default function QuickEntryModal({ isOpen, onClose, onSuccess }) {
  const { token, accounts, categories, isOwner } = useAuth();

  const [type, setType] = useState('SALE');
  const [accountId, setAccountId] = useState(accounts[0]?._id || '');
  const [categoryId, setCategoryId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [settlement, setSettlement] = useState('SETTLED');
  const [reversesEntryId, setReversesEntryId] = useState('');

  const [loading, setLoading] = useState(false);
  const [hardError, setHardError] = useState(null);
  const [softWarnings, setSoftWarnings] = useState([]);
  const [confirmedSoftRules, setConfirmedSoftRules] = useState([]);
  const [recentSales, setRecentSales] = useState([]);

  useEffect(() => {
    if (isOpen && type === 'REFUND' && token) {
      fetchTransactions(token, { type: 'SALE', limit: 30 })
        .then((res) => {
          if (res.success) setRecentSales(res.transactions || []);
        })
        .catch(() => setRecentSales([]));
    }
  }, [isOpen, type, token]);

  const handleClose = () => {
    setHardError(null);
    setSoftWarnings([]);
    setConfirmedSoftRules([]);
    onClose();
  };

  if (!isOpen) return null;

  // Amount in words helper
  const getAmountInWords = (num) => {
    const val = parseFloat(num);
    if (isNaN(val) || val <= 0) return '';
    if (val >= 10000000) return 'Exceeds maximum allowable transaction of ₹1 Crore';
    return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${Math.round(val * 100)} paise)`;
  };

  const handleSubmit = async (e, forceConfirmed = false) => {
    if (e) e.preventDefault();
    if (settlement === 'PENDING' && !partyName.trim()) {
      setHardError(
        ['EXPENSE', 'PAYMENT_OUT'].includes(type)
          ? 'Please enter the Supplier Name so you know whom you owe when settling later.'
          : 'Please enter the Customer Name so you know who owes you when settling later.'
      );
      return;
    }

    setLoading(true);
    setHardError(null);

    const rulesToConfirm = forceConfirmed ? softWarnings.map((w) => w.rule) : confirmedSoftRules;

    const payload = {
      accountId: accountId || accounts[0]?._id,
      categoryId: categoryId || undefined,
      type,
      amountRupees,
      occurredOn,
      description,
      reference,
      partyName,
      partyPhone,
      settlement,
      reversesEntryId: type === 'REFUND' ? reversesEntryId : undefined,
      confirmedSoftRules: rulesToConfirm,
      idempotencyKey: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };

    try {
      const res = await postTransaction(token, payload);
      if (res.success) {
        onSuccess && onSuccess(res);
        onClose();
        // Reset fields
        setAmountRupees('');
        setDescription('');
        setReference('');
        setPartyName('');
        setPartyPhone('');
        setSoftWarnings([]);
        setConfirmedSoftRules([]);
      } else if (res.code === 'SOFT_WARNING') {
        setSoftWarnings(res.softWarnings || []);
      } else {
        setHardError(res.error || 'Validation failed.');
      }
    } catch (err) {
      setHardError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-brand-500/10 text-brand-500 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Record Money Event</h3>
              <p className="text-[11px] text-slate-500">Every entry is rule-checked and permanently auditable</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* Hard Error Banner */}
          {hardError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-bold">Transaction Blocked by Rule</div>
                <div>{hardError}</div>
              </div>
            </div>
          )}

          {/* Soft Warning Banner (Gate 1 Section B2) */}
          {softWarnings.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4" /> Soft Rule Warning (Confirmation Required)
              </div>
              <ul className="list-disc list-inside space-y-1 pl-1">
                {softWarnings.map((w, idx) => (
                  <li key={idx}>
                    <span className="font-mono font-bold">[{w.rule}]</span> {w.message}
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSoftWarnings([])}
                  className="px-3 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs"
                >
                  Edit Entry
                </button>
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e, true)}
                  className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs shadow-sm"
                >
                  Confirm & Save Anyway
                </button>
              </div>
            </div>
          )}

          {/* Type Selector Tabs */}
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
              Transaction Classification
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setType('SALE')}
                className={`py-1.5 rounded-lg text-center transition-all ${
                  type === 'SALE'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Sale
              </button>
              <button
                type="button"
                onClick={() => setType('EXPENSE')}
                className={`py-1.5 rounded-lg text-center transition-all ${
                  type === 'EXPENSE'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setType('REFUND')}
                className={`py-1.5 rounded-lg text-center transition-all ${
                  type === 'REFUND'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Refund
              </button>
              <button
                type="button"
                onClick={() => setType('PAYMENT_IN')}
                className={`py-1.5 rounded-lg text-center transition-all ${
                  type === 'PAYMENT_IN'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Customer Due
              </button>
              <button
                type="button"
                onClick={() => setType('PAYMENT_OUT')}
                className={`py-1.5 rounded-lg text-center transition-all ${
                  type === 'PAYMENT_OUT'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Supplier Paid
              </button>
            </div>
          </div>

          {/* Amount & Account */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Amount (₹ Rupees) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-sm font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono text-base font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              {amountRupees && (
                <p className="text-[10px] text-brand-600 dark:text-brand-400 mt-1 font-mono font-medium">
                  {getAmountInWords(amountRupees)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Target Account <span className="text-rose-500">*</span>
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {accounts.map((acc) => (
                  <option key={acc._id} value={acc._id}>
                    {acc.name} ({acc.kind})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Transaction Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">None / General</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name} ({cat.flow})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Refund Specific: Reversal Reference ID (R-08, R-09) */}
          {type === 'REFUND' && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
              <label className="block text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                Original Sale (Receipt # or Sale ID) <span className="text-rose-500">*</span>
              </label>
              {recentSales.length > 0 && (
                <select
                  value={recentSales.some((s) => s._id === reversesEntryId) ? reversesEntryId : ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    setReversesEntryId(id);
                    const picked = recentSales.find((s) => s._id === id);
                    if (picked) {
                      if (!description) setDescription(`Refund: ${picked.description}`.slice(0, 200));
                      if (!partyName && picked.partyName) setPartyName(picked.partyName);
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-darkCard border border-amber-300 dark:border-amber-700 text-xs text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="">-- Pick a recent sale --</option>
                  {recentSales.map((s) => (
                    <option key={s._id} value={s._id}>
                      {(s.reference || s._id.slice(-8))} · {formatINRMinor(s.amountMinor)} · {s.description}
                      {s.partyName ? ` (${s.partyName})` : ''}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                required
                placeholder="Or enter Receipt # (e.g. RCP-20261229-0003) / Sale ID"
                value={reversesEntryId}
                onChange={(e) => setReversesEntryId(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-darkCard border border-amber-300 dark:border-amber-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
              />
              <p className="text-[10px] text-amber-600 dark:text-amber-400">
                Rule R-08 &amp; R-09: Accepts full/partial Receipt # (e.g. <code>20261229-0003</code>), short ID, or full Sale ID.
              </p>
            </div>
          )}

          {/* Description & Reference */}
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Description (1 to 200 chars) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={200}
              placeholder="e.g. 10 Bags of Sugar & Basmati Rice restock"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <div className="text-[10px] text-right text-slate-400 mt-0.5">
              {description.length}/200
            </div>
          </div>

          {/* Party Name, Phone & Reference Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                {['EXPENSE', 'PAYMENT_OUT'].includes(type) ? 'Supplier Name' : 'Customer Name'}
                {settlement === 'PENDING' && <span className="text-rose-500"> *</span>}
              </label>
              <input
                type="text"
                required={settlement === 'PENDING'}
                placeholder={
                  ['EXPENSE', 'PAYMENT_OUT'].includes(type) ? 'e.g. APMC Vendor' : 'e.g. Rajesh Kumar'
                }
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                  settlement === 'PENDING'
                    ? 'border-amber-400 dark:border-amber-600'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                maxLength={20}
                placeholder="e.g. 98450 11223"
                value={partyPhone}
                onChange={(e) => setPartyPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Receipt / Invoice # <span className="text-[10px] normal-case font-normal text-slate-400">(auto)</span>
              </label>
              <input
                type="text"
                maxLength={50}
                placeholder="Auto on save"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>
          {settlement === 'PENDING' && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 -mt-2">
              Required for <strong>PENDING</strong> entries so you always know who to settle with later.
            </p>
          )}

          {/* Settlement Status */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                Settlement Status
              </span>
              <span className="text-[11px] text-slate-400">
                {settlement === 'SETTLED'
                  ? 'Real-time cash/bank movement (updates derived balance)'
                  : 'Outstanding credit tab / unpaid pending balance'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettlement('SETTLED')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  settlement === 'SETTLED'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                SETTLED
              </button>
              <button
                type="button"
                onClick={() => setSettlement('PENDING')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  settlement === 'PENDING'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                PENDING
              </button>
            </div>
          </div>

          {/* Buttons */}
          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold shadow-glow transition-all active:scale-95 flex items-center gap-1.5"
            >
              {loading ? 'Validating Rules...' : 'Post Immutable Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
