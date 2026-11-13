import React from 'react';
import { ShieldCheck, ArrowUpRight, ArrowDownRight, ChevronRight } from 'lucide-react';

export default function StatCard({
  title,
  value,
  subtext,
  icon: Icon,
  trend,
  color = 'indigo',
  onProve,
  proveLabel = 'Prove Balance',
}) {
  const colorMap = {
    indigo: {
      bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    emerald: {
      bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    rose: {
      bg: 'bg-rose-500/10 text-rose-500 border-rose-500/20',
      accent: 'text-rose-500',
    },
    amber: {
      bg: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
      accent: 'text-amber-500',
    },
    purple: {
      bg: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
      accent: 'text-purple-500',
    },
  };

  const currentTheme = colorMap[color] || colorMap.indigo;

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-darkCard border border-slate-200 dark:border-darkBorder shadow-sm hover:shadow-md transition-all flex flex-col justify-between relative overflow-hidden group">
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </span>
          <div className={`p-2 rounded-xl border ${currentTheme.bg}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {value}
          </span>
          {trend && (
            <span
              className={`text-xs font-semibold flex items-center ${
                trend > 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {Math.abs(trend)}%
            </span>
          )}
        </div>

        {subtext && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{subtext}</p>
        )}
      </div>

      {onProve && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
          <button
            onClick={onProve}
            className="flex items-center space-x-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-500 transition-colors group-hover:translate-x-0.5 duration-200"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>{proveLabel}</span>
            <ChevronRight className="w-3 h-3 ml-0.5" />
          </button>
          <span className="text-[10px] font-mono text-slate-400">derived</span>
        </div>
      )}
    </div>
  );
}
