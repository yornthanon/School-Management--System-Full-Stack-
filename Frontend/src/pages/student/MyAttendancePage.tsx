import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Table as TableIcon,
  UserX,
} from 'lucide-react';
import {studentApi} from '@/src/api/student';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {StatCard} from '@/src/components/ui/StatCard';
import {StatusText} from '@/src/components/ui/StatusText';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {
  buildCalendarDaysForMonth,
  currentMonthIso,
  summarizeStudentAttendance,
} from '@/src/lib/studentUtils';
import {cn, formatIsoDate} from '@/src/lib/utils';
import type {Attendance, AttendanceStatus} from '@/src/types';

function calendarCellTone(status: AttendanceStatus): string {
  switch (status) {
    case 'PRESENT':
      return 'bg-emerald-50/70 border-emerald-200 text-emerald-800';
    case 'LATE':
      return 'bg-amber-50/70 border-amber-200 text-amber-800';
    case 'ABSENT':
      return 'bg-red-50/70 border-red-200 text-red-800';
    case 'EXCUSED':
      return 'bg-slate-50 border-slate-200 text-slate-700';
  }
}

function statusShortLabel(status: AttendanceStatus): string {
  switch (status) {
    case 'PRESENT':
      return 'Present';
    case 'LATE':
      return 'Late';
    case 'ABSENT':
      return 'Absent';
    case 'EXCUSED':
      return 'Excused';
  }
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type PeriodMode = 'MONTHLY' | 'SEMESTER_1' | 'SEMESTER_2' | 'ANNUAL';

const PERIOD_LABELS: Record<PeriodMode, string> = {
  MONTHLY: 'Monthly',
  SEMESTER_1: 'Semester 1',
  SEMESTER_2: 'Semester 2',
  ANNUAL: 'Annual',
};

export function MyAttendancePage() {
  const [periodMode, setPeriodMode] = useState<PeriodMode>('MONTHLY');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => currentMonthIso());
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');

  const queryMonth = periodMode === 'MONTHLY' ? selectedMonth : undefined;
  const queryPeriod = periodMode === 'MONTHLY' ? undefined : periodMode;

  const {
    data: records = [],
    isLoading: recordsLoading,
    isError: recordsError,
  } = useQuery({
    queryKey: ['student', 'attendance', periodMode, queryMonth],
    queryFn: () => studentApi.getMyAttendance(queryMonth, queryPeriod),
  });

  const {data: apiSummary} = useQuery({
    queryKey: ['student', 'attendance-summary', periodMode, queryMonth],
    queryFn: () => studentApi.getMyAttendanceSummary(queryMonth, queryPeriod),
  });

  const summary = useMemo(() => {
    if (apiSummary) return apiSummary;
    return summarizeStudentAttendance(records);
  }, [apiSummary, records]);

  const calendarCells = useMemo(
    () => buildCalendarDaysForMonth(selectedMonth),
    [selectedMonth],
  );

  const recordsByDate = useMemo(() => {
    const map = new Map<string, Attendance[]>();
    for (const r of records) {
      const existing = map.get(r.date) || [];
      existing.push(r);
      map.set(r.date, existing);
    }
    return map;
  }, [records]);

  const periodContext =
    periodMode === 'MONTHLY' ? `in ${selectedMonth}` : `in ${PERIOD_LABELS[periodMode]}`;

  const columns: TableColumn<Attendance>[] = [
    {
      key: 'date',
      header: 'Date',
      cellClassName: 'text-slate-800 font-medium tabular-nums whitespace-nowrap',
      render: (r) => formatIsoDate(r.date),
    },
    {
      key: 'classroomName',
      header: 'Classroom',
      cellClassName: 'text-slate-700',
      render: (r) => (
        <span>
          {r.classroomName || '-'}
          {r.periodNumber ? (
            <span className="ml-1.5 text-xs text-slate-400">· P{r.periodNumber}</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'checkInTime',
      header: 'Check-in',
      cellClassName: 'font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap',
      render: (r) => r.checkInTime || '-',
    },
    {
      key: 'checkOutTime',
      header: 'Check-out',
      cellClassName: 'font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap',
      render: (r) => r.checkOutTime || '-',
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusText status={r.status} />,
    },
    {
      key: 'notes',
      header: 'Notes',
      cellClassName: 'text-slate-500 max-w-xs truncate',
      render: (r) => r.notes || '-',
    },
  ];

  return (
    <div className="space-y-6">
      {recordsError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700"
        >
          Unable to load your attendance records right now.
        </div>
      ) : null}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Days Present"
          value={summary.present}
          icon={CheckCircle2}
          context={periodContext}
        />
        <StatCard
          title="Days Absent"
          value={summary.absent}
          icon={UserX}
          delta={summary.excused > 0 ? `${summary.excused} excused` : undefined}
          context={periodContext}
        />
        <StatCard
          title="Days Late"
          value={summary.late}
          icon={Clock}
          context={periodContext}
        />
        <StatCard
          title="Attendance Rate"
          value={`${summary.attendanceRate}%`}
          icon={CalendarCheck}
          delta={`${summary.attended}/${summary.total}`}
          deltaTone={summary.attendanceRate >= 85 ? 'positive' : summary.total === 0 ? 'neutral' : 'negative'}
          context={summary.total === 0 ? 'no sessions recorded' : 'sessions attended'}
        />
      </section>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Attendance Log
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {records.length} recorded {records.length === 1 ? 'session' : 'sessions'}{' '}
                {periodContext}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Attendance period scope"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(['MONTHLY', 'SEMESTER_1', 'SEMESTER_2', 'ANNUAL'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setPeriodMode(mode);
                    if (mode !== 'MONTHLY' && viewMode === 'calendar') {
                      setViewMode('table');
                    }
                  }}
                  aria-pressed={periodMode === mode}
                  className={cn(
                    'px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                    periodMode === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {PERIOD_LABELS[mode]}
                </button>
              ))}
            </div>

            {periodMode === 'MONTHLY' ? (
              <>
                <div className="flex items-center gap-2">
                  <label htmlFor="attendance-month" className="text-xs font-medium text-slate-600">
                    Month
                  </label>
                  <input
                    id="attendance-month"
                    type="month"
                    aria-label="Select month"
                    value={selectedMonth}
                    onChange={(e) => {
                      if (e.target.value) setSelectedMonth(e.target.value);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Attendance display format"
                  className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    aria-pressed={viewMode === 'table'}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                      viewMode === 'table'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    )}
                  >
                    <TableIcon className="w-3.5 h-3.5" />
                    Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('calendar')}
                    aria-pressed={viewMode === 'calendar'}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                      viewMode === 'calendar'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    )}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Calendar
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>

        {recordsLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : records.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No attendance records for this period"
            description={`No attendance sessions were recorded ${periodContext}. Select another month or term above to review earlier attendance.`}
          />
        ) : viewMode === 'table' || periodMode !== 'MONTHLY' ? (
          <Table data={records} columns={columns} keyExtractor={(r) => r.id} />
        ) : (
          <div className="p-5">
            <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((cell) => {
                if (!cell.inMonth) {
                  return (
                    <div
                      key={cell.date}
                      className="min-h-[76px] rounded-lg bg-slate-50/40 border border-transparent"
                    />
                  );
                }
                const dayEntries = recordsByDate.get(cell.date) || [];
                const primary = dayEntries[0];
                return (
                  <div
                    key={cell.date}
                    className={cn(
                      'min-h-[76px] rounded-lg border p-2 flex flex-col justify-between transition-colors',
                      primary ? calendarCellTone(primary.status) : 'bg-white border-slate-100 text-slate-500',
                    )}
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {cell.dayNumber}
                    </span>
                    {primary ? (
                      <div className="mt-1 space-y-0.5">
                        <div className="text-[11px] font-semibold leading-tight">
                          {statusShortLabel(primary.status)}
                        </div>
                        <div className="text-[10px] opacity-80 truncate">
                          {primary.classroomName}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-300">-</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
