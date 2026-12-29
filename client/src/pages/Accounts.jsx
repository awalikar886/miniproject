import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAccounts, createAccount } from '../api/ledgerApi';
import { fetchAccountBalance } from '../api/balanceApi';
import TransferModal from '../components/TransferModal';
import ProofModal from '../components/ProofModal';
import { formatINRMinor } from '../utils/formatCurrency';
import {
  Wallet,
  PlusCircle,
  ArrowLeftRight,
  ShieldCheck,
  Building2,
  Landmark,
  QrCode,
  Lock,
} from 'lucide-react';

export default function Accounts() {
  const { token, isOwner, dataVersion, refreshAccounts, notifyDataChanged } = useAuth();

  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  // New account form
  const [isNewAccountOpen, setIsNewAccountOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('CASH');
  const [openingBalanceRupees, setOpeningBalanceRupees] = useState('0.00');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  // Modals
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [proofAccount, setProofAccount] = useState(null);

  const loadAccountsWithBalances = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const accRes = await fetchAccounts(token);
      if (accRes.success) {
        const enriched = await Promise.all(
          accRes.accounts.map(async (acc) => {
            const balRes = await fetchAccountBalance(token, acc._id);
            return {
              ...acc,
              balanceRupees: balRes.success ? balRes.balanceRupees : '0.00',
              balanceMinor: balRes.success ? balRes.balanceMinor : 0,
              entryCount: balRes.success ? balRes.entryCount : 0,
            };
          })
        );
        setAccounts(enriched);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccountsWithBalances();
  }, [token, dataVersion]);

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);
    try {
      const res = await createAccount(token, {
        name,
        kind,
        openingBalanceRupees,
      });
      if (res.success) {
        setIsNewAccountOpen(false);
        setName('');
        setOpeningBalanceRupees('0.00');
        await refreshAccounts();
        notifyDataChanged();
      } else {
        setFormError(res.error || 'Failed to create account.');
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Wallet className="w-5 h-5 text-brand-500" />
            Accounts & Wallets Hub
          </h1>
          <p className="text-xs text-slate-500">
            Physical cash drawers, bank accounts, and merchant UPI wallets
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsTransferOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-slate-200 dark:border-slate-700"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transfer Funds</span>
          </button>
          {isOwner && (
            <button
              onClick={() => setIsNewAccountOpen(true)}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow-glow transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Account</span>
            </button>
          )}
        </div>
      </div>

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-3 py-16 text-center text-slate-400">
            <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full mx-auto mb-2"></div>
            Deriving real-time balances from ledger transactions...
          </div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc._id}
              className="p-6 rounded-3xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm flex flex-col justify-between hover:border-brand-500/50 transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
                    {acc.kind === 'CASH' && <Wallet className="w-5 h-5" />}
                    {acc.kind === 'BANK' && <Landmark className="w-5 h-5" />}
                    {acc.kind === 'WALLET' && <QrCode className="w-5 h-5" />}
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase font-semibold">
                    {acc.kind}
                  </span>
                </div>

                <h3 className="font-bold text-sm text-slate-900 dark:text-white">{acc.name}</h3>
                <div
                  className={`text-3xl font-black font-mono tracking-tight mt-2 ${
                    acc.balanceMinor < 0
                      ? 'text-rose-500'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {formatINRMinor(acc.balanceMinor)}
                </div>
                <div className="text-xs text-slate-400 mt-1 font-mono">
                  {acc.entryCount} {acc.entryCount === 1 ? 'transaction' : 'transactions'} · {acc.balanceMinor} paise
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  onClick={() => setProofAccount({ accountId: acc._id, name: acc.name })}
                  className="flex items-center space-x-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Inspect Proof</span>
                </button>
                <span className="text-[10px] text-slate-400 font-mono">Derived (I5)</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* New Account Modal */}
      {isNewAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Create New Account</h3>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Account Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Petty Cash Drawer #2 or SBI Current"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Account Kind
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold focus:outline-none"
                >
                  <option value="CASH">Physical Cash</option>
                  <option value="BANK">Bank Account</option>
                  <option value="WALLET">Digital Wallet / UPI QR</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Opening Balance (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={openingBalanceRupees}
                  onChange={(e) => setOpeningBalanceRupees(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Note: An atomic OPENING transaction will be posted to establish provenance.
                </p>
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsNewAccountOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold"
                >
                  {formLoading ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modals */}
      {proofAccount && (
        <ProofModal
          accountId={proofAccount.accountId}
          accountName={proofAccount.name}
          onClose={() => setProofAccount(null)}
        />
      )}

      <TransferModal
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
      />
    </div>
  );
}
