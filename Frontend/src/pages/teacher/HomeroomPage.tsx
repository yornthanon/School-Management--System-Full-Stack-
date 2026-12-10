import {useEffect, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {ClipboardList, Download, MessageSquare, Printer} from 'lucide-react';
import {toast} from 'sonner';
import {teacherApi} from '@/src/api/teacher';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Modal} from '@/src/components/ui/Modal';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {
  cn,
  exportToCsv,
  formatEducationLevelLabel,
  formatStreamLabel,
} from '@/src/lib/utils';
import type {HomeroomCompositeResponse} from '@/src/types';

type ConductValue = 'EXCELLENT' | 'GOOD' | 'SATISFACTORY' | 'NEEDS_IMPROVEMENT';

const CONDUCT_LABELS: Record<ConductValue, string> = {
  EXCELLENT: 'Excellent',
  GOOD: 'Good',
  SATISFACTORY: 'Satisfactory',
  NEEDS_IMPROVEMENT: 'Needs Improvement',
};

function letterColorClass(letter: string): string {
  if (letter.startsWith('A')) return 'text-emerald-700';
  if (letter.startsWith('B')) return 'text-[#4F5DF5]';
  if (letter.startsWith('C')) return 'text-amber-700';
  return 'text-red-700';
}

export function HomeroomPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedClassroomId, setSelectedClassroomId] = useState(
    searchParams.get('classroomId') || '',
  );
  const [term, setTerm] = useState('Semester 1');
  const [editingRow, setEditingRow] = useState<HomeroomCompositeResponse['rows'][number] | null>(
    null,
  );
  const [conductInput, setConductInput] = useState<ConductValue>('GOOD');
  const [remarkInput, setRemarkInput] = useState('');

  const {data: homeroomClasses = [], isLoading: classesLoading} = useQuery({
    queryKey: ['teacher', 'homeroom', 'classes'],
    queryFn: teacherApi.getHomeroomClasses,
  });

  useEffect(() => {
    if (homeroomClasses.length === 0) return;
    if (!homeroomClasses.some((c) => String(c.id) === selectedClassroomId)) {
      setSelectedClassroomId(String(homeroomClasses[0].id));
    }
  }, [homeroomClasses, selectedClassroomId]);

  const numericClassroomId = selectedClassroomId ? Number(selectedClassroomId) : null;

  const {data: composite, isLoading: compositeLoading} = useQuery({
    queryKey: ['teacher', 'homeroom', 'composite', numericClassroomId, term],
    queryFn: () => teacherApi.getHomeroomComposite(numericClassroomId!, term),
    enabled: numericClassroomId !== null,
  });

  const remarkMutation = useMutation({
    mutationFn: () =>
      teacherApi.saveHomeroomRemark({
        classroomId: numericClassroomId!,
        studentId: editingRow!.studentId,
        term: term === 'ALL' ? 'Semester 1' : term,
        conduct: conductInput,
        remark: remarkInput,
      }),
    onSuccess: () => {
      toast.success(`Saved homeroom feedback for ${editingRow?.studentName}`);
      queryClient.invalidateQueries({queryKey: ['teacher', 'homeroom', 'composite']});
      setEditingRow(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to save homeroom remark').message);
    },
  });

  const openRemarkEditor = (row: HomeroomCompositeResponse['rows'][number]) => {
    setEditingRow(row);
    setConductInput(row.conduct || 'GOOD');
    setRemarkInput(row.homeroomRemark || '');
  };

  const handleExportCsv = () => {
    if (!composite) return;
    const rows = composite.rows.map((r) => {
      const base: Record<string, unknown> = {
        Rank: r.rank ?? '-',
        StudentID: r.studentCode,
        Student: r.studentName,
      };
      for (const sub of composite.subjects) {
        const sc = r.subjectScores[sub.subjectId];
        base[sub.subjectName] = sc?.average !== null && sc?.average !== undefined ? `${sc.average}%` : '-';
      }
      base.TotalScore = r.totalScore;
      base.WeightedAvg = r.weightedAverage !== null ? `${r.weightedAverage}%` : '-';
      base.Letter = r.letterGrade;
      base.Present = r.attendance.present;
      base.Late = r.attendance.late;
      base.Absent = r.attendance.absent;
      base.Conduct = CONDUCT_LABELS[r.conduct] || r.conduct;
      base.Remark = r.homeroomRemark || '';
      return base;
    });
    exportToCsv(`homeroom-composite-${composite.classroom.name}-${term}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden print:border-slate-300">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center print:hidden">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Homeroom Composite Grade Sheet
                {composite ? ` — ${composite.classroom.name}` : ''}
              </h2>
              <p className="text-xs text-slate-500">
                {composite
                  ? `${formatEducationLevelLabel(composite.classroom.educationLevel)} · ${formatStreamLabel(composite.classroom.stream)} · ${composite.classroom.academicYear} · ${term}`
                  : 'Weighted average, class ranking, attendance tally, and conduct remarks'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              aria-label="Select homeroom class"
              value={selectedClassroomId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedClassroomId(val);
                const next = new URLSearchParams(searchParams);
                if (val) next.set('classroomId', val);
                else next.delete('classroomId');
                setSearchParams(next, {replace: true});
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              {homeroomClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.studentCount} students)
                </option>
              ))}
            </select>

            <select
              aria-label="Select term"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              <option value="Semester 1">Semester 1</option>
              <option value="Semester 2">Semester 2</option>
              <option value="ALL">Full Year (All Terms)</option>
            </select>

            <Button
              variant="secondary"
              size="sm"
              disabled={!composite || composite.rows.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={!composite || composite.rows.length === 0}
              onClick={() => window.print()}
            >
              <Printer className="w-3.5 h-3.5" />
              Print Sheet
            </Button>
          </div>
        </div>

        {classesLoading || compositeLoading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : homeroomClasses.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No homeroom classes assigned"
            description="Only designated homeroom teachers can review composite class rankings and issue term remarks."
          />
        ) : !composite || composite.rows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No student records yet"
            description="Enroll students in this homeroom classroom to compute weighted rankings and attendance summaries."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Student</th>
                  {composite.subjects.map((sub) => (
                    <th key={sub.subjectId} className="py-3 px-3 text-right whitespace-nowrap">
                      <div>{sub.subjectCode || sub.subjectName}</div>
                      <div className="text-[10px] font-normal text-slate-400">wt {sub.weight}x</div>
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right">Weighted Avg</th>
                  <th className="py-3 px-3 text-center">Grade</th>
                  <th className="py-3 px-4 text-center">Att (P/L/A)</th>
                  <th className="py-3 px-4">Conduct</th>
                  <th className="py-3 px-4 text-right print:hidden">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {composite.rows.map((row) => (
                  <tr key={row.studentId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {row.rank !== null ? `#${row.rank}` : '-'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {row.studentCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 whitespace-nowrap">
                        {row.studentName}
                      </div>
                      {row.homeroomRemark ? (
                        <div className="text-[11px] text-slate-500 max-w-[220px] truncate">
                          {row.homeroomRemark}
                        </div>
                      ) : null}
                    </td>
                    {composite.subjects.map((sub) => {
                      const sc = row.subjectScores[sub.subjectId];
                      return (
                        <td
                          key={sub.subjectId}
                          className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap"
                        >
                          {sc && sc.average !== null ? (
                            <span className="text-slate-800">{sc.average}%</span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {row.weightedAverage !== null ? `${row.weightedAverage}%` : '-'}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={cn(
                          'font-semibold tabular-nums',
                          row.letterGrade !== '-' ? letterColorClass(row.letterGrade) : 'text-slate-400',
                        )}
                      >
                        {row.letterGrade}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      <span className="text-emerald-700">{row.attendance.present}</span>/
                      <span className="text-amber-600">{row.attendance.late}</span>/
                      <span className="text-red-600">{row.attendance.absent}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {CONDUCT_LABELS[row.conduct] || row.conduct}
                    </td>
                    <td className="py-3 px-4 text-right print:hidden">
                      <button
                        type="button"
                        onClick={() => openRemarkEditor(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        {row.homeroomRemark ? 'Edit' : 'Add Remark'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        title={`Homeroom Feedback — ${editingRow?.studentName || ''}`}
        description={`Conduct evaluation and teacher remarks for ${term === 'ALL' ? 'Semester 1' : term}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            remarkMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Conduct Rating</label>
            <select
              value={conductInput}
              onChange={(e) => setConductInput(e.target.value as ConductValue)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              <option value="EXCELLENT">Excellent</option>
              <option value="GOOD">Good</option>
              <option value="SATISFACTORY">Satisfactory</option>
              <option value="NEEDS_IMPROVEMENT">Needs Improvement</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Homeroom Teacher Remark
            </label>
            <textarea
              rows={3}
              value={remarkInput}
              onChange={(e) => setRemarkInput(e.target.value)}
              placeholder="Summarize participation, strengths, and recommended focus areas..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={() => setEditingRow(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={remarkMutation.isPending}>
              Save Feedback
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
