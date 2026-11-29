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
  cls: string;
  Icon: ComponentType<{className?: string}>;
}

const STATUS_MAP: Record<string, StatusEntry> = {
  PRESENT: {label: km.statuses.PRESENT, cls: 'text-emerald-700', Icon: CheckCircle2},
  LATE: {label: km.statuses.LATE, cls: 'text-amber-700', Icon: Clock},
  ABSENT: {label: km.statuses.ABSENT, cls: 'text-red-700', Icon: XCircle},
  EXCUSED: {label: km.statuses.EXCUSED, cls: 'text-slate-600', Icon: MinusCircle},
  ACTIVE: {label: km.statuses.ACTIVE, cls: 'text-emerald-700', Icon: CheckCircle2},
  INACTIVE: {label: km.statuses.INACTIVE, cls: 'text-slate-500', Icon: MinusCircle},
  SUSPENDED: {label: km.statuses.SUSPENDED, cls: 'text-red-700', Icon: AlertTriangle},
  TRANSFERRED: {label: km.statuses.TRANSFERRED, cls: 'text-amber-700', Icon: ArrowRightLeft},
  DROPPED: {label: km.statuses.DROPPED, cls: 'text-slate-500', Icon: XCircle},
  GRADUATED: {label: km.statuses.GRADUATED, cls: 'text-[#4F5DF5]', Icon: GraduationCap},
  ON_LEAVE: {label: km.statuses.ON_LEAVE, cls: 'text-amber-700', Icon: PauseCircle},
  ENROLLED: {label: km.statuses.ENROLLED, cls: 'text-emerald-700', Icon: CheckCircle2},
  COMPLETED: {label: km.statuses.COMPLETED, cls: 'text-[#4F5DF5]', Icon: CheckCircle2},
  WITHDRAWN: {label: km.statuses.WITHDRAWN, cls: 'text-red-700', Icon: XCircle},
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
  const key = status.toUpperCase();
  const entry = STATUS_MAP[key] || {
    label: status,
    cls: 'text-slate-600',
    Icon: Info,
  };
  const Icon = entry.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0',
        entry.cls,
        className,
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? entry.label}</span>
    </span>
  );
}
