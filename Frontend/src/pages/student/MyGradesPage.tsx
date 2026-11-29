import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Award, BookOpen, CheckCircle2, RotateCcw} from 'lucide-react';
import {studentApi} from '@/src/api/student';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {StatCard} from '@/src/components/ui/StatCard';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {
  computeOverallAverageAcrossSubjects,
  computeSubjectAverages,
  filterStudentGrades,
  matchesExamTypeFilter,
  STUDENT_EXAM_TYPE_FILTERS,
} from '@/src/lib/studentUtils';
import {cn, formatIsoDate} from '@/src/lib/utils';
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

  const subjectAverages = useMemo(() => computeSubjectAverages(allGrades), [allGrades]);
  const overall = useMemo(() => computeOverallAverageAcrossSubjects(allGrades), [allGrades]);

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
      filterStudentGrades(allGrades, {
        subjectId: subjectFilter,
        examType: examFilter,
      }),
    [allGrades, subjectFilter, examFilter],
  );

  const hasActiveFilters = Boolean(subjectFilter || examFilter);
  const resetFilters = () => {
    setSubjectFilter('');
    setExamFilter('');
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
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700"
        >
          Unable to load your grades right now.
        </div>
      ) : null}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Overall Average"
          value={overall.overallAverage !== null ? `${overall.overallAverage}%` : '-'}
          icon={Award}
          delta={`${overall.subjectCount} ${overall.subjectCount === 1 ? 'subject' : 'subjects'}`}
          deltaTone={
            overall.overallAverage !== null && overall.overallAverage >= 75
              ? 'positive'
              : 'neutral'
          }
          context="across all subjects"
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
            description="No grades match your selected subject or exam type filter."
            actionLabel="Reset Filters"
            onAction={resetFilters}
          />
        ) : (
          <Table data={filteredGrades} columns={columns} keyExtractor={(g) => g.id} />
        )}
      </div>
    </div>
  );
}
