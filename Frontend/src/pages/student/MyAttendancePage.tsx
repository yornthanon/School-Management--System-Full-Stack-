import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {CalendarCheck, CheckCircle2, Clock, Users, XCircle} from 'lucide-react';
import {toast} from 'sonner';
import {studentApi} from '@/src/api/student';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {StatCard} from '@/src/components/ui/StatCard';
import {StatusText} from '@/src/components/ui/StatusText';
import {parseApiError} from '@/src/lib/errorParser';
import {summarizeStudentAttendance} from '@/src/lib/studentUtils';
import {formatIsoDate} from '@/src/lib/utils';
import type {Attendance} from '@/src/types';

export function MyAttendancePage() {
  const [month, setMonth] = useState<string>('');
  const [period, setPeriod] = useState<string>('');

  const {data: records = [], isLoading, isError, error} = useQuery({
    queryKey: ['student', 'me', 'attendance', month, period],
    queryFn: () => studentApi.getMyAttendance(month || undefined, period || undefined),
  });

  const {data: summary} = useQuery({
    queryKey: ['student', 'me', 'attendance-summary', month, period],
    queryFn: () => studentApi.getMyAttendanceSummary(month || undefined, period || undefined),
    enabled: true,
  });

  const stats = useMemo(
    () =>
      summary
        ? {
            total: summary.total,
            present: summary.present,
            late: summary.late,
            absent: summary.absent,
            excused: summary.excused,
            attended: summary.attended,
            attendanceRate: summary.attendanceRate,
          }
        : summarizeStudentAttendance(records),
    [summary, records],
  );

  const filtered = useMemo(() => {
    if (!month && !period) return records;
    return records.filter((r) => {
      if (month && !r.date.startsWith(month)) return false;
      if (period && String(r.periodNumber) !== period) return false;
      return true;
    });
  }, [records, month, period]);

  const byDate = useMemo(() => {
    const map = new Map<string, Attendance[]>();
    for (const r of filtered) {
      const arr = map.get(r.date) ?? [];
      arr.push(r);
      map.set(r.date, arr);
    }
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

  if (isError) {
    toast.error(parseApiError(error, 'Failed to load your attendance').message);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-semibold text-sm text-slate-900">
            My Attendance
          </h2>
          <p className="text-xs text-slate-500">
            View your daily and period attendance records.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
          />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
          >
            <option value="">All periods</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
              <option key={p} value={String(p)}>
                Period {p}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={() => {setMonth(''); setPeriod('');}}>
            Clear
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard title="Total sessions" value={stats.total} icon={CalendarCheck} context="Recorded days" />
        <StatCard
          title="Present"
          value={stats.present}
          icon={Clock}
          delta={`${Math.round((stats.present / Math.max(stats.total, 1)) * 100)}%`}
          deltaTone="positive"
        />
        <StatCard
          title="Absent"
          value={stats.absent}
          icon={XCircle}
          delta={`${Math.round((stats.absent / Math.max(stats.total, 1)) * 100)}%`}
          deltaTone="negative"
        />
        <StatCard
          title="Attendance rate"
          value={`${stats.attendanceRate}%`}
          icon={CheckCircle2}
          context="Present + Late"
        />
      </div>

      {isLoading ? (
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100/50" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No attendance records"
          description={
            month || period
              ? 'No attendance records found for the selected filter.'
              : 'Attendance records will appear here once your teachers record your attendance.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-sm text-slate-900">
                Attendance History
              </h3>
              <p className="text-xs text-slate-500">
                {filtered.length} attendance record{s(filtered.length)}
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {byDate.map(([date, dayRecords]) => {
              const counts = summarizeStudentAttendance(dayRecords);
              return (
                <div key={date} className="px-4 py-3 border-b border-slate-50 last:border-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-medium text-slate-900 text-sm whitespace-nowrap">
                        {formatIsoDate(date)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs tabular-nums">
                      <span className="text-emerald-600 font-medium">{counts.present}</span>
                      <span className="text-amber-600 font-medium">{counts.late}</span>
                      <span className="text-rose-600 font-medium">{counts.absent}</span>
                      <span className="text-slate-600 font-medium">{counts.excused}</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {dayRecords.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50/50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={r.studentName || 'Student'} indexOrRole={r.avatarIndex ?? 2} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 text-xs whitespace-nowrap">
                              {r.studentName || 'Student'}
                            </div>
                            {r.subjectName ? (
                              <div className="text-[11px] text-slate-400">
                                {r.subjectName}{r.periodNumber ? ` · Period ${r.periodNumber}` : ''}
                              </div>
                            ) : null}
                          </div>
                        </div>
                        <StatusText status={r.status} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function s(count: number): string {
  return count === 1 ? '' : 's';
}
