import type {LucideIcon} from 'lucide-react';
import {TrendingDown, TrendingUp} from 'lucide-react';
import {cn} from '@/src/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  context?: string;
}

export function StatCard({
  title,
  value,
  icon: Icon,
  delta,
  deltaTone = 'neutral',
  context,
}: StatCardProps) {
  const isPositive = deltaTone === 'positive';
  const isNegative = deltaTone === 'negative';

  const deltaBadgeClass = isPositive
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
    : isNegative
      ? 'bg-rose-50 text-rose-700 border-rose-200/60'
      : 'bg-slate-100 text-slate-600 border-slate-200/60';

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between min-w-0 shadow-card hover:shadow-card-hover transition-all duration-200 group">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-slate-600 truncate">{title}</span>
        <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100/80 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
          <Icon className="w-4 h-4" />
        </div>
      </div>

      <div className="mt-3 text-2xl sm:text-[28px] leading-tight font-display font-bold text-slate-900 tabular-nums tracking-tight">
        {value}
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs min-h-[22px]">
        {delta ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold border tabular-nums whitespace-nowrap',
              deltaBadgeClass,
            )}
          >
            {isPositive ? <TrendingUp className="w-3 h-3" /> : null}
            {isNegative ? <TrendingDown className="w-3 h-3" /> : null}
            {delta}
          </span>
        ) : null}
        {context ? <span className="text-slate-500 truncate text-[11px]">{context}</span> : null}
      </div>
    </div>
  );
}
