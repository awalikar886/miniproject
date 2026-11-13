import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import QuickEntryModal from './components/QuickEntryModal';

import Dashboard from './pages/Dashboard';
import CounterEntry from './pages/CounterEntry';
import Ledger from './pages/Ledger';
import Accounts from './pages/Accounts';
import Statement from './pages/Statement';
import Reconciliation from './pages/Reconciliation';
import AiExplainer from './pages/AiExplainer';
import Reports from './pages/Reports';
import AuditTrail from './pages/AuditTrail';
import StaffManagement from './pages/StaffManagement';
import AdminPortal from './pages/AdminPortal';
import Login from './pages/Login';
import Register from './pages/Register';

function ProtectedLayout() {
  const { isAuthenticated, loading } = useAuth();
  const [isQuickEntryOpen, setIsQuickEntryOpen] = useState(false);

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
            <Route path="/" element={<Dashboard onOpenQuickEntry={() => setIsQuickEntryOpen(true)} />} />
            <Route path="/counter" element={<CounterEntry />} />
            <Route path="/ledger" element={<Ledger />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/statement" element={<Statement />} />
            <Route path="/reconciliation" element={<Reconciliation />} />
            <Route path="/ai-explainer" element={<AiExplainer />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/audit" element={<AuditTrail />} />
            <Route path="/staff" element={<StaffManagement />} />
            <Route path="/admin" element={<AdminPortal />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <QuickEntryModal
        isOpen={isQuickEntryOpen}
        onClose={() => setIsQuickEntryOpen(false)}
        onSuccess={() => {
          // Trigger re-render or notification
        }}
      />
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
