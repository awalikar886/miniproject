import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchTransactions } from '../api/ledgerApi';
import { formatINRMinor } from '../utils/formatCurrency';
import { X, Search, User, Phone, Calendar, FileText, CheckCircle2, Receipt, Building } from 'lucide-react';

export default function PendingDuesModal({ mode, onClose, onSelectSettle }) {
  const { token, dataVersion } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const isReceivables = mode === 'IN';

  useEffect(() => {
    if (!token || !mode) return;
    setLoading(true);
    fetchTransactions(token, { settlement: 'PENDING', limit: 100 })
      .then((res) => {
        if (res.success) {
          const open = (res.transactions || []).filter(
            (t) =>
              t.direction === mode &&
              t.type !== 'REVERSAL' &&
              !t.isReversed &&
              !t.isFullySettled &&
              (t.remainingDueMinor === undefined || t.remainingDueMinor > 0)
          );
          setRows(open);
        }
      })
      .catch((err) => console.error('Failed to load pending dues:', err))
      .finally(() => setLoading(false));
  }, [token, mode, dataVersion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (t) =>
        (t.partyName || '').toLowerCase().includes(q) ||
        (t.partyPhone || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.reference || '').toLowerCase().includes(q)
    );
  }, [rows, search]);

  const totalDueMinor = filtered.reduce(
    (sum, t) => sum + (t.remainingDueMinor !== undefined ? t.remainingDueMinor : t.amountMinor),
    0
  );

  if (!mode) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div
          className={`px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between ${
            isReceivables ? 'bg-amber-500/10' : 'bg-purple-500/10'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            {isReceivables ? (
              <Receipt className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            ) : (
              <Building className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            )}
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {isReceivables ? 'Customer Credit Dues (Who Owes You)' : 'Supplier Payables (Whom You Owe)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {filtered.length} open {filtered.length === 1 ? 'entry' : 'entries'} · Total remaining:{' '}
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {formatINRMinor(totalDueMinor)}
                </span>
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

        {/* Search Bar */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-darkBorder bg-slate-50 dark:bg-slate-900/40">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={
                isReceivables
                  ? 'Search by customer name, phone, bill #, or description...'
                  : 'Search by supplier name, phone, bill #, or description...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-darkCard border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        {/* Rows */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {loading ? (
            <div className="text-center py-8 text-xs text-slate-400">Loading pending dues...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 space-y-1">
              <CheckCircle2 className="w-8 h-8 text-emerald-500/60 mx-auto" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                All clear — no open {isReceivables ? 'customer dues' : 'supplier payables'}!
              </div>
              <div className="text-xs text-slate-400">
                {search ? 'Try clearing your search filter.' : 'Pending entries will appear here automatically.'}
              </div>
            </div>
          ) : (
            filtered.map((t) => {
              const dueMinor = t.remainingDueMinor !== undefined ? t.remainingDueMinor : t.amountMinor;
              const settledMinor = t.settledMinor || 0;
              return (
                <div
                  key={t._id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {t.partyName ? (
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-900 dark:text-white">
                          <User className="w-3.5 h-3.5 text-brand-500" />
                          {t.partyName}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400">
                          <User className="w-3 h-3" />
                          {isReceivables ? 'Customer not specified' : 'Supplier not specified'}
                        </span>
                      )}
                      {t.partyPhone && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                          <Phone className="w-3 h-3" />
                          {t.partyPhone}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate">
                      {t.description}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(t.occurredOn).toISOString().split('T')[0]}
                      </span>
                      {t.reference && (
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3 h-3" />
                          {t.reference}
                        </span>
                      )}
                      <span>#{t._id.toString().slice(-6).toUpperCase()}</span>
                      {settledMinor > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          Paid {formatINRMinor(settledMinor)} / {formatINRMinor(t.amountMinor)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
                    <div className="text-right">
                      <div className="text-[9px] font-bold uppercase text-slate-400">Remaining Due</div>
                      <div className="text-base font-black font-mono text-amber-600 dark:text-amber-400">
                        {formatINRMinor(dueMinor)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectSettle(t)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-colors"
                    >
                      Settle Now
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
