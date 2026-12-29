import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAuditLogs } from '../api/adminApi';
import { History, ShieldCheck, Lock, Search, Filter } from 'lucide-react';

export default function AuditTrail() {
  const { token, isAdmin, dataVersion } = useAuth();

  const [events, setEvents] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const loadAuditLogs = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (actionFilter) params.action = actionFilter;
      const res = await fetchAuditLogs(token, params);
      if (res.success) {
        setEvents(res.events || []);
        setTotalCount(res.pagination?.total || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuditLogs();
  }, [token, actionFilter, dataVersion]);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-5 h-5 text-brand-500" />
            Immutable System Audit Trail (FR-15, FR-16)
          </h1>
          <p className="text-xs text-slate-500">
            Cryptographically sealed event ledger. Logs every state mutation, reversal, correction, and login.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder text-xs font-semibold focus:outline-none"
          >
            <option value="">All Audit Actions</option>
            <option value="POSTED">POSTED (Transaction)</option>
            <option value="REVERSED">REVERSED (Reversal)</option>
            <option value="ADJUSTED">ADJUSTED (Correction)</option>
            <option value="TRANSFERRED">TRANSFERRED (Inter-account)</option>
            <option value="RECONCILED">RECONCILED (Cash Audit)</option>
            <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
            <option value="LOGIN_FAILED">LOGIN_FAILED</option>
            <option value="STAFF_CREATED">STAFF_CREATED</option>
          </select>
        </div>
      </div>

      {/* Main Audit Table */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 font-sans">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor (User)</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Audit Note / Reason</th>
                <th className="py-3 px-4 text-right">Inspection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400 font-sans">
                    <div className="animate-spin w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                    Loading immutable audit trail...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400 font-sans italic">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(ev.at).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ev.action === 'POSTED'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : ev.action === 'REVERSED'
                            ? 'bg-amber-500/10 text-amber-500'
                            : ev.action === 'ADJUSTED'
                            ? 'bg-indigo-500/10 text-indigo-500'
                            : ev.action.includes('LOGIN')
                            ? 'bg-purple-500/10 text-purple-500'
                            : 'bg-slate-500/10 text-slate-500'
                        }`}
                      >
                        {ev.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {ev.actorId?.name || 'System / Guest'}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {ev.actorId?.email || 'unauthenticated'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {ev.entityType} ({ev.entityId ? ev.entityId.slice(-6) : '—'})
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {ev.notes || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-sans">
                      <button
                        onClick={() => setSelectedEvent(ev)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition-colors"
                      >
                        Diff Snapshot
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Snapshot Diff Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Audit Event State Snapshot ({selectedEvent.action})
              </h3>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Before State (Old Value)
                </span>
                <pre className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 text-[11px] font-mono overflow-x-auto text-slate-800 dark:text-slate-200 max-h-60">
                  {JSON.stringify(selectedEvent.before, null, 2) || 'null (Newly created)'}
                </pre>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  After State (New Value)
                </span>
                <pre className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 text-[11px] font-mono overflow-x-auto text-slate-800 dark:text-slate-200 max-h-60">
                  {JSON.stringify(selectedEvent.after, null, 2) || 'null'}
                </pre>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-500" />
              <span>Event recorded at {new Date(selectedEvent.at).toISOString()}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
