import {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  History,
  Lock,
  Save,
  Users,
} from 'lucide-react';
import {toast} from 'sonner';
import {academicApi} from '@/src/api/academic';
import {teacherApi} from '@/src/api/teacher';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {groupAttendanceHistoryByDate, summarizeRollCall} from '@/src/lib/teacherUtils';
import {cn, exportToCsv, formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {AttendanceStatus} from '@/src/types';

const STATUS_CHOICES: Array<{value: AttendanceStatus; label: string; activeClass: string}> = [
  {
    value: 'PRESENT',
    label: 'Present',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    value: 'LATE',
    label: 'Late',
    activeClass: 'bg-amber-500 text-white border-amber-500',
  },
  {
    value: 'ABSENT',
    label: 'Absent',
    activeClass: 'bg-red-600 text-white border-red-600',
  },
  {
    value: 'EXCUSED',
    label: 'Excused',
    activeClass: 'bg-slate-700 text-white border-slate-700',
  },
];

export function AttendancePage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialClassroomParam = searchParams.get('classroomId') || '';
  const initialDateParam = searchParams.get('date') || todayIsoDate();

  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(initialClassroomParam);
  const [selectedDate, setSelectedDate] = useState<string>(initialDateParam);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [draftStatuses, setDraftStatuses] = useState<Record<number, AttendanceStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    data: classes = [],
    isLoading: classesLoading,
    isError: classesError,
  } = useQuery({
    queryKey: ['teacher', 'classes'],
    queryFn: teacherApi.getClasses,
  });

  const {data: gradingPeriods = []} = useQuery({
    queryKey: ['academic', 'periods'],
    queryFn: () => academicApi.listPeriods(),
  });

  useEffect(() => {
    if (classes.length === 0) return;
    const valid = classes.some((c) => String(c.classroomId) === selectedClassroomId);
    if (!valid) {
      setSelectedClassroomId(String(classes[0].classroomId));
    }
  }, [classes, selectedClassroomId]);

  const currentClass = useMemo(
    () => classes.find((c) => String(c.classroomId) === selectedClassroomId) || null,
    [classes, selectedClassroomId],
  );

  const isPerPeriodClass = currentClass?.attendanceMode === 'PER_PERIOD';

  useEffect(() => {
    if (!currentClass) return;
    if (currentClass.attendanceMode === 'PER_PERIOD') {
      setSelectedPeriod((prev) => prev || '1');
      if (currentClass.subjects.length > 0 && !selectedSubjectId) {
        setSelectedSubjectId(String(currentClass.subjects[0].subjectId));
      }
    } else {
      setSelectedPeriod('');
      setSelectedSubjectId('');
    }
  }, [currentClass, selectedSubjectId]);

  const numericClassroomId = selectedClassroomId ? Number(selectedClassroomId) : null;
  const numericPeriod = selectedPeriod ? Number(selectedPeriod) : undefined;
  const numericSubject = selectedSubjectId ? Number(selectedSubjectId) : undefined;

  const {data: roster = [], isLoading: rosterLoading} = useQuery({
    queryKey: ['teacher', 'class-students', numericClassroomId],
    queryFn: () => teacherApi.getClassStudents(numericClassroomId!),
    enabled: numericClassroomId !== null,
  });

  const {data: classAttendance = [], isLoading: attendanceLoading} = useQuery({
    queryKey: ['teacher', 'attendance', numericClassroomId],
    queryFn: () => teacherApi.getAttendance({classroomId: numericClassroomId!}),
    enabled: numericClassroomId !== null,
  });

  const recordsForDate = useMemo(
    () =>
      classAttendance.filter((a) => {
        if (a.date !== selectedDate) return false;
        if (numericPeriod !== undefined) {
          return a.periodNumber === numericPeriod;
        }
        return !a.periodNumber;
      }),
    [classAttendance, selectedDate, numericPeriod],
  );

  const lockedPeriod = useMemo(
    () =>
      gradingPeriods.find(
        (p) => p.attendanceLocked && selectedDate >= p.startDate && selectedDate <= p.endDate,
      ) || null,
    [gradingPeriods, selectedDate],
  );

  // Sync draft state whenever classroom, date, period, roster, or saved records change
  useEffect(() => {
    const nextStatuses: Record<number, AttendanceStatus> = {};
    const nextNotes: Record<number, string> = {};
    const byStudent = new Map(recordsForDate.map((r) => [r.studentId, r]));

    for (const st of roster) {
      const existing = byStudent.get(st.id);
      if (existing) {
        nextStatuses[st.id] = existing.status;
        nextNotes[st.id] = existing.notes || '';
      } else {
        nextStatuses[st.id] = 'PRESENT';
        nextNotes[st.id] = '';
      }
    }
    setDraftStatuses(nextStatuses);
    setDraftNotes(nextNotes);
    setSaveError(null);
  }, [numericClassroomId, selectedDate, numericPeriod, roster, recordsForDate]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const records = roster.map((st) => ({
        studentId: st.id,
        status: draftStatuses[st.id] || 'PRESENT',
        notes: draftNotes[st.id] || '',
      }));
      return teacherApi.saveAttendance({
        classroomId: numericClassroomId!,
        date: selectedDate,
        periodNumber: numericPeriod,
        subjectId: numericSubject,
        records,
      });
    },
    onSuccess: (res) => {
      setSaveError(null);
      if (res.updatedCount > 0 && res.createdCount === 0) {
        toast.success(`Updated attendance for ${formatIsoDate(selectedDate)}`);
      } else {
        toast.success(`Saved attendance for ${res.records.length} student(s)`);
      }
      queryClient.invalidateQueries({queryKey: ['teacher', 'attendance']});
      queryClient.invalidateQueries({queryKey: ['attendance']});
    },
    onError: (err) => {
      const msg = parseApiError(err, 'Failed to save attendance').message;
      setSaveError(msg);
      toast.error(msg);
    },
  });

  const markAllPresent = () => {
    const next: Record<number, AttendanceStatus> = {};
    for (const st of roster) {
      next[st.id] = 'PRESENT';
    }
    setDraftStatuses(next);
  };

  const handleClassroomChange = (value: string) => {
    setSelectedClassroomId(value);
    setSelectedPeriod('');
    setSelectedSubjectId('');
    const nextParams = new URLSearchParams(searchParams);
    if (value) nextParams.set('classroomId', value);
    else nextParams.delete('classroomId');
    setSearchParams(nextParams, {replace: true});
  };

  const summary = useMemo(
    () =>
      summarizeRollCall(
        draftStatuses,
        roster.map((r) => r.id),
      ),
    [draftStatuses, roster],
  );

  const historyByDate = useMemo(
    () => groupAttendanceHistoryByDate(classAttendance),
    [classAttendance],
  );

  const selectedClassName = currentClass?.classroomName || 'Class';
  const alreadyRecordedForDate = recordsForDate.length > 0;

  return (
    <div className="space-y-6">
      {classesError ? (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
          Unable to load your assigned classrooms.
        </div>
      ) : null}

      {lockedPeriod ? (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900"
        >
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Attendance for <strong>{lockedPeriod.name}</strong> ({formatIsoDate(lockedPeriod.startDate)} –{' '}
            {formatIsoDate(lockedPeriod.endDate)}) is locked by administration. Teachers cannot modify records in locked periods.
          </span>
        </div>
      ) : null}

      {/* Roll Call Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                {isPerPeriodClass ? 'Period Roll Call' : 'Daily Roll Call'} — {selectedClassName}
              </h2>
              <p className="text-xs text-slate-500">
                {alreadyRecordedForDate
                  ? `Attendance recorded for ${formatIsoDate(selectedDate)}${numericPeriod ? ` · Period ${numericPeriod}` : ''} · saving updates existing records`
                  : `Mark Present, Late, Absent, or Excused for ${formatIsoDate(selectedDate)}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={roster.length === 0 || Boolean(lockedPeriod)}
              onClick={markAllPresent}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Mark all present
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={roster.length === 0}
              onClick={() =>
                exportToCsv(
                  `attendance-${selectedClassName}-${selectedDate}.csv`,
                  roster.map((st) => ({
                    ID: st.studentCode,
                    Student: st.fullName,
                    Classroom: selectedClassName,
                    Date: selectedDate,
                    Period: numericPeriod ? `Period ${numericPeriod}` : 'Daily',
                    Status: draftStatuses[st.id] || 'PRESENT',
                    Notes: draftNotes[st.id] || '',
                  })),
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>

            <Button
              disabled={roster.length === 0 || !selectedClassroomId || !selectedDate || Boolean(lockedPeriod)}
              isLoading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              <Save className="w-3.5 h-3.5" />
              {saveMutation.isPending
                ? 'Saving...'
                : alreadyRecordedForDate
                  ? 'Update Attendance'
                  : 'Save Attendance'}
            </Button>
          </div>
        </div>

        {/* Classroom, Date & Optional Period Selectors + Summary Tally */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-[#FAFBFC]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="att-classroom" className="text-xs font-medium text-slate-600">
                Classroom
              </label>
              <select
                id="att-classroom"
                aria-label="Select classroom"
                value={selectedClassroomId}
                onChange={(e) => handleClassroomChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              >
                {classes.map((c) => (
                  <option key={c.classroomId} value={c.classroomId}>
                    {c.classroomName} ({c.attendanceMode === 'PER_PERIOD' ? 'Per-Period' : 'Daily'})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="att-date" className="text-xs font-medium text-slate-600">
                Date
              </label>
              <input
                id="att-date"
                type="date"
                aria-label="Attendance date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>

            {isPerPeriodClass ? (
              <>
                <div className="flex items-center gap-2">
                  <label htmlFor="att-period" className="text-xs font-medium text-slate-600">
                    Period
                  </label>
                  <select
                    id="att-period"
                    aria-label="Select period"
                    value={selectedPeriod}
                    onChange={(e) => setSelectedPeriod(e.target.value)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                  >
                    <option value="">Daily Homeroom</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                      <option key={p} value={String(p)}>
                        Period {p}
                      </option>
                    ))}
                  </select>
                </div>

                {currentClass && currentClass.subjects.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <label htmlFor="att-subject" className="text-xs font-medium text-slate-600">
                      Subject
                    </label>
                    <select
                      id="att-subject"
                      aria-label="Select subject"
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                    >
                      <option value="">General</option>
                      {currentClass.subjects.map((sub) => (
                        <option key={sub.subjectId} value={sub.subjectId}>
                          {sub.subjectName}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <span className="text-emerald-700 font-medium">Present: {summary.present}</span>
            <span className="text-amber-700 font-medium">Late: {summary.late}</span>
            <span className="text-red-700 font-medium">Absent: {summary.absent}</span>
            <span className="text-slate-600 font-medium">Excused: {summary.excused}</span>
            <span className="text-slate-500">Total: {summary.total}</span>
          </div>
        </div>

        {saveError ? (
          <div role="alert" className="mx-5 mt-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {saveError}
          </div>
        ) : null}

        {classesLoading || rosterLoading || attendanceLoading ? (
          <TableSkeleton rows={5} cols={4} />
        ) : classes.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No assigned classes"
            description="Once an administrator assigns you to a class, you can take attendance here."
          />
        ) : roster.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students enrolled"
            description="No students are currently enrolled in this classroom."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">ID</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {roster.map((st) => {
                  const currentStatus = draftStatuses[st.id] || 'PRESENT';
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {st.studentCode}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={st.fullName} indexOrRole={st.avatarIndex ?? 2} />
                          <div>
                            <div className="font-medium text-slate-900 text-xs sm:text-sm">
                              {st.fullName}
                            </div>
                            <div className="text-[11px] text-slate-400">{st.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1.5">
                          {STATUS_CHOICES.map((opt) => {
                            const active = currentStatus === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={Boolean(lockedPeriod)}
                                aria-label={`Mark ${st.fullName} ${opt.label}`}
                                aria-pressed={active}
                                onClick={() =>
                                  setDraftStatuses((prev) => ({
                                    ...prev,
                                    [st.id]: opt.value,
                                  }))
                                }
                                className={cn(
                                  'px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap disabled:opacity-60',
                                  active
                                    ? opt.activeClass
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50',
                                )}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-5">
                        <input
                          type="text"
                          disabled={Boolean(lockedPeriod)}
                          aria-label={`Notes for ${st.fullName}`}
                          value={draftNotes[st.id] ?? ''}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({
                              ...prev,
                              [st.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional note..."
                          className="w-full min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5] disabled:bg-slate-50"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Attendance History by Date */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-sm text-slate-900">
              Attendance History by Date
            </h3>
            <p className="text-xs text-slate-500">
              Select any recorded date to review or edit student statuses
            </p>
          </div>
        </div>

        {historyByDate.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No historical attendance sessions logged for {selectedClassName} yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Present</th>
                  <th className="py-3 px-4">Late</th>
                  <th className="py-3 px-4">Absent</th>
                  <th className="py-3 px-4">Excused</th>
                  <th className="py-3 px-4">Recorded</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {historyByDate.map((entry) => {
                  const isCurrent = entry.date === selectedDate;
                  return (
                    <tr
                      key={`${entry.date}-${entry.classroomId}`}
                      className={cn(isCurrent ? 'bg-[#F8F9FF]' : 'hover:bg-slate-50/70')}
                    >
                      <td className="py-3 px-5 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {formatIsoDate(entry.date)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-emerald-700 font-medium tabular-nums">
                        {entry.present}
                      </td>
                      <td className="py-3 px-4 text-amber-700 font-medium tabular-nums">
                        {entry.late}
                      </td>
                      <td className="py-3 px-4 text-red-700 font-medium tabular-nums">
                        {entry.absent}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium tabular-nums">
                        {entry.excused}
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {entry.total} students
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedDate(entry.date)}
                          className={cn(
                            'px-2.5 py-1 rounded-lg font-medium transition-colors',
                            isCurrent
                              ? 'bg-[#4F5DF5] text-white'
                              : 'text-[#4F5DF5] hover:bg-[#EEF1FF]',
                          )}
                        >
                          {isCurrent ? 'Viewing' : 'View / Edit'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
