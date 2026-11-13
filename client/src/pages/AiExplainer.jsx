import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAiExplanation } from '../api/aiApi';
import {
  Sparkles,
  Bot,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Calendar,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

export default function AiExplainer() {
  const { token, business } = useAuth();

  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [to, setTo] = useState(() => new Date().toISOString().split('T')[0]);

  const [aiData, setAiData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const runAnalysis = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAiExplanation(token, from, to);
      if (res.success) {
        setAiData(res);
      } else {
        setError(res.error || 'Failed to generate AI analysis.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis();
  }, [token]);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-500" />
            AI Financial Assistant & Ledger Explainer (FR-20)
          </h1>
          <p className="text-xs text-slate-500">
            Plain-language diagnostic insights grounded strictly in authorized derived metrics
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder text-xs font-mono focus:outline-none"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder text-xs font-mono focus:outline-none"
          />
          <button
            onClick={runAnalysis}
            disabled={loading}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow-glow disabled:opacity-50 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Regenerate</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
          {error}
        </div>
      )}

      {/* Main AI Explanation Card */}
      <div className="bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-600 to-purple-600 flex items-center justify-center text-white shadow-glow">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Gemini Financial Evaluation for {business?.name || 'Your Store'}
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Engine: {aiData?.source || 'gemini-1.5-flash'} · Evaluated at{' '}
                {aiData?.timestamp ? new Date(aiData.timestamp).toLocaleTimeString() : 'now'}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-brand-500/10 text-brand-500 font-bold border border-brand-500/20">
            Controlled Backend Grounding
          </span>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full mx-auto mb-3"></div>
            <p className="text-xs font-medium">
              Grounding period totals and synthesizing financial diagnosis with Gemini API...
            </p>
          </div>
        ) : aiData?.analysis ? (
          <div className="space-y-6">
            {/* Formatted Analysis Content */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed text-slate-800 dark:text-slate-200 font-sans whitespace-pre-line">
              {aiData.analysis}
            </div>

            {/* Derived Metrics Grounding Breakdown */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Grounded Ledger Metrics Provided to Model
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-sans">PERIOD INFLOW</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    ₹{aiData.summaryData?.totals?.periodIncomeRupees}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-sans">PERIOD OUTFLOW</span>
                  <span className="font-bold text-rose-500">
                    ₹{aiData.summaryData?.totals?.periodExpenseRupees}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-sans">NET CASH FLOW</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    ₹{aiData.summaryData?.totals?.netPeriodCashFlowRupees}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-sans">CUSTOMER DUES</span>
                  <span className="font-bold text-amber-500">
                    ₹{aiData.summaryData?.totals?.customerDuesRupees}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
