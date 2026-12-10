import type {ComponentType} from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  GraduationCap,
  Info,
  MinusCircle,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import {km} from '@/src/lib/i18n/km';
import {cn} from '@/src/lib/utils';

interface StatusEntry {
  label: string;
  badgeCls: string;
  iconCls: string;
  Icon: ComponentType<{className?: string}>;
}

const STATUS_MAP: Record<string, StatusEntry> = {
  PRESENT: {
    label: km.statuses.PRESENT,
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    iconCls: 'text-emerald-500',
    Icon: CheckCircle2,
  },
  LATE: {
    label: km.statuses.LATE,
    badgeCls: 'bg-amber-50 text-amber-700 border-amber-200/80',
    iconCls: 'text-amber-500',
    Icon: Clock,
  },
  ABSENT: {
    label: km.statuses.ABSENT,
    badgeCls: 'bg-rose-50 text-rose-700 border-rose-200/80',
    iconCls: 'text-rose-500',
    Icon: XCircle,
  },
  EXCUSED: {
    label: km.statuses.EXCUSED,
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200/80',
    iconCls: 'text-slate-500',
    Icon: MinusCircle,
  },
  ACTIVE: {
    label: km.statuses.ACTIVE,
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    iconCls: 'text-emerald-500',
    Icon: CheckCircle2,
  },
  INACTIVE: {
    label: km.statuses.INACTIVE,
    badgeCls: 'bg-slate-100 text-slate-600 border-slate-200/80',
    iconCls: 'text-slate-400',
    Icon: MinusCircle,
  },
  SUSPENDED: {
    label: km.statuses.SUSPENDED,
    badgeCls: 'bg-rose-50 text-rose-700 border-rose-200/80',
    iconCls: 'text-rose-500',
    Icon: AlertTriangle,
  },
  TRANSFERRED: {
    label: km.statuses.TRANSFERRED,
    badgeCls: 'bg-amber-50 text-amber-700 border-amber-200/80',
    iconCls: 'text-amber-500',
    Icon: ArrowRightLeft,
  },
  DROPPED: {
    label: km.statuses.DROPPED,
    badgeCls: 'bg-slate-100 text-slate-600 border-slate-200/80',
    iconCls: 'text-slate-400',
    Icon: XCircle,
  },
  GRADUATED: {
    label: km.statuses.GRADUATED,
    badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    iconCls: 'text-indigo-500',
    Icon: GraduationCap,
  },
  ON_LEAVE: {
    label: km.statuses.ON_LEAVE,
    badgeCls: 'bg-amber-50 text-amber-700 border-amber-200/80',
    iconCls: 'text-amber-500',
    Icon: PauseCircle,
  },
  ENROLLED: {
    label: km.statuses.ENROLLED,
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    iconCls: 'text-emerald-500',
    Icon: CheckCircle2,
  },
  COMPLETED: {
    label: km.statuses.COMPLETED,
    badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    iconCls: 'text-indigo-500',
    Icon: CheckCircle2,
  },
  WITHDRAWN: {
    label: km.statuses.WITHDRAWN,
    badgeCls: 'bg-rose-50 text-rose-700 border-rose-200/80',
    iconCls: 'text-rose-500',
    Icon: XCircle,
  },
};

export function StatusText({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const key = status?.toUpperCase() || '';
  const entry = STATUS_MAP[key] || {
    label: status || '—',
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200/80',
    iconCls: 'text-slate-400',
    Icon: Info,
  };
  const Icon = entry.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors',
        entry.badgeCls,
        className,
      )}
    >
      <Icon className={cn('w-3 h-3 shrink-0', entry.iconCls)} aria-hidden="true" />
      <span>{label ?? entry.label}</span>
    </span>
  );
}
