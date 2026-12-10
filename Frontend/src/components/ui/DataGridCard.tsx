import type {ReactNode} from 'react';
import {cn} from '@/src/lib/utils';
import {StatusText} from '@/src/components/ui/StatusText';

interface DataGridCardProps {
  photo?: ReactNode;
  title: string;
  subtitle?: string;
  tags?: Array<{label: string; color?: string}>;
  meta?: Array<{label: string; value: string | number; icon?: ReactNode}>;
  status?: string;
  actions?: ReactNode;
  className?: string;
}

export function DataGridCard({
  photo,
  title,
  subtitle,
  tags,
  meta,
  status,
  actions,
  className,
}: DataGridCardProps) {
  return (
    <div
      className={cn(
        'bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 group',
        className,
      )}
    >
      {/* Photo / icon header */}
      <div className="h-20 bg-slate-50 flex items-center justify-center border-b border-slate-100">
        {photo ?? (
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#EEF1FF] text-[#4F5DF5]">
            <span className="text-[9px]">📁</span>
          </div>
        )}
      </div>

      <div className="p-3">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="font-mono text-xs text-slate-400 tabular-nums">{title}</div>
          {status && <StatusText status={status} className="ml-auto text-[10px] px-2 py-0.5" />}
        </div>

        {subtitle && (
          <div className="mb-2">
            <div className="text-sm font-semibold text-slate-900 leading-none">{subtitle}</div>
          </div>
        )}

        {tags && tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {tags.map((tag, idx) => (
              <span
                key={idx}
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-medium border',
                  tag.color || 'bg-slate-50 text-slate-600 border-slate-200/80',
                )}
              >
                {tag.label}
              </span>
            ))}
          </div>
        )}

        {meta && meta.length > 0 && (
          <div className="flex items-center gap-2 mb-3">
            {meta.map((m, idx) => (
              <div key={idx}>
                <span className="text-[10px] text-slate-600">{m.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1">
          {actions ?? (
            <>
              <button
                type="button"
                className="flex-1 py-1 text-xs font-medium text-[#4F5DF5] hover:bg-[#EEF1FF] rounded transition-colors"
              >
                View
              </button>
              <button
                type="button"
                className="ml-1 p-1 text-[#4F5DF5] hover:bg-[#EEF1FF] rounded transition-colors"
                aria-label="Edit"
              >
                <span className="text-[10px]">✎</span>
              </button>
              <button
                type="button"
                className="ml-1 p-1 text-slate-400 hover:bg-slate-100 rounded transition-colors"
                aria-label="More"
              >
                <span className="text-[10px]">···</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export interface DataGridSkeletonProps {
  rows?: number;
  cols?: number;
}

export function DataGridSkeleton({rows = 6, cols = 7}: DataGridSkeletonProps = {}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-4">
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm animate-pulse">
          <div className="h-20 bg-slate-200/40 border-b border-slate-100" />
          <div className="p-3">
            <div className="h-3 bg-slate-200/60 rounded w-2/3 mb-2" />
            <div className="h-2 bg-slate-200/60 rounded w-1/2 mb-1" />
            <div className="flex gap-1 mb-2">
              <div className="h-4 bg-slate-200/60 rounded-full w-12" />
              <div className="h-4 bg-slate-200/60 rounded-full w-12" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 bg-slate-200/60 rounded w-12" />
              <div className="h-2 bg-slate-200/60 rounded w-24" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
