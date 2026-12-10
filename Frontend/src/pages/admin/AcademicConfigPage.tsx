import {useEffect, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Lock,
  Plus,
  Scale,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import {toast} from 'sonner';
import {academicApi} from '@/src/api/academic';
import {classroomsApi} from '@/src/api/classrooms';
import {studentsApi} from '@/src/api/students';
import {Button} from '@/src/components/ui/Button';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {parseApiError} from '@/src/lib/errorParser';
import {cn, formatIsoDate} from '@/src/lib/utils';
import type {GradingScaleThreshold} from '@/src/types';

type ActiveSection = 'years' | 'periods' | 'rules' | 'promotion';

export function AcademicConfigPage() {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<ActiveSection>('periods');

  // Academic Year modal state
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [yearName, setYearName] = useState('2027-2028');
  const [yearStart, setYearStart] = useState('2027-09-01');
  const [yearEnd, setYearEnd] = useState('2028-06-30');
  const [yearActive, setYearActive] = useState(false);

  // Grading Period modal state
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [periodName, setPeriodName] = useState('');
  const [periodYear, setPeriodYear] = useState('2026-2027');
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'SEMESTER_1' | 'SEMESTER_2' | 'ANNUAL'>(
    'MONTHLY',
  );
  const [periodStart, setPeriodStart] = useState('2027-02-01');
  const [periodEnd, setPeriodEnd] = useState('2027-02-28');

  // Grading rules draft state
  const [scaleDraft, setScaleDraft] = useState<GradingScaleThreshold[]>([]);
  const [passingDraft, setPassingDraft] = useState<number>(50);
  const [competencyDraft, setCompetencyDraft] = useState<string>('');

  // Batch Promotion state
  const [sourceClassroomId, setSourceClassroomId] = useState<string>('');
  const [targetClassroomId, setTargetClassroomId] = useState<string>('');
  const [graduateCohort, setGraduateCohort] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [promotionReport, setPromotionReport] = useState<{
    promotedCount: number;
    promotedStudents: string[];
    errors: string[];
  } | null>(null);

  const {data: years = []} = useQuery({
    queryKey: ['academic', 'years'],
    queryFn: academicApi.listYears,
  });

  const {data: periods = []} = useQuery({
    queryKey: ['academic', 'periods'],
    queryFn: () => academicApi.listPeriods(),
  });

  const {data: rules} = useQuery({
    queryKey: ['academic', 'grading-rules'],
    queryFn: academicApi.getGradingRules,
  });

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'all-for-promotion'],
    queryFn: () => classroomsApi.list({size: 100, sort: 'name,asc'}),
  });

  const classrooms = classroomsPage?.content || [];

  useEffect(() => {
    if (rules) {
      setScaleDraft(rules.scale);
      setPassingDraft(rules.passingPercent);
      setCompetencyDraft(rules.primaryCompetencyLabels.join(', '));
    }
  }, [rules]);

  useEffect(() => {
    if (!sourceClassroomId && classrooms.length > 0) {
      setSourceClassroomId(String(classrooms[0].id));
    }
  }, [classrooms, sourceClassroomId]);

  const {data: sourceEnrollments = []} = useQuery({
    queryKey: ['enrollments', 'by-classroom', sourceClassroomId],
    queryFn: () => studentsApi.enrollmentsByClassroom(Number(sourceClassroomId)),
    enabled: Boolean(sourceClassroomId),
  });

  const activeSourceEnrollments = sourceEnrollments.filter((e) => e.status === 'ENROLLED');

  useEffect(() => {
    setSelectedStudentIds(activeSourceEnrollments.map((e) => e.studentId));
    setPromotionReport(null);
  }, [sourceClassroomId, sourceEnrollments.length]);

  const createYearMutation = useMutation({
    mutationFn: () =>
      academicApi.createYear({
        name: yearName,
        startDate: yearStart,
        endDate: yearEnd,
        active: yearActive,
      }),
    onSuccess: () => {
      toast.success('Academic year created');
      queryClient.invalidateQueries({queryKey: ['academic', 'years']});
      setYearModalOpen(false);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to create academic year').message),
  });

  const activateYearMutation = useMutation({
    mutationFn: (id: number) => academicApi.activateYear(id),
    onSuccess: () => {
      toast.success('Active academic year updated');
      queryClient.invalidateQueries({queryKey: ['academic', 'years']});
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to activate academic year').message),
  });

  const createPeriodMutation = useMutation({
    mutationFn: () =>
      academicApi.createPeriod({
        academicYear: periodYear,
        name: periodName,
        type: periodType,
        monthPrefix: periodType === 'MONTHLY' ? periodStart.slice(0, 7) : undefined,
        startDate: periodStart,
        endDate: periodEnd,
      }),
    onSuccess: () => {
      toast.success('Grading period added');
      queryClient.invalidateQueries({queryKey: ['academic', 'periods']});
      setPeriodModalOpen(false);
      setPeriodName('');
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to create grading period').message),
  });

  const lockMutation = useMutation({
    mutationFn: (arg: {id: number; attendanceLocked?: boolean; gradesLocked?: boolean}) =>
      academicApi.setPeriodLock(arg.id, {
        attendanceLocked: arg.attendanceLocked,
        gradesLocked: arg.gradesLocked,
      }),
    onSuccess: () => {
      toast.success('Period lock status updated');
      queryClient.invalidateQueries({queryKey: ['academic', 'periods']});
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to update lock status').message),
  });

  const rulesMutation = useMutation({
    mutationFn: () =>
      academicApi.updateGradingRules({
        scale: scaleDraft,
        passingPercent: passingDraft,
        primaryCompetencyLabels: competencyDraft
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      toast.success('Grading rules saved and letter grades recalculated');
      queryClient.invalidateQueries({queryKey: ['academic', 'grading-rules']});
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to update grading rules').message),
  });

  const promoteMutation = useMutation({
    mutationFn: () =>
      academicApi.promoteStudents({
        sourceClassroomId: Number(sourceClassroomId),
        targetClassroomId: graduateCohort ? undefined : Number(targetClassroomId),
        graduate: graduateCohort,
        studentIds: selectedStudentIds,
      }),
    onSuccess: (res) => {
      setPromotionReport(res);
      if (res.promotedCount > 0) {
        toast.success(
          graduateCohort
            ? `Graduated ${res.promotedCount} student(s)`
            : `Promoted ${res.promotedCount} student(s)`,
        );
        queryClient.invalidateQueries({queryKey: ['enrollments']});
        queryClient.invalidateQueries({queryKey: ['students']});
        queryClient.invalidateQueries({queryKey: ['classrooms']});
        queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      }
      if (res.errors.length > 0) {
        toast.warning(`${res.errors.length} student(s) could not be promoted`);
      }
    },
    onError: (err) => toast.error(parseApiError(err, 'Batch promotion failed').message),
  });

  const activeYear = years.find((y) => y.active)?.name || '2026-2027';
  const lockedPeriods = periods.filter((p) => p.attendanceLocked || p.gradesLocked).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
            Academic Configuration
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage academic years, term submission locks, A–F grading scales, and year-end student promotion.
          </p>
        </div>
        <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>Active Session: {activeYear}</span>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Active Academic Year',
            value: activeYear,
            icon: Calendar,
            cls: 'bg-indigo-50 text-indigo-600',
          },
          {
            label: 'Grading Periods',
            value: periods.length,
            icon: CheckCircle2,
            cls: 'bg-emerald-50 text-emerald-600',
          },
          {
            label: 'Locked Periods',
            value: lockedPeriods,
            icon: Lock,
            cls: 'bg-amber-50 text-amber-600',
          },
          {
            label: 'Passing Threshold',
            value: `${rules?.passingPercent ?? passingDraft}%`,
            icon: Scale,
            cls: 'bg-sky-50 text-sky-600',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-card"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <span className={cn('w-5 h-5 rounded-md flex items-center justify-center', stat.cls)}>
                  <Icon className="w-3 h-3" />
                </span>
                {stat.label}
              </div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-2">{stat.value}</p>
            </div>
          );
        })}
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            {id: 'periods' as const, label: 'Grading Periods & Locks'},
            {id: 'years' as const, label: 'Academic Years'},
            {id: 'rules' as const, label: 'Grading Rules & Scale'},
            {id: 'promotion' as const, label: 'Batch Student Promotion'},
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                section === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section 1: Grading Periods & Locking */}
      {section === 'periods' ? (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">
                  Grading Periods &amp; Submission Locks
                </h2>
                <p className="text-xs text-slate-500">
                  Locking a period prevents Teachers from modifying attendance or grades while Admins retain override authority.
                </p>
              </div>
            </div>
            <Button onClick={() => setPeriodModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              Add Period
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {periods.map((p) => (
              <div
                key={p.id}
                className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-slate-900">{p.name}</span>
                    <span className="text-xs text-slate-500">
                      · {p.academicYear} · {p.type.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {formatIsoDate(p.startDate)} – {formatIsoDate(p.endDate)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={lockMutation.isPending}
                    onClick={() =>
                      lockMutation.mutate({id: p.id, attendanceLocked: !p.attendanceLocked})
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      p.attendanceLocked
                        ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p.attendanceLocked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                    Attendance: {p.attendanceLocked ? 'Locked' : 'Open'}
                  </button>

                  <button
                    type="button"
                    disabled={lockMutation.isPending}
                    onClick={() => lockMutation.mutate({id: p.id, gradesLocked: !p.gradesLocked})}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      p.gradesLocked
                        ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p.gradesLocked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                    Grades: {p.gradesLocked ? 'Locked' : 'Open'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Section 2: Academic Years */}
      {section === 'years' ? (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">Academic Years</h2>
                <p className="text-xs text-slate-500">
                  Manage school calendar sessions and set the currently active academic year.
                </p>
              </div>
            </div>
            <Button onClick={() => setYearModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              New Academic Year
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {years.map((y) => (
              <div
                key={y.id}
                className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-slate-900 tabular-nums">{y.name}</span>
                    {y.active ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Active Year
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {formatIsoDate(y.startDate)} – {formatIsoDate(y.endDate)}
                  </p>
                </div>

                {!y.active ? (
                  <Button
                    variant="secondary"
                    onClick={() => activateYearMutation.mutate(y.id)}
                    isLoading={activateYearMutation.isPending}
                  >
                    Set Active
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Section 3: Grading Scale & Rules */}
      {section === 'rules' ? (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">
                  K–12 Grading Scale &amp; Competency Standards
                </h2>
                <p className="text-xs text-slate-500">
                  Configure percentage thresholds for A–F grades and Primary competency labels.
                </p>
              </div>
            </div>
            <Button onClick={() => rulesMutation.mutate()} isLoading={rulesMutation.isPending}>
              Save Rules
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">Letter Grade Thresholds (%)</h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {scaleDraft.map((band, idx) => (
                  <div
                    key={band.letter}
                    className="px-3.5 py-2.5 grid grid-cols-12 items-center gap-2 text-xs"
                  >
                    <span className="col-span-2 font-mono font-bold text-[#4F5DF5]">
                      {band.letter}
                    </span>
                    <div className="col-span-4">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={band.minPercent}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = {...band, minPercent: Number(e.target.value)};
                          setScaleDraft(next);
                        }}
                        className="w-full px-2 py-1 border border-slate-200 rounded font-mono tabular-nums"
                      />
                    </div>
                    <div className="col-span-6">
                      <input
                        type="text"
                        value={band.label}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = {...band, label: e.target.value};
                          setScaleDraft(next);
                        }}
                        className="w-full px-2 py-1 border border-slate-200 rounded"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <Input
                label="Minimum Passing Threshold (%)"
                type="number"
                min={1}
                max={95}
                value={passingDraft}
                onChange={(e) => setPassingDraft(Number(e.target.value))}
              />
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Primary Competency Rating Labels (comma-separated)
                </label>
                <textarea
                  rows={3}
                  value={competencyDraft}
                  onChange={(e) => setCompetencyDraft(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Section 4: Year-End Batch Student Promotion */}
      {section === 'promotion' ? (
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-5">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Year-End Batch Student Promotion
              </h2>
              <p className="text-xs text-slate-500">
                Promote passing cohorts to the next grade classroom or mark Grade 12 cohorts as Graduated while preserving enrollment history.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <Select
              label="Source Classroom"
              value={sourceClassroomId}
              onChange={(e) => setSourceClassroomId(e.target.value)}
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.academicYear})
                </option>
              ))}
            </Select>

            {!graduateCohort ? (
              <Select
                label="Target Classroom (Next Grade / Year)"
                value={targetClassroomId}
                onChange={(e) => setTargetClassroomId(e.target.value)}
              >
                <option value="">Select target classroom...</option>
                {classrooms
                  .filter((c) => String(c.id) !== sourceClassroomId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.academicYear}) — {c.studentCount ?? 0}/{c.capacity}
                    </option>
                  ))}
              </Select>
            ) : (
              <div className="text-xs text-slate-600 pb-2.5">
                Selected students will be marked <strong>Graduated</strong> and current enrollments{' '}
                <strong>Completed</strong>.
              </div>
            )}

            <label className="flex items-center gap-2 pb-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={graduateCohort}
                onChange={(e) => setGraduateCohort(e.target.checked)}
                className="rounded border-slate-300 text-[#4F5DF5]"
              />
              Mark cohort as Graduated (Grade 12 exit)
            </label>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                Enrolled Roster ({selectedStudentIds.length}/{activeSourceEnrollments.length} selected)
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStudentIds(activeSourceEnrollments.map((e) => e.studentId))
                  }
                  className="text-[#4F5DF5] font-medium hover:underline"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds([])}
                  className="text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              </div>
            </div>

            {activeSourceEnrollments.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                No active enrolled students in this source classroom.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {activeSourceEnrollments.map((enr) => {
                  const checked = selectedStudentIds.includes(enr.studentId);
                  return (
                    <label
                      key={enr.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedStudentIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== enr.studentId)
                                : [...prev, enr.studentId],
                            )
                          }
                          className="rounded border-slate-300 text-[#4F5DF5]"
                        />
                        <span className="font-mono text-slate-500">{enr.studentCode}</span>
                        <span className="font-medium text-slate-900">{enr.studentName}</span>
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        Enrolled {formatIsoDate(enr.enrolledDate)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {promotionReport ? (
            <div className="border border-slate-200 rounded-lg p-3.5 text-xs bg-slate-50 space-y-1">
              <p className="font-semibold text-slate-900">
                Processed {promotionReport.promotedCount} student(s).
              </p>
              {promotionReport.errors.map((err, i) => (
                <p key={i} className="text-red-700">
                  {err}
                </p>
              ))}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button
              onClick={() => promoteMutation.mutate()}
              isLoading={promoteMutation.isPending}
              disabled={
                selectedStudentIds.length === 0 || (!graduateCohort && !targetClassroomId)
              }
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              {graduateCohort ? 'Graduate Selected Students' : 'Promote Selected Students'}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Modals */}
      <Modal
        open={yearModalOpen}
        onClose={() => setYearModalOpen(false)}
        title="Create Academic Year"
      >
        <div className="space-y-4">
          <Input
            label="Academic Year Name"
            placeholder="2027-2028"
            value={yearName}
            onChange={(e) => setYearName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              value={yearStart}
              onChange={(e) => setYearStart(e.target.value)}
            />
            <Input
              label="End Date"
              type="date"
              value={yearEnd}
              onChange={(e) => setYearEnd(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={yearActive}
              onChange={(e) => setYearActive(e.target.checked)}
            />
            Activate immediately
          </label>
          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setYearModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => createYearMutation.mutate()} isLoading={createYearMutation.isPending}>
              Create Year
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={periodModalOpen}
        onClose={() => setPeriodModalOpen(false)}
        title="Add Grading Period"
      >
        <div className="space-y-4">
          <Input
            label="Period Name"
            placeholder="February 2027 Monthly"
            value={periodName}
            onChange={(e) => setPeriodName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Academic Year" value={periodYear} onChange={(e) => setPeriodYear(e.target.value)}>
              {years.map((y) => (
                <option key={y.id} value={y.name}>
                  {y.name}
                </option>
              ))}
            </Select>
            <Select
              label="Period Type"
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as typeof periodType)}
            >
              <option value="MONTHLY">Monthly</option>
              <option value="SEMESTER_1">Semester 1</option>
              <option value="SEMESTER_2">Semester 2</option>
              <option value="ANNUAL">Annual</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
            />
            <Input
              label="End Date"
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setPeriodModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createPeriodMutation.mutate()}
              isLoading={createPeriodMutation.isPending}
              disabled={!periodName.trim()}
            >
              Save Period
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
