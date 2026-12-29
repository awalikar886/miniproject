import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { postTransaction, fetchTransactions } from '../api/ledgerApi';
import { formatINRMinor } from '../utils/formatCurrency';
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  RotateCcw,
  QrCode,
  CreditCard,
  Banknote,
  Sparkles,
  ShoppingBag,
} from 'lucide-react';

export default function CounterEntry() {
  const { token, accounts, categories, notifyDataChanged } = useAuth();

  const [type, setType] = useState('SALE');
  const [amountRupees, setAmountRupees] = useState('');
  const [description, setDescription] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [reference, setReference] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [accountId, setAccountId] = useState(accounts[0]?._id || '');
  const [settlement, setSettlement] = useState('SETTLED');
  const [reversesEntryId, setReversesEntryId] = useState('');

  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [softWarning, setSoftWarning] = useState(null);
  const [recentSales, setRecentSales] = useState([]);

  useEffect(() => {
    if (type === 'REFUND' && token) {
      fetchTransactions(token, { type: 'SALE', limit: 30 })
        .then((res) => {
          if (res.success) setRecentSales(res.transactions || []);
        })
        .catch(() => setRecentSales([]));
    }
  }, [type, token]);

  const quickAdds = [50, 100, 200, 500, 1000, 2000];

  const handleAddAmount = (num) => {
    const current = parseFloat(amountRupees || 0);
    setAmountRupees((current + num).toFixed(2));
  };

  const handleClear = () => {
    setAmountRupees('');
    setDescription('');
    setPartyName('');
    setPartyPhone('');
    setReference('');
    setErrorMsg(null);
    setSuccessMsg(null);
    setSoftWarning(null);
  };

  const handleQuickSubmit = async (e, forceConfirmed = false) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (settlement === 'PENDING' && !partyName.trim()) {
      setErrorMsg('Please enter the Customer Name for a Credit Tab (PENDING) so you know who owes you later.');
      return;
    }

    setLoading(true);

    const payload = {
      accountId: accountId || accounts[0]?._id,
      type,
      amountRupees,
      occurredOn: new Date().toISOString().split('T')[0],
      description: description.trim() || `Counter ${type.toLowerCase()} item`,
      reference: reference.trim(),
      partyName: partyName.trim(),
      partyPhone: partyPhone.trim(),
      paymentMethod,
      settlement,
      reversesEntryId: type === 'REFUND' ? reversesEntryId : undefined,
      confirmedSoftRules: forceConfirmed ? ['R-13', 'R-14', 'R-15', 'R-16', 'R-17'] : [],
      idempotencyKey: `counter-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };

    try {
      const res = await postTransaction(token, payload);
      if (res.success) {
        const refNo = res.transaction?.reference || res.transactionId;
        const postedMsg = `Receipt #${refNo} posted (${res.transaction.amountMinor} paise).`;
        handleClear();
        setLastReceipt(refNo);
        setSuccessMsg(postedMsg);
        notifyDataChanged();
      } else if (res.code === 'SOFT_WARNING') {
        setSoftWarning(res.softWarnings?.[0]?.message || 'Warning on transaction');
      } else {
        setErrorMsg(res.error || 'Failed to post entry.');
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-brand-500" />
            Counter POS Register
          </h1>
          <p className="text-xs text-slate-500">
            Rapid checkout mode for shop owners & cashiers (FR-06, NFR-07: under 60 seconds)
          </p>
        </div>
        <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5 font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Rule-Checked Records Active
        </div>
      </div>

      {/* Main Counter Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Register Keypad & Form */}
        <div className="lg:col-span-7 bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-3xl p-6 shadow-sm space-y-5">
          {/* Classification Tabs */}
          <div className="grid grid-cols-4 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setType('SALE');
                setSettlement('SETTLED');
              }}
              className={`py-2 rounded-xl transition-all ${
                type === 'SALE' && settlement === 'SETTLED'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Sale (Cash)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('SALE');
                setSettlement('PENDING');
              }}
              className={`py-2 rounded-xl transition-all ${
                type === 'SALE' && settlement === 'PENDING'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Credit Tab
            </button>
            <button
              type="button"
              onClick={() => {
                setType('EXPENSE');
                setSettlement('SETTLED');
              }}
              className={`py-2 rounded-xl transition-all ${
                type === 'EXPENSE'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Shop Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setType('REFUND');
                setSettlement('SETTLED');
              }}
              className={`py-2 rounded-xl transition-all ${
                type === 'REFUND'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Refund Return
            </button>
          </div>

          {/* Amount Display */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Counter Bill Total (₹)
            </span>
            <div className="flex items-center space-x-2">
              <span className="text-3xl font-black text-slate-400">₹</span>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="w-full bg-transparent text-3xl sm:text-4xl font-black font-mono text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
            {amountRupees && (
              <div className="text-xs font-mono font-bold text-brand-600 dark:text-brand-400 mt-2">
                Paise: {Math.round(parseFloat(amountRupees || 0) * 100)} paise
              </div>
            )}
          </div>

          {/* Quick Denomination Chips */}
          <div>
            <span className="text-[11px] font-bold uppercase text-slate-400 block mb-2">
              Quick Add Denominations
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {quickAdds.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleAddAmount(val)}
                  className="py-2 rounded-xl bg-slate-100 hover:bg-brand-50 hover:text-brand-600 dark:bg-slate-800 dark:hover:bg-brand-900/30 text-xs font-bold font-mono text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all active:scale-95"
                >
                  +₹{val}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method Selector */}
          <div>
            <span className="text-[11px] font-bold uppercase text-slate-400 block mb-2">
              Tender Method & Drawer
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === 'CASH'
                    ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <Banknote className="w-5 h-5" />
                <span className="text-xs font-bold">Physical Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === 'UPI'
                    ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <QrCode className="w-5 h-5" />
                <span className="text-xs font-bold">Shop UPI QR</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('CARD')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === 'CARD'
                    ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-xs font-bold">Card Swipe / POS</span>
              </button>
            </div>
          </div>

          {/* Details Input */}
          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                Item / Bill Description <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Daily Groceries & Milk Bill"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  {type === 'EXPENSE' ? 'Supplier Name' : 'Customer Name'}
                  {settlement === 'PENDING' && <span className="text-rose-500"> *</span>}
                </label>
                <input
                  type="text"
                  required={settlement === 'PENDING'}
                  placeholder={settlement === 'PENDING' ? 'Required for credit tab' : 'e.g. Suresh'}
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                    settlement === 'PENDING'
                      ? 'border-amber-400 dark:border-amber-600'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  placeholder="e.g. 98450 11223"
                  value={partyPhone}
                  onChange={(e) => setPartyPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Bill / Receipt # <span className="text-[10px] normal-case font-normal">(auto)</span>
                </label>
                <input
                  type="text"
                  placeholder="Auto-generated if blank"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            {/* Refund Original ID if refund selected */}
            {type === 'REFUND' && (
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 space-y-2">
                <label className="text-[11px] font-bold uppercase text-purple-700 dark:text-purple-400 block">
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
                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-darkCard border border-purple-300 dark:border-purple-700 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-darkCard border border-purple-300 dark:border-purple-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={loading || !amountRupees}
              onClick={(e) => handleQuickSubmit(e, false)}
              className="flex-1 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-glow transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Validating Rules...' : 'Confirm & Post to Ledger'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Dynamic Proof Receipt & Status */}
        <div className="lg:col-span-5 space-y-4">
          {/* Notifications */}
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Rule Violation (Blocked)
              </div>
              <div>{errorMsg}</div>
            </div>
          )}

          {softWarning && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Soft Warning Detected
              </div>
              <p>{softWarning}</p>
              <button
                type="button"
                onClick={(e) => handleQuickSubmit(e, true)}
                className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs"
              >
                Confirm Warning & Post Anyway
              </button>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <span className="font-bold">Transaction Confirmed:</span> {successMsg}
              </div>
            </div>
          )}

          {/* Receipt Preview */}
          <div className="p-6 rounded-3xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm space-y-4 font-mono text-xs">
            <div className="text-center pb-3 border-b border-dashed border-slate-200 dark:border-slate-800">
              <div className="font-sans font-bold text-sm text-slate-900 dark:text-white">
                LEKHA COUNTER RECEIPT
              </div>
              <div className="text-[10px] text-slate-400 font-sans mt-0.5">
                Proof of Transaction · Immutable Invariant
              </div>
            </div>

            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Receipt #:</span>
                <span className="text-brand-600 dark:text-brand-400 font-bold">
                  {reference.trim() || lastReceipt || 'Auto on save'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span className="text-slate-900 dark:text-white">{new Date().toLocaleDateString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span>Tender:</span>
                <span className="text-slate-900 dark:text-white">{paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span>Customer:</span>
                <span className="text-slate-900 dark:text-white">{partyName || 'Walk-in'}</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{settlement}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-dashed border-slate-200 dark:border-slate-800">
              <div className="flex justify-between text-slate-500">
                <span>Item:</span>
                <span className="max-w-[150px] truncate text-slate-900 dark:text-white font-sans font-medium">
                  {description || 'Counter Item'}
                </span>
              </div>
              <div className="flex justify-between items-baseline mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-base text-slate-900 dark:text-white">
                <span>TOTAL:</span>
                <span className="text-xl text-brand-600 dark:text-brand-400">
                  ₹{amountRupees || '0.00'}
                </span>
              </div>
            </div>

            <div className="pt-2 text-[10px] text-center text-slate-400 font-sans italic">
              "Every balance backed by a dated, categorized transaction."
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
