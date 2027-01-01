import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CheckCircle2 } from 'lucide-react';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import QuickEntryModal from './components/QuickEntryModal';

import Dashboard from './pages/Dashboard';
import CounterEntry from './pages/CounterEntry';
import Ledger from './pages/Ledger';
import Accounts from './pages/Accounts';
import Statement from './pages/Statement';
import Reconciliation from './pages/Reconciliation';
import Reports from './pages/Reports';
import AuditTrail from './pages/AuditTrail';
import StaffManagement from './pages/StaffManagement';
import AdminPortal from './pages/AdminPortal';
import Login from './pages/Login';
import Register from './pages/Register';

function ProtectedLayout() {
  const { isAuthenticated, isAdmin, loading, notifyDataChanged } = useAuth();
  const [isQuickEntryOpen, setIsQuickEntryOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3200);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-darkBg text-slate-500">
        <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full mb-2"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-darkBg text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar onOpenQuickEntry={() => setIsQuickEntryOpen(true)} />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar />

        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <Routes>
            <Route
              path="/"
              element={
                isAdmin ? (
                  <Navigate to="/admin" replace />
                ) : (
                  <Dashboard onOpenQuickEntry={() => setIsQuickEntryOpen(true)} />
                )
              }
            />
            <Route path="/counter" element={isAdmin ? <Navigate to="/admin" replace /> : <CounterEntry />} />
            <Route path="/ledger" element={isAdmin ? <Navigate to="/admin" replace /> : <Ledger />} />
            <Route path="/accounts" element={isAdmin ? <Navigate to="/admin" replace /> : <Accounts />} />
            <Route path="/statement" element={isAdmin ? <Navigate to="/admin" replace /> : <Statement />} />
            <Route path="/reconciliation" element={isAdmin ? <Navigate to="/admin" replace /> : <Reconciliation />} />
            <Route path="/reports" element={isAdmin ? <Navigate to="/admin" replace /> : <Reports />} />
            <Route path="/audit" element={<AuditTrail />} />
            <Route path="/staff" element={isAdmin ? <Navigate to="/admin" replace /> : <StaffManagement />} />
            <Route path="/admin" element={<AdminPortal />} />
            <Route path="*" element={<Navigate to={isAdmin ? '/admin' : '/'} replace />} />
          </Routes>
        </main>
      </div>

      <QuickEntryModal
        isOpen={isQuickEntryOpen}
        onClose={() => setIsQuickEntryOpen(false)}
        onSuccess={(res) => {
          notifyDataChanged();
          showToast(
            res?.transaction?.reference
              ? `Saved! Receipt #${res.transaction.reference} · Balances updated.`
              : 'Saved! Balances & ledger updated.'
          );
        }}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-xl flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/*" element={<ProtectedLayout />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
