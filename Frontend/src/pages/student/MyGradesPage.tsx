import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Award, CheckCircle2, Download, List, TrendingUp} from 'lucide-react';
import {toast} from 'sonner';
import {studentApi} from '@/src/api/student';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {StatCard} from '@/src/components/ui/StatCard';
import {StatusText} from '@/src/components/ui/StatusText';
import {parseApiError} from '@/src/lib/errorParser';
import {
  computeSubjectAverages,
  computeOverallAverageAcrossSubjects,
  filterStudentGrades,
  STUDENT_EXAM_TYPE_FILTERS,
} from '@/src/lib/studentUtils';
import {exportToCsv} from '@/src/lib/utils';
import type {Grade} from '@/src/types';

export function MyGradesPage() {
  const [examFilter, setExamFilter] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<string>('');

  const {data: grades = [], isLoading, isError, error} = useQuery({
    queryKey: ['student', 'me', 'grades'],
    queryFn: studentApi.getMyGrades,
  });

  if (isError) {
    toast.error(parseApiError(error, 'Failed to load your grades').message);
  }

  const filtered = useMemo(
    () => filterStudentGrades(grades, {subjectId: subjectFilter || undefined, examType: examFilter || undefined}),
    [grades, subjectFilter, examFilter],
  );

  const subjectMap = useMemo(() => computeSubjectAverages(filtered), [filtered]);
  const subjects = Array.from(subjectMap.values());
  const overall = useMemo(() => computeOverallAverageAcrossSubjects(filtered), [filtered]);

  const availableSubjects = useMemo(
    () =>
      Array.from(
        new Map(
          filtered.map((g) => [g.subjectId, {id: g.subjectId, code: g.subjectCode || '', name: g.subjectName || ''}]),
        ).values(),
      ),
    [filtered],
  );

  const availableExamTypes = useMemo(
    () =>
      Array.from(
        new Set(
          filtered
            .map((g) => g.assessmentName)
            .filter(Boolean)
            .map((name) => name!.trim()),
        ),
      ).sort(),
    [filtered],
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100/50" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-semibold text-sm text-slate-900">
            My Grades
          </h2>
          <p className="text-xs text-slate-500">
            View your scores across subjects and assessments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
          >
            <option value="">All assessments</option>
            {STUDENT_EXAM_TYPE_FILTERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
            {availableExamTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
          >
            <option value="">All subjects</option>
            {availableSubjects.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setExamFilter('');
              setSubjectFilter('');
            }}
          >
            Clear
          </Button>
          <Button size="sm" onClick={() => handleExportCsv(filtered)}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard title="Subjects" value={subjects.length} icon={Award} context="Graded subjects" />
        <StatCard
          title="Assessments"
          value={filtered.length}
          icon={List}
          context="Total records"
        />
        <StatCard
          title="Overall average"
          value={overall.overallAverage !== null ? `${overall.overallAverage}%` : '—'}
          icon={TrendingUp}
          context={`${overall.subjectCount} subject${s(subjects.length)}`}
        />
        <StatCard
          title="Passing"
          value={filtered.filter((g) => g.letterGrade && !g.letterGrade.startsWith('F')).length}
          icon={CheckCircle2}
          context="Records above F"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No grades recorded"
          description={
            examFilter || subjectFilter
              ? 'No grades match the selected filters.'
              : 'Your grades will appear here once teachers publish them.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Subject</th>
                  <th className="py-3 px-4">Assessment</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4 text-right">Max</th>
                  <th className="py-3 px-4 text-center">Letter</th>
                  <th className="py-3 px-5 text-right">Avg %</th>
                  <th className="py-3 px-5 text-right">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {subjects.map((subj) => {
                  const subjGrades = filtered.filter((g) => g.subjectId === subj.subjectId);
                  return (
                    <tr key={subj.subjectId} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5 font-medium text-slate-900 text-xs whitespace-nowrap">
                        {subj.subjectCode} — {subj.subjectName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {subjGrades.map((g, i) => (
                          <span key={i} className="block">
                            {g.assessmentName}{g.term ? ` · ${g.term}` : ''}
                          </span>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums text-right whitespace-nowrap">
                        {subjGrades.map((g, i) => (
                          <span key={i} className="block">
                            {g.score}
                          </span>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums text-right whitespace-nowrap text-slate-400">
                        {subjGrades.map((g, i) => (
                          <span key={i} className="block">
                            {g.maxScore}
                          </span>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {subjGrades.map((g, i) => (
                          <span key={i} className="inline-block">
                            <StatusText status={g.letterGrade} label={g.letterGrade} className="text-[10px]" />
                          </span>
                        ))}
                      </td>
                      <td className="py-3 px-5 text-xs tabular-nums text-right whitespace-nowrap">
                        {subj.average}%
                      </td>
                      <td className="py-3 px-5 text-xs tabular-nums text-right whitespace-nowrap text-slate-400">
                        {subj.count}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function handleExportCsv(grades: Grade[]) {
  exportToCsv(
    'my-grades.csv',
    grades.map((g) => ({
      Subject: `${g.subjectCode} — ${g.subjectName}`,
      Assessment: g.assessmentName,
      Term: g.term,
      Score: g.score,
      MaxScore: g.maxScore,
      Letter: g.letterGrade,
      Date: g.gradedDate,
    })),
  );
}

function s(count: number): string {
  return count === 1 ? '' : 's';
}
