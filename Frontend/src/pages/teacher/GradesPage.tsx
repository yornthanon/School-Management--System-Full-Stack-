import {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Award, Download, Save, Users} from 'lucide-react';
import {toast} from 'sonner';
import {teacherApi} from '@/src/api/teacher';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {
  calculateStudentAverage,
  computeLetterFromPercent,
  TEACHER_EXAM_TYPES,
  validateGradeScore,
} from '@/src/lib/teacherUtils';
import {cn, exportToCsv, todayIsoDate} from '@/src/lib/utils';

function letterColorClass(letterGrade: string): string {
  if (letterGrade.startsWith('A')) return 'text-emerald-700';
  if (letterGrade.startsWith('B')) return 'text-[#4F5DF5]';
  if (letterGrade.startsWith('C')) return 'text-amber-700';
  return 'text-red-700';
}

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
  const [term, setTerm] = useState<string>('Fall 2026');
  const [scoreInputs, setScoreInputs] = useState<Record<number, string>>({});
  const [remarkInputs, setRemarkInputs] = useState<Record<number, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    data: classes = [],
    isLoading: classesLoading,
    isError: classesError,
  } = useQuery({
    queryKey: ['teacher', 'classes'],
    queryFn: teacherApi.getClasses,
  });

  // Sync valid classroom selection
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

  const availableSubjects = useMemo(() => currentClass?.subjects || [], [currentClass]);

  // Sync valid subject selection within current classroom
  useEffect(() => {
    if (availableSubjects.length === 0) {
      setSelectedSubjectId('');
      return;
    }
    if (!availableSubjects.some((s) => String(s.subjectId) === selectedSubjectId)) {
      setSelectedSubjectId(String(availableSubjects[0].subjectId));
    }
  }, [availableSubjects, selectedSubjectId]);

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

  // If teacher has not manually switched examType and subject already has grades, default to its latest assessment
  useEffect(() => {
    if (examTypeTouched || subjectGrades.length === 0) return;
    const hasExactMatch = subjectGrades.some(
      (g) => g.assessmentName.trim().toLowerCase() === examType.trim().toLowerCase(),
    );
    if (!hasExactMatch && subjectGrades[0]?.assessmentName) {
      setExamType(subjectGrades[0].assessmentName);
    }
  }, [subjectGrades, examType, examTypeTouched]);

  // Populate inline cells for selected exam type whenever subjectGrades or examType changes
  useEffect(() => {
    const nextScores: Record<number, string> = {};
    const nextRemarks: Record<number, string> = {};
    const lowerExam = examType.trim().toLowerCase();

    for (const st of roster) {
      const match = subjectGrades.find(
        (g) =>
          g.studentId === st.id && g.assessmentName.trim().toLowerCase() === lowerExam,
      );
      nextScores[st.id] = match ? String(match.score) : '';
      nextRemarks[st.id] = match?.remarks || '';
    }
    setScoreInputs(nextScores);
    setRemarkInputs(nextRemarks);
    setFieldErrors({});
    setSaveError(null);
  }, [roster, subjectGrades, examType, numericClassroomId, numericSubjectId]);

  // Compute each student's overall average in this subject across all assessments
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
    mutationFn: (records: Array<{studentId: number; score: number; remarks?: string}>) =>
      teacherApi.saveGrades({
        classroomId: numericClassroomId!,
        subjectId: numericSubjectId!,
        assessmentName: examType,
        term,
        gradedDate: todayIsoDate(),
        records,
      }),
    onSuccess: (res) => {
      setSaveError(null);
      toast.success(`Saved ${res.records.length} grade(s) for ${examType}`);
      queryClient.invalidateQueries({queryKey: ['teacher', 'grades']});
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
    const payloadRecords: Array<{studentId: number; score: number; remarks?: string}> = [];

    for (const st of roster) {
      const raw = (scoreInputs[st.id] ?? '').trim();
      if (!raw) continue; // Allow skipping ungraded students in batch save
      const check = validateGradeScore(raw);
      if (!check.valid || check.value === null) {
        nextErrors[st.id] = check.error || 'Score must be 0–100';
      } else {
        payloadRecords.push({
          studentId: st.id,
          score: check.value,
          remarks: remarkInputs[st.id] || '',
        });
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSaveError('Please fix highlighted scores so every entry is between 0 and 100.');
      return;
    }

    if (payloadRecords.length === 0) {
      setSaveError('Enter at least one student score (0–100) before saving.');
      return;
    }

    setFieldErrors({});
    setSaveError(null);
    saveMutation.mutate(payloadRecords);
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

  const currentSubjectName =
    availableSubjects.find((s) => String(s.subjectId) === selectedSubjectId)?.subjectName ||
    'Subject';

  return (
    <div className="space-y-5">
      {classesError ? (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
          Unable to load your assigned classes and subjects.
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
                Enter scores (0–100) directly per student for {examType} and save all at once
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                      ExamType: examType,
                      Score: scoreInputs[st.id] || '',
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
              disabled={roster.length === 0 || !numericClassroomId || !numericSubjectId}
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
            <input
              id="grade-term"
              type="text"
              aria-label="Term"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="w-28 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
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
                  <th className="py-3 px-4">{examType} Score (0–100)</th>
                  <th className="py-3 px-4">Letter</th>
                  <th className="py-3 px-4">Remarks</th>
                  <th className="py-3 px-5 text-right">Subject Average</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {roster.map((st) => {
                  const rawScore = scoreInputs[st.id] ?? '';
                  const check = rawScore.trim() ? validateGradeScore(rawScore) : null;
                  const letter =
                    check?.valid && check.value !== null
                      ? computeLetterFromPercent(check.value, 100)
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
                        <div className="w-32">
                          <input
                            type="number"
                            min={0}
                            max={100}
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
                            placeholder="0 - 100"
                            className={cn(
                              'w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]',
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
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          aria-label={`Remarks for ${st.fullName}`}
                          value={remarkInputs[st.id] ?? ''}
                          onChange={(e) =>
                            setRemarkInputs((prev) => ({...prev, [st.id]: e.target.value}))
                          }
                          placeholder="Optional remarks..."
                          className="w-full min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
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
    </div>
  );
}
