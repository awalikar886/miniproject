import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchTransactions } from '../api/ledgerApi';
import ReversalModal from '../components/ReversalModal';
import AdjustmentModal from '../components/AdjustmentModal';
import SettleModal from '../components/SettleModal';
import { formatINRMinor } from '../utils/formatCurrency';
import {
  ReceiptText,
  Search,
  Filter,
  RotateCcw,
  Scale,
  Calendar,
  Lock,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-react';

export default function Ledger() {
  const { token, accounts, isOwner, dataVersion } = useAuth();

  const [transactions, setTransactions] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filter states
  const [type, setType] = useState('');
  const [accountId, setAccountId] = useState('');
  const [settlement, setSettlement] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Modals
  const [reversalTxn, setReversalTxn] = useState(null);
  const [adjustTxn, setAdjustTxn] = useState(null);
  const [settleTxn, setSettleTxn] = useState(null);

  const loadTransactions = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (type) params.type = type;
      if (accountId) params.accountId = accountId;
      if (settlement) params.settlement = settlement;
      if (search) params.search = search;
      if (from) params.from = from;
      if (to) params.to = to;

      const res = await fetchTransactions(token, params);
      if (res.success) {
        setTransactions(res.transactions || []);
        setTotalCount(res.pagination?.totalCount || 0);
        setTotalPages(res.pagination?.totalPages || 1);
      }
    } catch (err) {
      console.error('Error fetching transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [token, page, type, accountId, settlement, from, to, dataVersion]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadTransactions();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-brand-500" />
            General Ledger Book
          </h1>
          <p className="text-xs text-slate-500">
            Immutable transaction records. Total entries: {totalCount}
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
          <Lock className="w-3.5 h-3.5 text-emerald-500" />
          <span>PUT & DELETE Blocked by Protocol (R-10)</span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2.5">
          {/* Search box */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search description, reference, customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Type Filter */}
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="SALE">SALE (Income)</option>
            <option value="EXPENSE">EXPENSE (Outflow)</option>
            <option value="REFUND">REFUND (Reversal)</option>
            <option value="PAYMENT_IN">PAYMENT_IN (Due Received)</option>
            <option value="PAYMENT_OUT">PAYMENT_OUT (Supplier Paid)</option>
            <option value="TRANSFER">TRANSFER (Inter-Account)</option>
            <option value="ADJUSTMENT">ADJUSTMENT (Correction)</option>
            <option value="OPENING">OPENING (Initial Float)</option>
          </select>

          {/* Account Filter */}
          <select
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc._id} value={acc._id}>
                {acc.name}
              </option>
            ))}
          </select>

          {/* Settlement Filter */}
          <select
            value={settlement}
            onChange={(e) => {
              setSettlement(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="">All Settlements</option>
            <option value="SETTLED">SETTLED (Paid)</option>
            <option value="PENDING">PENDING (Credit Tab)</option>
          </select>

          {/* Date from / to */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono focus:outline-none"
            />
            <span>to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-500 shadow-sm transition-all"
          >
            Apply
          </button>
        </form>
      </div>

      {/* Transactions Table */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Txn ID / Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description & Ref</th>
                <th className="py-3 px-4 text-right">Amount (₹)</th>
                <th className="py-3 px-4 text-center">Settlement</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400 font-sans">
                    <div className="animate-spin w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                    Loading ledger entries...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400 font-sans italic">
                    No transactions found matching the selected filter criteria.
                  </td>
                </tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {new Date(t.occurredOn).toISOString().split('T')[0]}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{t._id.slice(-8)}</div>
                    </td>

                    <td className="py-3 px-4 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          t.type === 'SALE'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : t.type === 'EXPENSE'
                            ? 'bg-rose-500/10 text-rose-500'
                            : t.type === 'REFUND'
                            ? 'bg-amber-500/10 text-amber-500'
                            : t.type === 'TRANSFER'
                            ? 'bg-purple-500/10 text-purple-500'
                            : t.type === 'ADJUSTMENT'
                            ? 'bg-indigo-500/10 text-indigo-500'
                            : 'bg-slate-500/10 text-slate-500'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-sans font-medium text-slate-700 dark:text-slate-300">
                      {t.accountId?.name || 'Account'}
                    </td>

                    <td className="py-3 px-4 font-sans text-slate-500">
                      {t.categoryId?.name || '—'}
                    </td>

                    <td className="py-3 px-4 font-sans max-w-xs truncate">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {t.description}
                      </div>
                      <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                        {t.partyName ? (
                          <span className="font-bold text-slate-600 dark:text-slate-300">
                            {t.direction === 'IN' ? 'Customer' : 'Supplier'}: {t.partyName}
                          </span>
                        ) : t.settlement === 'PENDING' ? (
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {t.direction === 'IN' ? 'Customer not specified' : 'Supplier not specified'}
                          </span>
                        ) : null}
                        {t.partyPhone && <span className="font-mono">📞 {t.partyPhone}</span>}
                        {t.reference && <span className="font-mono">[{t.reference}]</span>}
                        {t.reversesEntryId && (
                          <span className="text-amber-500 font-bold">
                            Reverses: {t.reversesEntryId._id?.slice(-6) || 'Sale'}
                          </span>
                        )}
                        {t.adjustedEntryId && (
                          <span className="text-indigo-500 font-bold">
                            Adjusts: {t.adjustedEntryId._id?.slice(-6) || 'Txn'}
                          </span>
                        )}
                      </div>
                    </td>

                    <td
                      className={`py-3 px-4 text-right font-bold text-sm whitespace-nowrap ${
                        t.direction === 'IN'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500'
                      }`}
                    >
                      {t.direction === 'IN' ? '+' : '-'}{formatINRMinor(t.amountMinor)}
                    </td>

                    <td className="py-3 px-4 text-center font-sans">
                      {t.settlement === 'PENDING' && t.isReversed ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500">
                          REVERSED
                        </span>
                      ) : t.settlement === 'PENDING' && t.isFullySettled ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                          SETTLED
                        </span>
                      ) : t.settlement === 'PENDING' && (t.settledMinor || 0) > 0 ? (
                        <div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            PARTIAL
                          </span>
                          <div className="text-[9px] font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                            Due {formatINRMinor(t.remainingDueMinor)}
                          </div>
                        </div>
                      ) : (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            t.settlement === 'SETTLED'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-amber-500/10 text-amber-500'
                          }`}
                        >
                          {t.settlement}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right space-x-1 font-sans whitespace-nowrap">
                      {t.settlement === 'PENDING' &&
                        !t.isReversed &&
                        !t.isFullySettled &&
                        (t.remainingDueMinor === undefined || t.remainingDueMinor > 0) && (
                          <button
                            onClick={() => setSettleTxn(t)}
                            title="Settle Pending Amount (Linked PAYMENT_IN / PAYMENT_OUT)"
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition-colors mr-1"
                          >
                            Settle
                          </button>
                        )}
                      {isOwner && t.type !== 'REVERSAL' && !t.reversesEntryId && (
                        <>
                          <button
                            onClick={() => setReversalTxn(t)}
                            title="Reverse Transaction (Atomic opposite entry)"
                            className="p-1 rounded text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setAdjustTxn(t)}
                            title="Adjust / Typo Correction"
                            className="p-1 rounded text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Scale className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-darkBorder bg-slate-50 dark:bg-slate-900/40 flex items-center justify-between text-xs text-slate-500">
          <div>
            Page <span className="font-bold text-slate-900 dark:text-white">{page}</span> of{' '}
            <span className="font-bold text-slate-900 dark:text-white">{totalPages}</span> (
            {totalCount} total records)
          </div>
          <div className="flex items-center space-x-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Reversal Modal */}
      {reversalTxn && (
        <ReversalModal
          transaction={reversalTxn}
          onClose={() => setReversalTxn(null)}
        />
      )}

      {/* Adjustment Modal */}
      {adjustTxn && (
        <AdjustmentModal
          transaction={adjustTxn}
          onClose={() => setAdjustTxn(null)}
        />
      )}

      {/* Settle Pending Modal */}
      {settleTxn && (
        <SettleModal
          transaction={settleTxn}
          onClose={() => setSettleTxn(null)}
        />
      )}
    </div>
  );
}
