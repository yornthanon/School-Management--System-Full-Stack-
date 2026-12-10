import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  CheckCircle2,
  FileText,
  GraduationCap,
  Printer,
  RotateCcw,
} from 'lucide-react';
import {studentApi} from '@/src/api/student';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {StatCard} from '@/src/components/ui/StatCard';
import {StatusText} from '@/src/components/ui/StatusText';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {
  computeOverallAverageAcrossSubjects,
  computeSubjectAverages,
  filterStudentGrades,
  matchesExamTypeFilter,
  STUDENT_EXAM_TYPE_FILTERS,
} from '@/src/lib/studentUtils';
import {
  cn,
  formatEducationLevelLabel,
  formatIsoDate,
  formatStreamLabel,
} from '@/src/lib/utils';
import type {Grade} from '@/src/types';

function letterColorClass(letterGrade: string): string {
  if (letterGrade.startsWith('A')) return 'text-emerald-700';
  if (letterGrade.startsWith('B')) return 'text-[#4F5DF5]';
  if (letterGrade.startsWith('C')) return 'text-amber-700';
  return 'text-red-700';
}

export function MyGradesPage() {
  const [subjectFilter, setSubjectFilter] = useState<string>('');
  const [examFilter, setExamFilter] = useState<string>('');
  const [termFilter, setTermFilter] = useState<string>('ALL');
  const [showReportCard, setShowReportCard] = useState(false);

  const {
    data: allGrades = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['student', 'grades'],
    queryFn: studentApi.getMyGrades,
  });

  const {data: profile} = useQuery({
    queryKey: ['student', 'me'],
    queryFn: studentApi.getMe,
  });

  const {data: reportCard, isLoading: reportLoading} = useQuery({
    queryKey: ['student', 'report-card', termFilter],
    queryFn: () => studentApi.getMyReportCard({term: termFilter}),
  });

  const termFilteredGrades = useMemo(() => {
    if (termFilter === 'ALL') return allGrades;
    return allGrades.filter((g) => g.term.toLowerCase() === termFilter.toLowerCase());
  }, [allGrades, termFilter]);

  const subjectAverages = useMemo(
    () => computeSubjectAverages(termFilteredGrades),
    [termFilteredGrades],
  );
  const overall = useMemo(
    () => computeOverallAverageAcrossSubjects(termFilteredGrades),
    [termFilteredGrades],
  );

  const subjectOptions = useMemo(() => {
    const map = new Map<number, {id: number; code: string; name: string}>();
    for (const g of allGrades) {
      if (!map.has(g.subjectId)) {
        map.set(g.subjectId, {
          id: g.subjectId,
          code: g.subjectCode || '',
          name: g.subjectName || `Subject #${g.subjectId}`,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [allGrades]);

  const examOptions = useMemo(() => {
    const base: string[] = [...STUDENT_EXAM_TYPE_FILTERS];
    for (const g of allGrades) {
      const name = g.assessmentName?.trim();
      if (!name) continue;
      const coveredByStandard = STUDENT_EXAM_TYPE_FILTERS.some((std) =>
        matchesExamTypeFilter(name, std),
      );
      if (!coveredByStandard && !base.some((x) => x.toLowerCase() === name.toLowerCase())) {
        base.push(name);
      }
    }
    return base;
  }, [allGrades]);

  const filteredGrades = useMemo(
    () =>
      filterStudentGrades(termFilteredGrades, {
        subjectId: subjectFilter,
        examType: examFilter,
      }),
    [termFilteredGrades, subjectFilter, examFilter],
  );

  const hasActiveFilters = Boolean(subjectFilter || examFilter || termFilter !== 'ALL');
  const resetFilters = () => {
    setSubjectFilter('');
    setExamFilter('');
    setTermFilter('ALL');
  };

  const columns: TableColumn<Grade>[] = [
    {
      key: 'subjectName',
      header: 'Subject',
      render: (g) => (
        <div>
          <div className="font-medium text-slate-900">{g.subjectName || '-'}</div>
          {g.subjectCode ? (
            <div className="font-mono text-[11px] text-slate-400">{g.subjectCode}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'assessmentName',
      header: 'Exam Type',
      render: (g) => (
        <div>
          <div className="text-slate-900">{g.assessmentName}</div>
          {g.competencyRating ? (
            <div className="text-[11px] text-[#4F5DF5]">Competency: {g.competencyRating}</div>
          ) : null}
          {g.remarks ? <div className="text-xs text-slate-500">{g.remarks}</div> : null}
        </div>
      ),
    },
    {
      key: 'term',
      header: 'Term',
      cellClassName: 'text-slate-600 whitespace-nowrap',
      render: (g) => g.term,
    },
    {
      key: 'score',
      header: 'Score',
      cellClassName: 'font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap',
      render: (g) => `${g.score} / ${g.maxScore}`,
    },
    {
      key: 'letterGrade',
      header: 'Grade',
      render: (g) => (
        <span className={cn('font-semibold text-xs tabular-nums', letterColorClass(g.letterGrade))}>
          {g.letterGrade}
        </span>
      ),
    },
    {
      key: 'subjectAverage',
      header: 'Subject Average',
      cellClassName: 'font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap',
      render: (g) => {
        const info = subjectAverages.get(g.subjectId);
        return info ? (
          <span>
            {info.average}%{' '}
            <span className="text-[11px] font-normal text-slate-400">({info.count})</span>
          </span>
        ) : (
          '-'
        );
      },
    },
    {
      key: 'gradedDate',
      header: 'Date',
      cellClassName: 'text-slate-500 tabular-nums whitespace-nowrap',
      render: (g) => formatIsoDate(g.gradedDate),
    },
  ];

  return (
    <div className="space-y-6">
      {isError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700 print:hidden"
        >
          Unable to load your grades right now.
        </div>
      ) : null}

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-4 gap-4 print:hidden">
        <StatCard
          title="Weighted Average"
          value={
            reportCard?.summary.weightedAverage !== null &&
            reportCard?.summary.weightedAverage !== undefined
              ? `${reportCard.summary.weightedAverage}%`
              : overall.overallAverage !== null
                ? `${overall.overallAverage}%`
                : '-'
          }
          icon={Award}
          delta={reportCard?.summary.letterGrade && reportCard.summary.letterGrade !== '-' ? `Grade ${reportCard.summary.letterGrade}` : undefined}
          deltaTone={
            (reportCard?.summary.weightedAverage ?? overall.overallAverage ?? 0) >= 75
              ? 'positive'
              : 'neutral'
          }
          context={termFilter === 'ALL' ? 'across all terms' : `in ${termFilter}`}
        />
        <StatCard
          title="Class Rank"
          value={
            reportCard?.summary.classRank
              ? `#${reportCard.summary.classRank}`
              : '-'
          }
          icon={GraduationCap}
          context={
            reportCard?.summary.classSize
              ? `of ${reportCard.summary.classSize} students`
              : 'current homeroom'
          }
        />
        <StatCard
          title="Subjects Graded"
          value={overall.subjectCount}
          icon={BookOpen}
          context={profile?.classroomName ? `enrolled in ${profile.classroomName}` : 'enrolled subjects'}
        />
        <StatCard
          title="Assessments Recorded"
          value={overall.assessmentCount}
          icon={CheckCircle2}
          context="total graded items"
        />
      </section>

      {/* Printable Official Report Card View */}
      {showReportCard ? (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden print:border-0 print:rounded-none">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">
                  Official Student Report Card
                </h2>
                <p className="text-xs text-slate-500">
                  Print or save as PDF for official parent/guardian distribution
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Report card term"
                value={termFilter}
                onChange={(e) => setTermFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
              >
                <option value="ALL">Full Year (All Terms)</option>
                <option value="Semester 1">Semester 1</option>
                <option value="Semester 2">Semester 2</option>
              </select>
              <Button variant="secondary" size="sm" onClick={() => setShowReportCard(false)}>
                Back to Gradebook
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </Button>
            </div>
          </div>

          {reportLoading || !reportCard ? (
            <TableSkeleton rows={6} cols={6} />
          ) : (
            <div className="p-6 sm:p-8 space-y-6">
              {/* Official Document Header */}
              <div className="border-b-2 border-slate-900 pb-4 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#4F5DF5]">
                    Official Academic Transcript
                  </p>
                  <h3 className="font-display font-bold text-xl text-slate-900 mt-0.5">
                    K–12 Student Report Card
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {reportCard.classroom
                      ? `${reportCard.classroom.academicYear} · ${formatEducationLevelLabel(reportCard.classroom.educationLevel)} · ${formatStreamLabel(reportCard.classroom.stream)}`
                      : 'Academic Record'}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-600 tabular-nums">
                  <div className="font-semibold text-slate-900">
                    Term: {reportCard.term === 'ALL' ? 'Full Academic Year' : reportCard.term}
                  </div>
                  <div className="mt-0.5">Issued: {formatIsoDate(reportCard.generatedAt)}</div>
                </div>
              </div>

              {/* Student & Classroom Metadata */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-[#F8F9FB] p-4 rounded-xl border border-slate-200/70">
                <div>
                  <dt className="text-slate-500">Student Name</dt>
                  <dd className="mt-1 font-semibold text-slate-900">{reportCard.student.fullName}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Student ID</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    {reportCard.student.studentCode}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Classroom / Grade</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {reportCard.classroom?.name || `Grade ${reportCard.student.gradeLevel}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Homeroom Teacher</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {reportCard.classroom?.homeroomTeacherName || 'Unassigned'}
                  </dd>
                </div>
              </dl>

              {/* Subject Breakdown */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Code</th>
                      <th className="py-2.5 px-4">Subject</th>
                      <th className="py-2.5 px-3 text-right">Weight</th>
                      <th className="py-2.5 px-3 text-right">Average</th>
                      <th className="py-2.5 px-3 text-right">Weighted Pts</th>
                      <th className="py-2.5 px-3 text-center">Grade</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportCard.subjects.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-400">
                          No subject grades recorded for this term.
                        </td>
                      </tr>
                    ) : (
                      reportCard.subjects.map((sub) => (
                        <tr key={sub.subjectId}>
                          <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums">
                            {sub.subjectCode}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-slate-900">{sub.subjectName}</div>
                            {sub.competencyRating ? (
                              <div className="text-[11px] text-[#4F5DF5]">
                                Competency: {sub.competencyRating}
                              </div>
                            ) : null}
                            {sub.teacherRemark ? (
                              <div className="text-[11px] text-slate-500">{sub.teacherRemark}</div>
                            ) : null}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {sub.weight}x
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                            {sub.average}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {sub.weightedPoints}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={cn(
                                'font-semibold tabular-nums',
                                letterColorClass(sub.letterGrade),
                              )}
                            >
                              {sub.letterGrade}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusText status={sub.passed ? 'ACTIVE' : 'ABSENT'} label={sub.passed ? 'Passed' : 'Below Pass'} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Overall Standing, Attendance & Homeroom Remark */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Academic Standing
                  </div>
                  <div className="text-lg font-display font-bold text-slate-900 tabular-nums">
                    {reportCard.summary.weightedAverage !== null
                      ? `${reportCard.summary.weightedAverage}% (${reportCard.summary.letterGrade})`
                      : '-'}
                  </div>
                  <div className="text-slate-600 tabular-nums">
                    Class Rank:{' '}
                    <strong>
                      {reportCard.summary.classRank
                        ? `#${reportCard.summary.classRank} of ${reportCard.summary.classSize}`
                        : 'Pending'}
                    </strong>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Attendance Summary
                  </div>
                  <div className="text-lg font-display font-bold text-slate-900 tabular-nums">
                    {reportCard.attendance.attendanceRate}%
                  </div>
                  <div className="text-slate-600 tabular-nums">
                    Present {reportCard.attendance.present} · Late {reportCard.attendance.late} · Absent{' '}
                    {reportCard.attendance.absent} · Excused {reportCard.attendance.excused}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Homeroom Conduct &amp; Remarks
                  </div>
                  <div className="font-semibold text-slate-900">
                    Conduct: {reportCard.homeroomFeedback?.conduct || 'GOOD'}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {reportCard.homeroomFeedback?.remark ||
                      'Consistent classroom participation and satisfactory academic conduct.'}
                  </p>
                </div>
              </div>

              {/* Signature Block */}
              <div className="pt-6 grid grid-cols-2 gap-8 text-xs text-slate-500">
                <div className="border-t border-slate-300 pt-2">
                  Homeroom Teacher Signature ({reportCard.classroom?.homeroomTeacherName || 'Faculty'})
                </div>
                <div className="border-t border-slate-300 pt-2 text-right">
                  Principal / Academic Office Stamp
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Assessment Breakdown Table */
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">My Grades</h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  Showing {filteredGrades.length} of {allGrades.length}{' '}
                  {allGrades.length === 1 ? 'assessment' : 'assessments'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <label htmlFor="filter-term" className="text-xs font-medium text-slate-600">
                  Term
                </label>
                <select
                  id="filter-term"
                  aria-label="Filter by term"
                  value={termFilter}
                  onChange={(e) => setTermFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                >
                  <option value="ALL">All Terms</option>
                  <option value="Semester 1">Semester 1</option>
                  <option value="Semester 2">Semester 2</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="filter-subject" className="text-xs font-medium text-slate-600">
                  Subject
                </label>
                <select
                  id="filter-subject"
                  aria-label="Filter by subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                >
                  <option value="">All Subjects</option>
                  {subjectOptions.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code ? `${sub.code} — ${sub.name}` : sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="filter-exam" className="text-xs font-medium text-slate-600">
                  Exam Type
                </label>
                <select
                  id="filter-exam"
                  aria-label="Filter by exam type"
                  value={examFilter}
                  onChange={(e) => setExamFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                >
                  <option value="">All Exam Types</option>
                  {examOptions.map((exam) => (
                    <option key={exam} value={exam}>
                      {exam}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </Button>
              ) : null}

              <Button size="sm" onClick={() => setShowReportCard(true)}>
                <FileText className="w-3.5 h-3.5" />
                Official Report Card
              </Button>
            </div>
          </div>

          {isLoading ? (
            <TableSkeleton rows={5} cols={7} />
          ) : allGrades.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No grades recorded yet"
              description="Your exam scores and subject averages will appear here once your teachers publish grades."
            />
          ) : filteredGrades.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No matching grades"
              description="No grades match your selected term, subject, or exam type filter."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          ) : (
            <Table data={filteredGrades} columns={columns} keyExtractor={(g) => g.id} />
          )}
        </div>
      )}
    </div>
  );
}
