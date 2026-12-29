import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchStaffList,
  createStaffMember,
  updateStaffStatus,
  updateStaffSalary,
  payStaffSalary,
  fetchStaffSalaryHistory,
} from '../api/authApi';
import {
  Users,
  UserPlus,
  Wallet,
  History,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  X,
  Calendar,
} from 'lucide-react';

function formatINR(minor) {
  const val = (minor || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getTodayDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export default function StaffManagement() {
  const { token, isOwner, accounts, refreshAccounts, dataVersion, notifyDataChanged } = useAuth();

  const [staff, setStaff] = useState([]);
  const [summary, setSummary] = useState({
    monthKey: getCurrentMonthKey(),
    monthLabel: '',
    activeStaff: 0,
    totalMonthlyPayrollMinor: 0,
    totalPaidThisMonthMinor: 0,
    totalRemainingMinor: 0,
  });
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  // Add staff modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [designation, setDesignation] = useState('Cashier');
  const [monthlySalaryRupees, setMonthlySalaryRupees] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Edit salary modal
  const [editStaff, setEditStaff] = useState(null);
  const [editDesignation, setEditDesignation] = useState('');
  const [editSalaryRupees, setEditSalaryRupees] = useState('');
  const [editError, setEditError] = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Pay salary modal
  const [payStaff, setPayStaff] = useState(null);
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payMonth, setPayMonth] = useState(getCurrentMonthKey());
  const [payDate, setPayDate] = useState(getTodayDateString());
  const [payMethod, setPayMethod] = useState('CASH');
  const [payReference, setPayReference] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState(null);
  const [payWarnings, setPayWarnings] = useState([]);
  const [paySubmitting, setPaySubmitting] = useState(false);

  // History modal
  const [historyStaff, setHistoryStaff] = useState(null);
  const [historyData, setHistoryData] = useState({ totalPaidMinor: 0, payments: [] });
  const [historyLoading, setHistoryLoading] = useState(false);

  const activeAccounts = (accounts || []).filter((a) => a.status === 'ACTIVE');

  const loadStaff = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetchStaffList(token, selectedMonth);
      if (res.success) {
        setStaff(res.staff || []);
        if (res.summary) setSummary(res.summary);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token, selectedMonth]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff, dataVersion]);

  useEffect(() => {
    if (payStaff && !payAccountId && activeAccounts.length > 0) {
      const defaultAcc = activeAccounts.find((a) => a.isDefault) || activeAccounts[0];
      setPayAccountId(defaultAcc._id);
    }
  }, [payStaff, payAccountId, activeAccounts]);

  const showBanner = (type, message) => {
    setBanner({ type, message });
    setTimeout(() => setBanner(null), 5000);
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await createStaffMember(token, {
        name,
        email,
        password,
        designation,
        monthlySalaryRupees: monthlySalaryRupees === '' ? 0 : monthlySalaryRupees,
      });
      if (res.success) {
        setIsAddModalOpen(false);
        setName('');
        setEmail('');
        setPassword('');
        setDesignation('Cashier');
        setMonthlySalaryRupees('');
        showBanner('success', `Added ${res.staff.name} to your store team.`);
        loadStaff();
      } else {
        setFormError(res.error || 'Failed to create staff account.');
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (s) => {
    setEditStaff(s);
    setEditDesignation(s.designation || 'Cashier');
    setEditSalaryRupees(s.monthlySalaryMinor > 0 ? (s.monthlySalaryMinor / 100).toString() : '0');
    setEditError(null);
  };

  const handleUpdateSalary = async (e) => {
    e.preventDefault();
    if (!editStaff) return;
    setEditSubmitting(true);
    setEditError(null);
    try {
      const res = await updateStaffSalary(token, editStaff._id, {
        designation: editDesignation,
        monthlySalaryRupees: editSalaryRupees === '' ? 0 : editSalaryRupees,
      });
      if (res.success) {
        setEditStaff(null);
        showBanner('success', `Updated salary details for ${editStaff.name}.`);
        loadStaff();
      } else {
        setEditError(res.error || 'Failed to update salary.');
      }
    } catch (err) {
      setEditError(err.message);
    } finally {
      setEditSubmitting(false);
    }
  };

  const openPayModal = (s) => {
    setPayStaff(s);
    const defaultAmountMinor = s.remainingThisMonthMinor > 0 ? s.remainingThisMonthMinor : s.monthlySalaryMinor;
    setPayAmountRupees(defaultAmountMinor > 0 ? (defaultAmountMinor / 100).toString() : '');
    const defaultAcc = activeAccounts.find((a) => a.isDefault) || activeAccounts[0];
    setPayAccountId(defaultAcc ? defaultAcc._id : '');
    setPayMonth(selectedMonth);
    setPayDate(getTodayDateString());
    setPayMethod(defaultAcc?.kind === 'BANK' ? 'BANK_TRANSFER' : defaultAcc?.kind === 'WALLET' ? 'UPI' : 'CASH');
    setPayReference('');
    setPayNotes('');
    setPayError(null);
    setPayWarnings([]);
  };

  const submitSalaryPayment = async (confirmedSoftRules = []) => {
    if (!payStaff) return;
    setPaySubmitting(true);
    setPayError(null);
    try {
      const res = await payStaffSalary(token, payStaff._id, {
        accountId: payAccountId,
        amountRupees: payAmountRupees,
        salaryMonth: payMonth,
        occurredOn: payDate,
        paymentMethod: payMethod,
        reference: payReference,
        notes: payNotes,
        confirmedSoftRules,
      });

      if (res.success) {
        setPayStaff(null);
        setPayWarnings([]);
        showBanner('success', res.message || `Salary posted to the ledger for ${payStaff.name}.`);
        await refreshAccounts();
        notifyDataChanged();
      } else if (res.code === 'SOFT_WARNING') {
        setPayWarnings(res.softWarnings || []);
      } else {
        setPayError(res.error || 'Failed to record salary payment.');
      }
    } catch (err) {
      setPayError(err.message);
    } finally {
      setPaySubmitting(false);
    }
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    setPayWarnings([]);
    await submitSalaryPayment([]);
  };

  const handleConfirmWarningsAndPay = async () => {
    const ruleCodes = payWarnings.map((w) => w.rule);
    await submitSalaryPayment(ruleCodes);
  };

  const openHistoryModal = async (s) => {
    setHistoryStaff(s);
    setHistoryLoading(true);
    setHistoryData({ totalPaidMinor: 0, payments: [] });
    try {
      const res = await fetchStaffSalaryHistory(token, s._id);
      if (res.success) {
        setHistoryData({
          totalPaidMinor: res.totalPaidMinor || 0,
          payments: res.payments || [],
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleToggleStatus = async (staffId, currentStatus) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      const res = await updateStaffStatus(token, staffId, nextStatus);
      if (res.success) {
        showBanner('success', `Staff status updated to ${nextStatus}.`);
        loadStaff();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOwner) {
    return (
      <div className="p-8 text-center text-slate-500">
        Only Business Owners can manage staff accounts and salaries (R-12).
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-500" />
            Staff &amp; Salary Management
          </h1>
          <p className="text-xs text-slate-500">
            Manage store staff, set monthly salaries, and post verified payroll expenses directly to your ledger
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>

          <button
            onClick={() => {
              setFormError(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow-glow transition-all active:scale-95"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span className="font-semibold">{banner.message}</span>
        </div>
      )}

      {/* Payroll Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-400">Active Staff</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {summary.activeStaff}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Payroll month: {summary.monthLabel || selectedMonth}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-400">Monthly Payroll</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {formatINR(summary.totalMonthlyPayrollMinor)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Combined active staff salaries</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-emerald-500/20 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Paid This Month</div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
            {formatINR(summary.totalPaidThisMonthMinor)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Derived from posted ledger expenses</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-darkCard border border-amber-500/20 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-amber-600 dark:text-amber-400">Remaining Due</div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 font-mono">
            {formatINR(summary.totalRemainingMinor)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Pending for {summary.monthLabel || selectedMonth}</div>
        </div>
      </div>

      {/* Staff & Salary Table */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4 text-right">Monthly Salary</th>
                <th className="py-3 px-4 text-right">Paid ({selectedMonth})</th>
                <th className="py-3 px-4 text-right">Remaining</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    Loading staff payroll...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400 italic">
                    No staff accounts created yet. Click &quot;Add Staff&quot; to add a cashier and set their monthly salary.
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{s.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{s.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400">
                        {s.designation || 'Cashier'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatINR(s.monthlySalaryMinor)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatINR(s.paidThisMonthMinor)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold">
                      {s.monthlySalaryMinor > 0 && s.remainingThisMonthMinor === 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                          Paid
                        </span>
                      ) : (
                        <span className={s.remainingThisMonthMinor > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}>
                          {formatINR(s.remainingThisMonthMinor)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          s.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/10 text-rose-500'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          onClick={() => openPayModal(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-bold transition-colors"
                          title="Pay Salary"
                        >
                          <Wallet className="w-3 h-3" />
                          <span>Pay</span>
                        </button>

                        <button
                          onClick={() => openEditModal(s)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
                          title="Edit Designation & Salary"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>

                        <button
                          onClick={() => openHistoryModal(s)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
                          title="Salary Payment History"
                        >
                          <History className="w-3 h-3" />
                        </button>

                        <button
                          onClick={() => handleToggleStatus(s._id, s.status)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                            s.status === 'ACTIVE'
                              ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                          }`}
                        >
                          {s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Add Store Staff Member
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateStaff} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kulkarni"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="e.g. Cashier"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Monthly Salary (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 12000"
                    value={monthlySalaryRupees}
                    onChange={(e) => setMonthlySalaryRupees(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="staff@yourstore.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Initial Password <span className="text-rose-500">* (min 8 chars)</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold"
                >
                  {submitting ? 'Creating...' : 'Register Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Salary Modal */}
      {editStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-sm shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Edit Salary · {editStaff.name}
              </h3>
              <button onClick={() => setEditStaff(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                {editError}
              </div>
            )}

            <form onSubmit={handleUpdateSalary} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={editDesignation}
                  onChange={(e) => setEditDesignation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Monthly Salary (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={editSalaryRupees}
                  onChange={(e) => setEditSalaryRupees(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setEditStaff(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold"
                >
                  {editSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Salary Modal */}
      {payStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <IndianRupee className="w-4 h-4 text-brand-500" />
                  Pay Salary · {payStaff.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Monthly Salary: <span className="font-mono font-semibold">{formatINR(payStaff.monthlySalaryMinor)}</span> · Posts as an immutable EXPENSE entry
                </p>
              </div>
              <button onClick={() => setPayStaff(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {payError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                {payError}
              </div>
            )}

            {payWarnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs">
                <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Confirm Before Posting
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-200">
                  {payWarnings.map((w) => (
                    <li key={w.rule}>
                      <span className="font-mono font-bold">{w.rule}:</span> {w.message}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={paySubmitting}
                  onClick={handleConfirmWarningsAndPay}
                  className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs"
                >
                  {paySubmitting ? 'Posting...' : 'Confirm & Pay Salary'}
                </button>
              </div>
            )}

            <form onSubmit={handlePaySubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="e.g. 12000"
                    value={payAmountRupees}
                    onChange={(e) => setPayAmountRupees(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Salary Month <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="month"
                    required
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Pay From Account <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={payAccountId}
                  onChange={(e) => setPayAccountId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {activeAccounts.length === 0 ? (
                    <option value="">No active accounts found</option>
                  ) : (
                    activeAccounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>
                        {acc.name} ({acc.kind})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Payment Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Payment Method
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Reference (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    placeholder={`SAL-${payMonth}`}
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="e.g. Advance / Bonus"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setPayStaff(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting || activeAccounts.length === 0}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {paySubmitting ? 'Posting...' : 'Post Salary Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Salary History Modal */}
      {historyStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-2xl w-full max-w-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <History className="w-4 h-4 text-brand-500" />
                  Salary History · {historyStaff.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Total Paid (excluding reversals):{' '}
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {formatINR(historyData.totalPaidMinor)}
                  </span>
                </p>
              </div>
              <button onClick={() => setHistoryStaff(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">Account</th>
                    <th className="py-2.5 px-3">Ref</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {historyLoading ? (
                    <tr>
                      <td colSpan="6" className="py-10 text-center text-slate-400">
                        Loading payment history...
                      </td>
                    </tr>
                  ) : historyData.payments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-10 text-center text-slate-400 italic">
                        No salary payments recorded yet for {historyStaff.name}.
                      </td>
                    </tr>
                  ) : (
                    historyData.payments.map((p) => (
                      <tr key={p._id} className={p.isReversed ? 'opacity-60' : ''}>
                        <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                          {new Date(p.occurredOn).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">
                          {p.description}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                          {p.accountName}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {p.reference || '—'}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap ${p.isReversed ? 'line-through text-slate-400' : 'text-rose-500'}`}>
                          {formatINR(p.amountMinor)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {p.isReversed ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-500">
                              REVERSED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              POSTED
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="text-[10px] text-slate-400">
              To correct a salary entry, reverse it from the Ledger Book — reversed entries are automatically excluded from paid totals.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
