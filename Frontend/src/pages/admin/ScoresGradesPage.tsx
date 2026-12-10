import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Award, Calendar, Download, Eye, Pencil, Plus, Search, Trash2, Users} from 'lucide-react';
import {toast} from 'sonner';
import {gradesApi} from '@/src/api/grades';
import {studentsApi} from '@/src/api/students';
import {subjectsApi} from '@/src/api/subjects';
import {classroomsApi} from '@/src/api/classrooms';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {cn, exportToCsv, formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {Grade} from '@/src/types';

const scoreSchema = z.object({
  studentId: z.string().min(1, 'Student is required'),
  classroomId: z.string().min(1, 'Classroom is required'),
  subjectId: z.string().min(1, 'Subject is required'),
  term: z.string().min(1, 'Term is required'),
  assessmentName: z.string().min(2, 'Assessment name is required'),
  score: z.number().min(0).max(500),
  maxScore: z.number().min(1).max(500),
  gradedDate: z.string().min(1),
  remarks: z.string().optional(),
});

type ScoreFormValues = z.infer<typeof scoreSchema>;

const TERM_OPTIONS = ['Semester 1', 'Semester 2', 'Annual', 'Midterm'];

export function ScoresGradesPage() {
  const queryClient = useQueryClient();
  const {t} = useLanguage();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [classroomFilter, setClassroomFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Grade | null>(null);
  const [deleting, setDeleting] = useState<Grade | null>(null);

  const {data: gradesPage, isLoading} = useQuery({
    queryKey: ['grades', 'admin', {page, search, classroomFilter, subjectFilter, termFilter}],
    queryFn: () =>
      gradesApi.list({
        page,
        size: 12,
        search: search || undefined,
        classroomId: classroomFilter || undefined,
        subjectId: subjectFilter || undefined,
      }),
  });

  const {data: studentsPage} = useQuery({
    queryKey: ['students', 'dropdown'],
    queryFn: () => studentsApi.list({size: 500}),
  });

  const {data: subjectsPage} = useQuery({
    queryKey: ['subjects', 'dropdown'],
    queryFn: () => subjectsApi.list({size: 300}),
  });

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 200}),
  });

  const rows = gradesPage?.content || [];
  const students = studentsPage?.content || [];
  const subjects = subjectsPage?.content || [];
  const classrooms = classroomsPage?.content || [];

  const studentMap = useMemo(() => {
    const map = new Map<number, {studentCode: string; fullName: string; dateOfBirth: string}>();
    for (const s of students) {
      map.set(s.id, {studentCode: s.studentCode, fullName: s.fullName, dateOfBirth: s.dateOfBirth});
    }
    return map;
  }, [students]);

  const subjectMap = useMemo(() => {
    const map = new Map<number, {name: string; code: string}>();
    for (const s of subjects) {
      map.set(s.id, {name: s.name, code: s.code});
    }
    return map;
  }, [subjects]);

  const classroomMap = useMemo(() => {
    const map = new Map<number, {name: string; grade: string}>();
    for (const c of classrooms) {
      map.set(c.id, {name: c.name, grade: c.grade});
    }
    return map;
  }, [classrooms]);

  const filteredRows = useMemo(() => {
    return rows.filter((g) => {
      if (classroomFilter && String(g.classroomId) !== classroomFilter) return false;
      if (subjectFilter && String(g.subjectId) !== subjectFilter) return false;
      if (termFilter && g.term !== termFilter) return false;
      return true;
    });
  }, [rows, classroomFilter, subjectFilter, termFilter]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedRows = filteredRows.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const kpi = useMemo(() => {
    const total = filteredRows.length;
    const avgScorePct =
      total > 0
        ? Math.round(
            (filteredRows.reduce((sum, g) => sum + (g.score / Math.max(g.maxScore || 100, 1)) * 100, 0) /
              total) *
              10,
          ) / 10
        : 0;
    return {total, avgScorePct};
  }, [filteredRows]);

  const form = useForm<ScoreFormValues>({
    resolver: zodResolver(scoreSchema),
    defaultValues: {
      studentId: '',
      classroomId: '',
      subjectId: '',
      term: 'Semester 1',
      assessmentName: 'Midterm Examination',
      score: 85,
      maxScore: 100,
      gradedDate: todayIsoDate(),
      remarks: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: ScoreFormValues) => {
      const payload = {
        studentId: Number(vals.studentId),
        classroomId: Number(vals.classroomId),
        subjectId: Number(vals.subjectId),
        term: vals.term,
        assessmentName: vals.assessmentName,
        score: vals.score,
        maxScore: vals.maxScore,
        gradedDate: vals.gradedDate,
        remarks: vals.remarks || '',
      };
      return editing ? gradesApi.update(editing.id, payload) : gradesApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Score updated' : 'Score recorded');
      queryClient.invalidateQueries({queryKey: ['grades']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to save score').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => gradesApi.remove(id),
    onSuccess: () => {
      toast.success('Score entry deleted');
      queryClient.invalidateQueries({queryKey: ['grades']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete score').message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      studentId: students[0] ? String(students[0].id) : '',
      classroomId: classrooms[0] ? String(classrooms[0].id) : '',
      subjectId: subjects[0] ? String(subjects[0].id) : '',
      term: 'Semester 1',
      assessmentName: 'Midterm Examination',
      score: 85,
      maxScore: 100,
      gradedDate: todayIsoDate(),
      remarks: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g: Grade) => {
    setEditing(g);
    form.reset({
      studentId: String(g.studentId),
      classroomId: String(g.classroomId),
      subjectId: String(g.subjectId),
      term: g.term,
      assessmentName: g.assessmentName,
      score: g.score,
      maxScore: g.maxScore,
      gradedDate: g.gradedDate,
      remarks: g.remarks || '',
    });
    setModalOpen(true);
  };

  const columns: TableColumn<Grade>[] = [
    {
      key: 'id',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (g) => `GRD-${String(g.id).padStart(3, '0')}`,
    },
    {
      key: 'studentName',
      header: 'Student Name',
      render: (g) => {
        const info = studentMap.get(g.studentId);
        return (
          <div className="flex items-center gap-3 min-w-[180px]">
            <Avatar name={info?.fullName || 'Student'} indexOrRole={g.studentId} size="sm" />
            <div className="min-w-0">
              <div className="font-medium text-slate-900 truncate">
                {info?.fullName || `Student #${g.studentId}`}
              </div>
              <div className="text-[11px] font-mono text-slate-500 truncate">
                {info?.studentCode || g.studentCode || '—'}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'dob',
      header: 'Date of Birth',
      cellClassName: 'text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (g) => {
        const info = studentMap.get(g.studentId);
        return info ? formatIsoDate(info.dateOfBirth) : '—';
      },
    },
    {
      key: 'classroomName',
      header: 'Class',
      cellClassName: 'whitespace-nowrap',
      render: (g) => {
        const info = classroomMap.get(Number(g.classroomId));
        return (
          <div>
            <div className="text-xs font-medium text-slate-800 whitespace-nowrap">
              {info?.name || `Class #${g.classroomId}`}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Grade {info?.grade || '—'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'subjectName',
      header: 'Subject',
      cellClassName: 'whitespace-nowrap',
      render: (g) => {
        const info = subjectMap.get(Number(g.subjectId));
        return (
          <div>
            <div className="text-xs font-medium text-slate-800 whitespace-nowrap">
              {info?.name || 'Subject'}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {info?.code || g.subjectCode || '—'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'score',
      header: 'Score',
      cellClassName: 'text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap',
      render: (g) => `${g.score} / ${g.maxScore}`,
    },
    {
      key: 'term',
      header: 'Term',
      cellClassName: 'text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (g) => g.term,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (g) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(g)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleting(g)}
            aria-label={`Delete score ${g.id}`}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
            Scores & Grades
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage student assessment scores and grades submitted by teachers.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-xl shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {new Date().toLocaleDateString('en-US', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>
          <Button onClick={openCreate} size="md">
            <Plus className="w-4 h-4" />
            Add Score
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <Users className="w-3.5 h-3.5" />
            <span>Total Score Entries</span>
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{kpi.total}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <Award className="w-3.5 h-3.5" />
            <span>Average Score</span>
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{kpi.avgScorePct}%</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <Users className="w-3.5 h-3.5" />
            <span>Classrooms</span>
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{classrooms.length}</p>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search scores"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search student name, subject, assessment..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by class"
              value={classroomFilter}
              onChange={(e) => {
                setClassroomFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Classes</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by term"
              value={termFilter}
              onChange={(e) => {
                setTermFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Terms</option>
              {TERM_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            disabled={filteredRows.length === 0}
            onClick={() =>
              exportToCsv(
                `scores-grades-${todayIsoDate()}.csv`,
                filteredRows.map((g) => {
                  const info = studentMap.get(g.studentId);
                  const cls = classroomMap.get(Number(g.classroomId));
                  const subj = subjectMap.get(Number(g.subjectId));
                  return {
                    ID: `GRD-${String(g.id).padStart(3, '0')}`,
                    Student: info?.fullName || 'Student',
                    DOB: info?.dateOfBirth || '—',
                    Class: cls?.name || '',
                    Grade: cls?.grade || '',
                    Subject: subj?.name || '',
                    Score: `${g.score}/${g.maxScore}`,
                    Term: g.term,
                    Remarks: g.remarks,
                  };
                }),
              )
            }
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>

        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={8} />
          </div>
        ) : filteredRows.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No scores found"
            description="No score records match your current search or filter criteria."
            actionLabel="Add Score"
            onAction={openCreate}
          />
        ) : (
          <>
            <Table data={pagedRows} columns={columns} keyExtractor={(g) => g.id} />
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalElements={filteredRows.length}
              size={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Add/Edit Score Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Score' : 'Add Student Score'}
        description="Record student assessment score from teacher submissions."
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Student" {...form.register('studentId')}>
              <option value="">Select student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.studentCode} — {s.fullName} (G{s.gradeLevel})
                </option>
              ))}
            </Select>
            <Select label="Class Cohort" {...form.register('classroomId')}>
              <option value="">Select class</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Subject" {...form.register('subjectId')}>
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
            <Select label="Term" {...form.register('term')}>
              {TERM_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Assessment Name"
            placeholder="Midterm Examination"
            error={form.formState.errors.assessmentName?.message}
            {...form.register('assessmentName')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Score"
              type="number"
              error={form.formState.errors.score?.message}
              {...form.register('score', {valueAsNumber: true})}
            />
            <Input
              label="Max Score"
              type="number"
              error={form.formState.errors.maxScore?.message}
              {...form.register('maxScore', {valueAsNumber: true})}
            />
            <Input label="Graded Date" type="date" {...form.register('gradedDate')} />
          </div>

          <Input label="Teacher Remarks" {...form.register('remarks')} />

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Add Score'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Score"
        message="Are you sure you want to delete this score entry?"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
