import {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Award, Download, Lock, Save, Upload, Users} from 'lucide-react';
import {toast} from 'sonner';
import {academicApi} from '@/src/api/academic';
import {teacherApi} from '@/src/api/teacher';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Modal} from '@/src/components/ui/Modal';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {
  calculateStudentAverage,
  computeLetterFromPercent,
  TEACHER_EXAM_TYPES,
  validateGradeScore,
} from '@/src/lib/teacherUtils';
import {cn, exportToCsv, parseCsvRows, todayIsoDate} from '@/src/lib/utils';

function letterColorClass(letterGrade: string): string {
  if (letterGrade.startsWith('A')) return 'text-emerald-700';
  if (letterGrade.startsWith('B')) return 'text-[#4F5DF5]';
  if (letterGrade.startsWith('C')) return 'text-amber-700';
  return 'text-red-700';
}

const TERM_OPTIONS = ['Semester 1', 'Semester 2', 'Annual'];
const CONDUCT_OPTIONS = ['Excellent', 'Good', 'Satisfactory', 'Needs Improvement'];

export function GradesPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedClassroomId, setSelectedClassroomId] = useState(
    searchParams.get('classroomId') || '',
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    searchParams.get('subjectId') || '',
  );
  const [examType, setExamType] = useState<string>('Midterm');
  const [examTypeTouched, setExamTypeTouched] = useState(false);
  const [term, setTerm] = useState<string>('Semester 1');
  const [scoreInputs, setScoreInputs] = useState<Record<number, string>>({});
  const [competencyInputs, setCompetencyInputs] = useState<Record<number, string>>({});
  const [conductInputs, setConductInputs] = useState<Record<number, string>>({});
  const [remarkInputs, setRemarkInputs] = useState<Record<number, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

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

  const {data: gradingRules} = useQuery({
    queryKey: ['academic', 'grading-rules'],
    queryFn: academicApi.getGradingRules,
  });

  useEffect(() => {
    if (classes.length === 0) return;
    if (!classes.some((c) => String(c.classroomId) === selectedClassroomId)) {
      setSelectedClassroomId(String(classes[0].classroomId));
    }
  }, [classes, selectedClassroomId]);

  const currentClass = useMemo(
    () => classes.find((c) => String(c.classroomId) === selectedClassroomId) || null,
    [classes, selectedClassroomId],
  );

  const isPrimaryClass = currentClass?.educationLevel === 'PRIMARY';
  const availableSubjects = useMemo(() => currentClass?.subjects || [], [currentClass]);

  useEffect(() => {
    if (availableSubjects.length === 0) {
      setSelectedSubjectId('');
      return;
    }
    if (!availableSubjects.some((s) => String(s.subjectId) === selectedSubjectId)) {
      setSelectedSubjectId(String(availableSubjects[0].subjectId));
    }
  }, [availableSubjects, selectedSubjectId]);

  const currentSubject = useMemo(
    () => availableSubjects.find((s) => String(s.subjectId) === selectedSubjectId) || null,
    [availableSubjects, selectedSubjectId],
  );

  const subjectMax = currentSubject?.maxScore && currentSubject.maxScore > 0 ? currentSubject.maxScore : 100;
  const currentSubjectName = currentSubject?.subjectName || 'Subject';

  const numericClassroomId = selectedClassroomId ? Number(selectedClassroomId) : null;
  const numericSubjectId = selectedSubjectId ? Number(selectedSubjectId) : null;

  const {data: roster = [], isLoading: rosterLoading} = useQuery({
    queryKey: ['teacher', 'class-students', numericClassroomId],
    queryFn: () => teacherApi.getClassStudents(numericClassroomId!),
    enabled: numericClassroomId !== null,
  });

  const {data: subjectGrades = [], isLoading: gradesLoading} = useQuery({
    queryKey: ['teacher', 'grades', numericClassroomId, numericSubjectId],
    queryFn: () =>
      teacherApi.getGrades({
        classroomId: numericClassroomId!,
        subjectId: numericSubjectId!,
      }),
    enabled: numericClassroomId !== null && numericSubjectId !== null,
  });

  const lockedPeriod = useMemo(() => {
    const cleanTerm = term.trim().toLowerCase();
    return (
      gradingPeriods.find((p) => {
        if (!p.gradesLocked) return false;
        if (cleanTerm === 'semester 1' && p.type === 'SEMESTER_1') return true;
        if (cleanTerm === 'semester 2' && p.type === 'SEMESTER_2') return true;
        if (cleanTerm === 'annual' && p.type === 'ANNUAL') return true;
        return p.name.toLowerCase() === cleanTerm;
      }) || null
    );
  }, [gradingPeriods, term]);

  const examTypeOptions = useMemo(() => {
    const merged: string[] = [...TEACHER_EXAM_TYPES];
    const seen = new Set(merged.map((t) => t.toLowerCase()));
    for (const g of subjectGrades) {
      const name = g.assessmentName?.trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        merged.push(name);
      }
    }
    return merged;
  }, [subjectGrades]);

  useEffect(() => {
    if (examTypeTouched || subjectGrades.length === 0) return;
    const hasExactMatch = subjectGrades.some(
      (g) => g.assessmentName.trim().toLowerCase() === examType.trim().toLowerCase(),
    );
    if (!hasExactMatch && subjectGrades[0]?.assessmentName) {
      setExamType(subjectGrades[0].assessmentName);
    }
  }, [subjectGrades, examType, examTypeTouched]);

  useEffect(() => {
    const nextScores: Record<number, string> = {};
    const nextCompetency: Record<number, string> = {};
    const nextConduct: Record<number, string> = {};
    const nextRemarks: Record<number, string> = {};
    const lowerExam = examType.trim().toLowerCase();
    const lowerTerm = term.trim().toLowerCase();

    for (const st of roster) {
      const match =
        subjectGrades.find(
          (g) =>
            g.studentId === st.id &&
            g.assessmentName.trim().toLowerCase() === lowerExam &&
            g.term.trim().toLowerCase() === lowerTerm,
        ) ||
        subjectGrades.find(
          (g) => g.studentId === st.id && g.assessmentName.trim().toLowerCase() === lowerExam,
        );
      nextScores[st.id] = match ? String(match.score) : '';
      nextCompetency[st.id] = match?.competencyRating || '';
      nextConduct[st.id] = match?.conductRating || '';
      nextRemarks[st.id] = match?.remarks || '';
    }
    setScoreInputs(nextScores);
    setCompetencyInputs(nextCompetency);
    setConductInputs(nextConduct);
    setRemarkInputs(nextRemarks);
    setFieldErrors({});
    setSaveError(null);
  }, [roster, subjectGrades, examType, term, numericClassroomId, numericSubjectId]);

  const studentAverages = useMemo(() => {
    const map = new Map<number, {average: number | null; count: number}>();
    for (const st of roster) {
      const scores = subjectGrades
        .filter((g) => g.studentId === st.id)
        .map((g) => (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : g.score));
      map.set(st.id, {
        average: calculateStudentAverage(scores),
        count: scores.length,
      });
    }
    return map;
  }, [roster, subjectGrades]);

  const saveMutation = useMutation({
    mutationFn: (
      records: Array<{
        studentId: number;
        score: number;
        competencyRating?: string;
        conductRating?: string;
        remarks?: string;
      }>,
    ) =>
      teacherApi.saveGrades({
        classroomId: numericClassroomId!,
        subjectId: numericSubjectId!,
        assessmentName: examType,
        term,
        periodId: lockedPeriod?.id,
        gradedDate: todayIsoDate(),
        records,
      }),
    onSuccess: (res) => {
      setSaveError(null);
      toast.success(`Saved ${res.records.length} grade(s) for ${examType}`);
      queryClient.invalidateQueries({queryKey: ['teacher', 'grades']});
      queryClient.invalidateQueries({queryKey: ['teacher', 'homeroom']});
      queryClient.invalidateQueries({queryKey: ['grades']});
    },
    onError: (err) => {
      const parsed = parseApiError(err, 'Failed to save grades');
      const msg = Object.values(parsed.details)[0] || parsed.message;
      setSaveError(msg);
      toast.error(msg);
    },
  });

  const handleSaveAll = () => {
    const nextErrors: Record<number, string> = {};
    const payloadRecords: Array<{
      studentId: number;
      score: number;
      competencyRating?: string;
      conductRating?: string;
      remarks?: string;
    }> = [];

    for (const st of roster) {
      const raw = (scoreInputs[st.id] ?? '').trim();
      if (!raw) continue;
      const check = validateGradeScore(raw, subjectMax);
      if (!check.valid || check.value === null) {
        nextErrors[st.id] = check.error || `Score must be 0–${subjectMax}`;
      } else {
        payloadRecords.push({
          studentId: st.id,
          score: check.value,
          competencyRating: competencyInputs[st.id] || undefined,
          conductRating: conductInputs[st.id] || undefined,
          remarks: remarkInputs[st.id] || '',
        });
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSaveError(`Please fix highlighted scores so every entry is between 0 and ${subjectMax}.`);
      return;
    }

    if (payloadRecords.length === 0) {
      setSaveError(`Enter at least one student score (0–${subjectMax}) before saving.`);
      return;
    }

    setFieldErrors({});
    setSaveError(null);
    saveMutation.mutate(payloadRecords);
  };

  const handleApplyCsvImport = () => {
    const rows = parseCsvRows(csvText);
    if (rows.length === 0) {
      toast.error('No valid CSV rows found. Include header: studentCode,score,remarks');
      return;
    }
    const byCode = new Map(roster.map((st) => [st.studentCode.toLowerCase(), st]));
    let applied = 0;
    const nextScores = {...scoreInputs};
    const nextRemarks = {...remarkInputs};
    for (const row of rows) {
      const code = (row.studentCode || row.ID || row.code || '').trim().toLowerCase();
      const scoreVal = (row.score || row.Score || '').trim();
      const remarkVal = (row.remarks || row.Remarks || '').trim();
      const st = byCode.get(code);
      if (st && scoreVal) {
        nextScores[st.id] = scoreVal;
        if (remarkVal) nextRemarks[st.id] = remarkVal;
        applied += 1;
      }
    }
    setScoreInputs(nextScores);
    setRemarkInputs(nextRemarks);
    setCsvModalOpen(false);
    setCsvText('');
    toast.success(`Loaded ${applied} score(s) into draft. Review and click Save All Grades.`);
  };

  const handleClassroomSelect = (val: string) => {
    setSelectedClassroomId(val);
    setExamTypeTouched(false);
    setExamType('Midterm');
    const next = new URLSearchParams(searchParams);
    if (val) next.set('classroomId', val);
    else next.delete('classroomId');
    next.delete('subjectId');
    setSearchParams(next, {replace: true});
  };

  const handleSubjectSelect = (val: string) => {
    setSelectedSubjectId(val);
    setExamTypeTouched(false);
    setExamType('Midterm');
    const next = new URLSearchParams(searchParams);
    if (selectedClassroomId) next.set('classroomId', selectedClassroomId);
    if (val) next.set('subjectId', val);
    else next.delete('subjectId');
    setSearchParams(next, {replace: true});
  };

  const competencyChoices = gradingRules?.primaryCompetencyLabels || [
    'Exceeding',
    'Meeting',
    'Developing',
    'Beginning',
  ];

  return (
    <div className="space-y-5">
      {classesError ? (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
          Unable to load your assigned classes and subjects.
        </div>
      ) : null}

      {lockedPeriod ? (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900"
        >
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Gradebook for <strong>{lockedPeriod.name}</strong> is locked by administration. Score edits are disabled for this term.
          </span>
        </div>
      ) : null}

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Gradebook — {currentClass?.classroomName || 'Select Class'} · {currentSubjectName}
              </h2>
              <p className="text-xs text-slate-500">
                Enter scores (0–{subjectMax}) for {examType} ({term})
                {currentSubject?.weight ? ` · Weight ${currentSubject.weight}x` : ''}
                {isPrimaryClass ? ' · Primary Competency & Conduct enabled' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={roster.length === 0 || Boolean(lockedPeriod)}
              onClick={() => setCsvModalOpen(true)}
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={roster.length === 0}
              onClick={() =>
                exportToCsv(
                  `grades-${currentClass?.classroomName || 'class'}-${currentSubjectName}-${examType}.csv`,
                  roster.map((st) => {
                    const avg = studentAverages.get(st.id)?.average;
                    return {
                      ID: st.studentCode,
                      Student: st.fullName,
                      Term: term,
                      ExamType: examType,
                      Score: scoreInputs[st.id] || '',
                      MaxScore: subjectMax,
                      Remarks: remarkInputs[st.id] || '',
                      Average: avg !== null && avg !== undefined ? `${avg}%` : '-',
                    };
                  }),
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>

            <Button
              disabled={roster.length === 0 || !numericClassroomId || !numericSubjectId || Boolean(lockedPeriod)}
              isLoading={saveMutation.isPending}
              onClick={handleSaveAll}
            >
              <Save className="w-3.5 h-3.5" />
              {saveMutation.isPending ? 'Saving...' : 'Save All Grades'}
            </Button>
          </div>
        </div>

        {/* Selectors */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center gap-3 bg-[#FAFBFC]">
          <div className="flex items-center gap-2">
            <label htmlFor="grade-classroom" className="text-xs font-medium text-slate-600">
              Classroom
            </label>
            <select
              id="grade-classroom"
              aria-label="Select classroom"
              value={selectedClassroomId}
              onChange={(e) => handleClassroomSelect(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              {classes.map((c) => (
                <option key={c.classroomId} value={c.classroomId}>
                  {c.classroomName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="grade-subject" className="text-xs font-medium text-slate-600">
              Subject
            </label>
            <select
              id="grade-subject"
              aria-label="Select subject"
              value={selectedSubjectId}
              onChange={(e) => handleSubjectSelect(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              {availableSubjects.map((s) => (
                <option key={s.subjectId} value={s.subjectId}>
                  {s.subjectCode} — {s.subjectName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="grade-exam" className="text-xs font-medium text-slate-600">
              Exam Type
            </label>
            <select
              id="grade-exam"
              aria-label="Select exam type"
              value={examType}
              onChange={(e) => {
                setExamTypeTouched(true);
                setExamType(e.target.value);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              {examTypeOptions.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="grade-term" className="text-xs font-medium text-slate-600">
              Term
            </label>
            <select
              id="grade-term"
              aria-label="Term"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              {TERM_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {saveError ? (
          <div
            role="alert"
            className="mx-5 mt-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
          >
            {saveError}
          </div>
        ) : null}

        {classesLoading || rosterLoading || gradesLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : classes.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No assigned teaching subjects"
            description="Once an administrator assigns you to teach a subject in a classroom, you can record grades here."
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
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">ID</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">
                    {examType} Score (0–{subjectMax})
                  </th>
                  <th className="py-3 px-4">Letter</th>
                  {isPrimaryClass ? (
                    <>
                      <th className="py-3 px-4">Competency</th>
                      <th className="py-3 px-4">Conduct</th>
                    </>
                  ) : null}
                  <th className="py-3 px-4">Remarks</th>
                  <th className="py-3 px-5 text-right">Subject Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {roster.map((st) => {
                  const rawScore = scoreInputs[st.id] ?? '';
                  const check = rawScore.trim() ? validateGradeScore(rawScore, subjectMax) : null;
                  const letter =
                    check?.valid && check.value !== null
                      ? computeLetterFromPercent(check.value, subjectMax, gradingRules?.scale)
                      : '-';
                  const err = fieldErrors[st.id];
                  const avgInfo = studentAverages.get(st.id);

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
                        <div className="w-28">
                          <input
                            type="number"
                            disabled={Boolean(lockedPeriod)}
                            min={0}
                            max={subjectMax}
                            step="0.5"
                            aria-label={`${examType} score for ${st.fullName}`}
                            value={rawScore}
                            onChange={(e) => {
                              const val = e.target.value;
                              setScoreInputs((prev) => ({...prev, [st.id]: val}));
                              if (fieldErrors[st.id]) {
                                setFieldErrors((prev) => {
                                  const copy = {...prev};
                                  delete copy[st.id];
                                  return copy;
                                });
                              }
                            }}
                            placeholder={`0 - ${subjectMax}`}
                            className={cn(
                              'w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5] disabled:bg-slate-50',
                              err ? 'border-red-400 bg-red-50/40' : 'border-slate-200 bg-white',
                            )}
                          />
                          {err ? <p className="mt-1 text-[11px] text-red-600">{err}</p> : null}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {letter === '-' ? (
                          <span className="text-xs text-slate-400">-</span>
                        ) : (
                          <span
                            className={cn(
                              'text-xs font-semibold tabular-nums',
                              letterColorClass(letter),
                            )}
                          >
                            {letter}
                          </span>
                        )}
                      </td>
                      {isPrimaryClass ? (
                        <>
                          <td className="py-3 px-4">
                            <select
                              disabled={Boolean(lockedPeriod)}
                              aria-label={`Competency for ${st.fullName}`}
                              value={competencyInputs[st.id] ?? ''}
                              onChange={(e) =>
                                setCompetencyInputs((prev) => ({
                                  ...prev,
                                  [st.id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
                            >
                              <option value="">Select...</option>
                              {competencyChoices.map((label) => (
                                <option key={label} value={label}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              disabled={Boolean(lockedPeriod)}
                              aria-label={`Conduct for ${st.fullName}`}
                              value={conductInputs[st.id] ?? ''}
                              onChange={(e) =>
                                setConductInputs((prev) => ({
                                  ...prev,
                                  [st.id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
                            >
                              <option value="">Select...</option>
                              {CONDUCT_OPTIONS.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                        </>
                      ) : null}
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={Boolean(lockedPeriod)}
                          aria-label={`Remarks for ${st.fullName}`}
                          value={remarkInputs[st.id] ?? ''}
                          onChange={(e) =>
                            setRemarkInputs((prev) => ({...prev, [st.id]: e.target.value}))
                          }
                          placeholder="Optional remarks..."
                          className="w-full min-w-[150px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5] disabled:bg-slate-50"
                        />
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {avgInfo && avgInfo.average !== null ? (
                          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {avgInfo.average}%{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              ({avgInfo.count})
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">No grades</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="Import Scores from CSV"
        description={`Paste CSV rows with columns: studentCode,score,remarks (0–${subjectMax})`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Loaded scores populate the draft table for review before saving.
            </span>
            <button
              type="button"
              onClick={() =>
                setCsvText(
                  [
                    'studentCode,score,remarks',
                    ...roster
                      .slice(0, 5)
                      .map((st) => `${st.studentCode},${Math.round(subjectMax * 0.85)},Good effort`),
                  ].join('\n'),
                )
              }
              className="text-xs font-medium text-[#4F5DF5] hover:underline whitespace-nowrap shrink-0"
            >
              Fill sample from roster
            </button>
          </div>
          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'studentCode,score,remarks\nS101,88,Strong work'}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCsvModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleApplyCsvImport}>
              Load into Draft
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
