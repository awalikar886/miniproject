import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAllBusinesses, updateBusinessStatus } from '../api/adminApi';
import { ShieldAlert, Building2, Users, Wallet, Lock, CheckCircle2, AlertOctagon } from 'lucide-react';

export default function AdminPortal() {
  const { token, isAdmin } = useAuth();

  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadBusinesses = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetchAllBusinesses(token);
      if (res.success) {
        setBusinesses(res.businesses || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBusinesses();
  }, [token]);

  const handleToggleStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      const res = await updateBusinessStatus(token, id, nextStatus);
      if (res.success) {
        loadBusinesses();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-slate-500">
        Access restricted. Administrator privileges required (R-12).
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-indigo-500" />
            Platform Multi-Tenant Oversight (FR-19)
          </h1>
          <p className="text-xs text-slate-500">
            Administrator can monitor business entities and audit logs, but cannot edit transactions.
          </p>
        </div>

        <div className="flex items-center space-x-2 text-xs font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
          <Lock className="w-3.5 h-3.5" />
          <span>Ledger Isolation Guard: Active</span>
        </div>
      </div>

      {/* Business Tenants Table */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-darkBorder flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Registered Store Tenants ({businesses.length})
          </h3>
          <span className="text-xs font-mono text-slate-400">Multi-tenant MongoDB Sharded Keys</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Business Entity</th>
                <th className="py-3 px-4">Owner Contact</th>
                <th className="py-3 px-4 text-center">Staff Count</th>
                <th className="py-3 px-4 text-center">Wallets / Accounts</th>
                <th className="py-3 px-4">Platform Status</th>
                <th className="py-3 px-4 text-right">Moderation Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400 font-sans">
                    Loading tenants...
                  </td>
                </tr>
              ) : businesses.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400 font-sans italic">
                    No businesses registered yet.
                  </td>
                </tr>
              ) : (
                businesses.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-sans">
                      <div className="font-bold text-slate-900 dark:text-white">{b.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{b.category}</div>
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {b.ownerId?.name || 'Owner'}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{b.ownerId?.email}</div>
                    </td>
                    <td className="py-3 px-4 text-center text-slate-700 dark:text-slate-300 font-bold">
                      {b.staffCount}
                    </td>
                    <td className="py-3 px-4 text-center text-slate-700 dark:text-slate-300 font-bold">
                      {b.accountCount}
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          b.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/10 text-rose-500'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-sans">
                      <button
                        onClick={() => handleToggleStatus(b._id, b.status)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          b.status === 'ACTIVE'
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                        }`}
                      >
                        {b.status === 'ACTIVE' ? 'Suspend Tenant' : 'Activate Tenant'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
