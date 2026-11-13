import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Store, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, AlertCircle } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.success) {
      navigate('/');
    } else {
      setError(res.error || 'Invalid email or password.');
    }
  };

  const handleQuickLogin = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password@123');
    setError(null);
    setLoading(true);
    const res = await login(demoEmail, 'Password@123');
    setLoading(false);
    if (res.success) {
      navigate('/');
    } else {
      setError(res.error || 'Demo login failed.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-darkBg">
      <div className="w-full max-w-md space-y-6">
        {/* Logo & Headline */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white mx-auto shadow-glow">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            LEKHA · Ledger & Money Systems
          </h1>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Where did this balance come from, and can you prove it?
          </p>
        </div>

        {/* Login Card */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-xl space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  placeholder="name@store.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-glow transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Ledger'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Switcher Section */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block text-center font-mono">
              Academic Evaluator 1-Click Quick Login
            </span>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => handleQuickLogin('akash@store.com')}
                className="p-2 rounded-xl bg-slate-50 hover:bg-brand-50 dark:bg-slate-900 dark:hover:bg-brand-950/40 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <div className="font-bold text-slate-800 dark:text-slate-200">Akash Walikar</div>
                <div className="text-[10px] text-brand-600 dark:text-brand-400 font-mono">Grocery Owner</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('pothishwar@store.com')}
                className="p-2 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-slate-900 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <div className="font-bold text-slate-800 dark:text-slate-200">Pothishwar</div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">Cashier Staff</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('furkhan@boutique.com')}
                className="p-2 rounded-xl bg-slate-50 hover:bg-purple-50 dark:bg-slate-900 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <div className="font-bold text-slate-800 dark:text-slate-200">Furkhan</div>
                <div className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">Tech Store Owner</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('admin@kletech.ac.in')}
                className="p-2 rounded-xl bg-slate-50 hover:bg-amber-50 dark:bg-slate-900 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <div className="font-bold text-slate-800 dark:text-slate-200">KLE Admin</div>
                <div className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">Platform Admin</div>
              </button>
            </div>
          </div>
        </div>

        {/* Footer Link */}
        <div className="text-center text-xs text-slate-500">
          Want to onboard a new store?{' '}
          <Link to="/register" className="font-bold text-brand-600 dark:text-brand-400 hover:underline">
            Register Business Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
