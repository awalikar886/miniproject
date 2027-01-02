import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchBusinessSummary } from '../api/balanceApi';
import { fetchTransactions } from '../api/ledgerApi';
import StatCard from '../components/StatCard';
import ProofModal from '../components/ProofModal';
import ReversalModal from '../components/ReversalModal';
import AdjustmentModal from '../components/AdjustmentModal';
import TransferModal from '../components/TransferModal';
import SettleModal from '../components/SettleModal';
import PendingDuesModal from '../components/PendingDuesModal';
import { formatINRMinor } from '../utils/formatCurrency';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Scale,
  Sparkles,
  ShieldCheck,
  Building,
  TrendingUp,
  Receipt,
  AlertCircle,
  PlusCircle,
  ArrowLeftRight,
} from 'lucide-react';

export default function Dashboard({ onOpenQuickEntry }) {
  const { token, business, isOwner, dataVersion } = useAuth();

  const [summary, setSummary] = useState(null);
  const [recentTxns, setRecentTxns] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [proofAccount, setProofAccount] = useState(null);
  const [reversalTxn, setReversalTxn] = useState(null);
  const [adjustTxn, setAdjustTxn] = useState(null);
  const [settleTxn, setSettleTxn] = useState(null);
  const [duesMode, setDuesMode] = useState(null); // 'IN' | 'OUT' | null
  const [isTransferOpen, setIsTransferOpen] = useState(false);

  const loadData = async () => {
    if (!token) return;
    if (!summary) setLoading(true);
    try {
      const [sumRes, txnRes] = await Promise.all([
        fetchBusinessSummary(token),
        fetchTransactions(token, { limit: 8 }),
      ]);
      if (sumRes.success) setSummary(sumRes);
      if (txnRes.success) setRecentTxns(txnRes.transactions || []);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, dataVersion]);

  return (
    <div className="space-y-6">
      {/* Top Banner / Hero */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-brand-900 via-indigo-900 to-slate-900 text-white shadow-xl relative overflow-hidden border border-brand-500/20">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-brand-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 space-y-1">
          <div className="flex items-center space-x-2">
            <span className="text-xs uppercase font-mono px-2 py-0.5 rounded-full bg-white/10 text-brand-300 font-semibold border border-white/10">
              MERN Ledger Engine
            </span>
            <span className="text-xs text-brand-200">· Academic Edition</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
            {business?.name || 'Local Store Ledger'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Derived mathematical balances computed on-the-fly. No floating-point drift, no silent edits, 100% auditable history.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsTransferOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-sm border border-white/15 transition-all flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transfer Funds</span>
          </button>
          <button
            onClick={onOpenQuickEntry}
            className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-400 text-white text-xs font-bold shadow-glow transition-all active:scale-95 flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Money Event</span>
          </button>
        </div>
      </div>

      {/* Main KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Cash & Bank"
          value={formatINRMinor(summary?.totals?.totalCashAndBankMinor || 0)}
          subtext="Combined liquid assets across all accounts"
          icon={Wallet}
          color={(summary?.totals?.totalCashAndBankMinor || 0) >= 0 ? 'emerald' : 'rose'}
          onProve={
            summary?.accounts?.[0]
              ? () => setProofAccount(summary.accounts[0])
              : undefined
          }
          proveLabel="Prove Liquidity"
        />

        <StatCard
          title="Period Inflow (Sales)"
          value={formatINRMinor(summary?.totals?.periodIncomeMinor || 0)}
          subtext="Gross collections (Last 30 Days)"
          icon={ArrowDownLeft}
          color="indigo"
        />

        <StatCard
          title="Period Outflow (Expenses)"
          value={formatINRMinor(
            (summary?.totals?.periodExpenseMinor || 0) + (summary?.totals?.periodRefundMinor || 0)
          )}
          subtext={
            (summary?.totals?.periodRefundMinor || 0) > 0
              ? `Expenses ${formatINRMinor(summary?.totals?.periodExpenseMinor || 0)} + Refunds ${formatINRMinor(summary?.totals?.periodRefundMinor || 0)}`
              : 'Purchases, utilities, wages & refunds'
          }
          icon={ArrowUpRight}
          color="rose"
        />

        <StatCard
          title="Net Cash Flow"
          value={formatINRMinor(summary?.totals?.netPeriodCashFlowMinor || 0)}
          subtext="Net liquidity growth for this period"
          icon={TrendingUp}
          color={
            (summary?.totals?.netPeriodCashFlowMinor || 0) >= 0 ? 'emerald' : 'rose'
          }
        />
      </div>

      {/* Accounts & Wallets Derived Breakdown */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Accounts & Wallets (Where Money Sits)
            </h2>
            <p className="text-xs text-slate-500">
              Click "Prove Balance" to view the mathematical verification of each account.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {summary?.accounts?.map((acc) => (
            <div
              key={acc.accountId}
              className="p-5 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm hover:border-brand-500/40 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {acc.name}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {acc.kind}
                  </span>
                </div>

                <div
                  className={`text-2xl font-black font-mono mt-1 ${
                    acc.balanceMinor < 0
                      ? 'text-rose-500'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {formatINRMinor(acc.balanceMinor)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
                  <span>
                    {acc.entryCount} posted {acc.entryCount === 1 ? 'transaction' : 'transactions'}
                  </span>
                  <span>{acc.balanceMinor} paise</span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  onClick={() => setProofAccount(acc)}
                  className="flex items-center space-x-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Prove Balance</span>
                </button>
                <span className="text-[10px] font-mono text-slate-400">R-Checked</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Credit & Unsettled Dues Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setDuesMode('IN')}
          className="text-left p-4 rounded-2xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 hover:border-amber-500/40 flex items-center justify-between transition-all cursor-pointer"
        >
          <div>
            <span className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400 block">
              Customer Credit Dues (Receivables)
            </span>
            <div className="text-xl font-black font-mono text-amber-800 dark:text-amber-300 mt-0.5">
              {formatINRMinor(summary?.totals?.customerDuesMinor || 0)}
            </div>
            <p className="text-[10px] text-amber-600/80 dark:text-amber-400/80 font-semibold">
              Click to view who owes you &amp; settle →
            </p>
          </div>
          <Receipt className="w-8 h-8 text-amber-500/40" />
        </button>

        <button
          type="button"
          onClick={() => setDuesMode('OUT')}
          className="text-left p-4 rounded-2xl bg-purple-500/10 hover:bg-purple-500/15 border border-purple-500/20 hover:border-purple-500/40 flex items-center justify-between transition-all cursor-pointer"
        >
          <div>
            <span className="text-[11px] font-bold uppercase text-purple-700 dark:text-purple-400 block">
              Supplier Payables (Outstanding Dues)
            </span>
            <div className="text-xl font-black font-mono text-purple-800 dark:text-purple-300 mt-0.5">
              {formatINRMinor(summary?.totals?.supplierPayablesMinor || 0)}
            </div>
            <p className="text-[10px] text-purple-600/80 dark:text-purple-400/80 font-semibold">
              Click to view whom you owe &amp; settle →
            </p>
          </div>
          <Building className="w-8 h-8 text-purple-500/40" />
        </button>
      </div>

      {/* Recent Ledger Entries */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Recent Ledger Events
            </h3>
            <p className="text-xs text-slate-500">Immutable chronological record</p>
          </div>
          <span className="text-xs font-mono text-brand-600 dark:text-brand-400 font-semibold">
            Append-Only
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">Settlement</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {recentTxns.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400 italic font-sans">
                    No transactions posted yet. Click "Record Money Event" to begin.
                  </td>
                </tr>
              ) : (
                recentTxns.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(t.occurredOn).toISOString().split('T')[0]}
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
                            : 'bg-indigo-500/10 text-indigo-500'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans font-medium text-slate-700 dark:text-slate-300">
                      {t.accountId?.name || 'Account'}
                    </td>
                    <td className="py-3 px-4 font-sans max-w-xs truncate">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {t.description}
                      </span>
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
                            title="Settle Pending Amount"
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition-colors mr-1"
                          >
                            Settle
                          </button>
                        )}
                      {isOwner && t.type !== 'REVERSAL' && (
                        <>
                          <button
                            onClick={() => setReversalTxn(t)}
                            title="Reverse Transaction"
                            className="p-1 rounded text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setAdjustTxn(t)}
                            title="Adjust / Correct"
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
      </div>

      {/* Proof Modal */}
      {proofAccount && (
        <ProofModal
          accountId={proofAccount.accountId}
          accountName={proofAccount.name}
          onClose={() => setProofAccount(null)}
        />
      )}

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

      {/* Transfer Modal */}
      <TransferModal
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
      />

      {/* Settle Pending Modal */}
      {settleTxn && (
        <SettleModal
          transaction={settleTxn}
          onClose={() => setSettleTxn(null)}
        />
      )}

      {/* Pending Dues / Who Owes Modal */}
      {duesMode && (
        <PendingDuesModal
          mode={duesMode}
          onClose={() => setDuesMode(null)}
          onSelectSettle={(t) => {
            setDuesMode(null);
            setSettleTxn(t);
          }}
        />
      )}
    </div>
  );
}
