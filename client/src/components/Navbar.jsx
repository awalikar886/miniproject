import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Sun,
  Moon,
  LogOut,
  Building2,
  ShieldCheck,
  UserCheck,
  Zap,
  CheckCircle2,
  Store,
} from 'lucide-react';

export default function Navbar({ onOpenQuickEntry }) {
  const { user, business, logout, isOwner, isStaff, isAdmin, login } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-darkBorder bg-white/80 dark:bg-darkCard/80 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between transition-colors">
      {/* Left: Branding & Academic Badge */}
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 via-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-glow">
          <Store className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
              LEKHA <span className="text-brand-500 font-mono text-xs px-1.5 py-0.5 rounded bg-brand-500/10 font-medium">MERN</span>
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Audit Sealed
            </span>
          </div>
          <p
            className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block"
            title="Multi-tenant, append-only ledger with integer paise precision, derived balances, mathematical proof statements, cash reconciliation, staff payroll, auto-generated receipts, and PDF reports."
          >
            The Ledger and Money System · Immutable, Auditable Bookkeeping for Local Businesses
          </p>
        </div>
      </div>

      {/* Center: Business Context */}
      {business && (
        <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/50 text-xs">
          <Building2 className="w-3.5 h-3.5 text-brand-500" />
          <span className="font-medium text-slate-800 dark:text-slate-200">{business.name}</span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-500 dark:text-slate-400 capitalize">{business.category || 'Retail Store'}</span>
        </div>
      )}

      {/* Right Controls */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Quick Post Button */}
        {!isAdmin && (
          <button
            onClick={onOpenQuickEntry}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-glow transition-all active:scale-95"
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quick Post</span>
          </button>
        )}

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          aria-label="Toggle Theme"
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* User Identity Chip */}
        {user && (
          <div className="flex items-center space-x-2 pl-2 border-l border-slate-200 dark:border-slate-700">
            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-xs text-brand-600 dark:text-brand-400">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="hidden lg:block text-left">
              <div className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                {user.name}
              </div>
              <div className="text-[10px] flex items-center gap-1 font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isOwner && <ShieldCheck className="w-2.5 h-2.5 text-indigo-500" />}
                {isStaff && <UserCheck className="w-2.5 h-2.5 text-emerald-500" />}
                {user.role}
              </div>
            </div>

            {/* Logout */}
            <button
              onClick={logout}
              title="Logout"
              className="p-1.5 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
