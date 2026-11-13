import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  ReceiptText,
  Calculator,
  Wallet,
  FileCheck2,
  Scale,
  Sparkles,
  FileSpreadsheet,
  History,
  Users,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';

export default function Sidebar() {
  const { user, isOwner, isAdmin } = useAuth();

  const navItems = [
    { name: 'Dashboard', to: '/', icon: LayoutDashboard },
    { name: 'Counter Register', to: '/counter', icon: Calculator, hideForAdmin: true },
    { name: 'Ledger Book', to: '/ledger', icon: ReceiptText, hideForAdmin: true },
    { name: 'Accounts & Wallets', to: '/accounts', icon: Wallet, hideForAdmin: true },
    { name: 'Proof & Statement', to: '/statement', icon: FileCheck2, badge: 'Proof', hideForAdmin: true },
    { name: 'Reconciliation', to: '/reconciliation', icon: Scale, hideForAdmin: true },
    { name: 'AI Explainer', to: '/ai-explainer', icon: Sparkles, badge: 'Gemini', hideForAdmin: true },
    { name: 'Reports & Export', to: '/reports', icon: FileSpreadsheet, hideForAdmin: true },
    { name: 'Audit Trail', to: '/audit', icon: History },
  ];

  if (isOwner) {
    navItems.push({ name: 'Staff Management', to: '/staff', icon: Users });
  }

  if (isAdmin) {
    navItems.push({ name: 'Platform Admin', to: '/admin', icon: ShieldAlert });
  }

  return (
    <aside className="w-64 border-r border-slate-200 dark:border-darkBorder bg-white/50 dark:bg-darkCard/50 backdrop-blur-md hidden md:flex flex-col justify-between p-4 flex-shrink-0">
      <div className="space-y-6">
        <div className="px-3 py-2 rounded-xl bg-gradient-to-br from-brand-500/10 via-purple-500/5 to-transparent border border-brand-500/15">
          <div className="text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-1">
            Governing Principle
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium italic">
            "Where did this balance come from, and can you prove it?"
          </p>
        </div>

        <nav className="space-y-1">
          {navItems
            .filter((item) => (isAdmin ? true : !item.adminOnly))
            .filter((item) => (isAdmin && item.hideForAdmin ? false : true))
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-glow'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/20 text-white font-medium">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
        </nav>
      </div>

      <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
        <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
          <span>KLE Technological Univ</span>
          <span className="text-[10px] text-brand-500">BCA 2026</span>
        </div>
        <p className="text-[10px] text-slate-400">Team: Akash · Pothishwar · Furkhan · Pranav</p>
      </div>
    </aside>
  );
}
