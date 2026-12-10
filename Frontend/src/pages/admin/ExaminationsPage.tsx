import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {toast} from 'sonner';
import {academicApi} from '@/src/api/academic';
import {examsApi} from '@/src/api/adminOps';
import {classroomsApi} from '@/src/api/classrooms';
import {gradesApi} from '@/src/api/grades';
import {studentsApi} from '@/src/api/students';
import {subjectsApi} from '@/src/api/subjects';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {cn, exportToCsv, formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {Exam, Grade} from '@/src/types';

const ALL_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const EXAM_TYPES: Array<{value: Exam['examType']; label: string}> = [
  {value: 'MONTHLY', label: 'Monthly Quiz'},
  {value: 'MIDTERM', label: 'Midterm Exam'},
  {value: 'SEMESTER_1', label: 'Semester 1'},
  {value: 'SEMESTER_2', label: 'Semester 2'},
  {value: 'FINAL', label: 'Final Exam'},
  {value: 'NATIONAL', label: 'National Exam'},
];

const EXAM_TYPE_CLS: Record<string, string> = {
  MONTHLY: 'bg-sky-50 text-sky-700 border-sky-200/80',
  MIDTERM: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  SEMESTER_1: 'bg-amber-50 text-amber-700 border-amber-200/80',
  SEMESTER_2: 'bg-amber-50 text-amber-700 border-amber-200/80',
  FINAL: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  NATIONAL: 'bg-rose-50 text-rose-700 border-rose-200/80',
};

const examSchema = z.object({
  examName: z.string().min(2, 'Exam name is required'),
  examType: z.enum(['MONTHLY', 'MIDTERM', 'SEMESTER_1', 'SEMESTER_2', 'FINAL', 'NATIONAL']),
  gradeLevel: z.string().min(1, 'Grade is required'),
  subjectId: z.string().min(1, 'Subject is required'),
  termId: z.string().min(1, 'Term is required'),
  examDate: z.string().min(1, 'Exam date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  durationMinutes: z.number().min(15).max(360),
  roomNumber: z.string().min(1, 'Room is required'),
  maxScore: z.number().min(10).max(500),
  isActive: z.boolean(),
});

type ExamFormValues = z.infer<typeof examSchema>;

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

export function ExaminationsPage() {
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'schedule' | 'scores'>('schedule');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState('');

  const [examModalOpen, setExamModalOpen] = useState(false);
  const [viewingExam, setViewingExam] = useState<Exam | null>(null);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);

  const [scoreModalOpen, setScoreModalOpen] = useState(false);
  const [editingScore, setEditingScore] = useState<Grade | null>(null);
  const [deletingScore, setDeletingScore] = useState<Grade | null>(null);

  const {data: examsPage, isLoading: examsLoading} = useQuery({
    queryKey: ['exams', {search, gradeFilter, examTypeFilter}],
    queryFn: () =>
      examsApi.list({
        page: 0,
        size: 100,
        search: search || undefined,
        gradeLevel: gradeFilter || undefined,
        examType: examTypeFilter || undefined,
      }),
  });

  const {data: gradesPage, isLoading: scoresLoading} = useQuery({
    queryKey: ['grades', 'examinations', {search}],
    queryFn: () =>
      gradesApi.list({
        page: 0,
        size: 100,
        search: search || undefined,
      }),
  });

  const {data: subjectsPage} = useQuery({
    queryKey: ['subjects', 'dropdown'],
    queryFn: () => subjectsApi.list({size: 100}),
  });

  const {data: periods = []} = useQuery({
    queryKey: ['academic', 'periods'],
    queryFn: () => academicApi.listPeriods(),
  });

  const {data: studentsPage} = useQuery({
    queryKey: ['students', 'dropdown'],
    queryFn: () => studentsApi.list({size: 200}),
  });

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 100}),
  });

  const exams = examsPage?.content || [];
  const scores = gradesPage?.content || [];
  const subjects = subjectsPage?.content || [];
  const students = studentsPage?.content || [];
  const classrooms = classroomsPage?.content || [];

  const filteredScores = useMemo(() => {
    let list = scores;
    if (gradeFilter) {
      list = list.filter((g) => (g.classroomName || '').includes(`Grade ${gradeFilter}`));
    }
    return list;
  }, [scores, gradeFilter]);

  const pageSize = 12;
  const activeListLength = tab === 'schedule' ? exams.length : filteredScores.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedExams = exams.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const pagedScores = filteredScores.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const kpi = useMemo(() => {
    const activeExams = exams.filter((e) => e.isActive).length;
    const avgScorePct =
      scores.length > 0
        ? Math.round(
            (scores.reduce((sum, g) => sum + (g.score / Math.max(g.maxScore || 100, 1)) * 100, 0) /
              scores.length) *
              10,
          ) / 10
        : 0;
    return {
      totalExams: exams.length,
      activeExams,
      gradedEntries: scores.length,
      avgScorePct,
    };
  }, [exams, scores]);

  const examForm = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      examName: '',
      examType: 'MIDTERM',
      gradeLevel: '10',
      subjectId: '',
      termId: '',
      examDate: todayIsoDate(),
      startTime: '08:30',
      durationMinutes: 90,
      roomNumber: 'Exam Hall A',
      maxScore: 100,
      isActive: true,
    },
  });

  const scoreForm = useForm<ScoreFormValues>({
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

  const saveExamMutation = useMutation({
    mutationFn: (vals: ExamFormValues) => {
      const selectedPeriod = periods.find((p) => String(p.id) === vals.termId);
      const payload: Partial<Exam> = {
        ...vals,
        subjectId: Number(vals.subjectId),
        termId: Number(vals.termId) || 1,
        termName: selectedPeriod?.name || 'Semester 1',
      };
      return editingExam
        ? examsApi.update(editingExam.id, payload)
        : examsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editingExam ? 'Examination updated' : 'Examination scheduled');
      queryClient.invalidateQueries({queryKey: ['exams']});
      setExamModalOpen(false);
      setEditingExam(null);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to save examination').message),
  });

  const deleteExamMutation = useMutation({
    mutationFn: (id: number) => examsApi.remove(id),
    onSuccess: () => {
      toast.success('Examination deleted');
      queryClient.invalidateQueries({queryKey: ['exams']});
      setDeletingExam(null);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to delete examination').message),
  });

  const saveScoreMutation = useMutation({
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
      return editingScore
        ? gradesApi.update(editingScore.id, payload)
        : gradesApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editingScore ? 'Score updated' : 'Score recorded');
      queryClient.invalidateQueries({queryKey: ['grades']});
      queryClient.invalidateQueries({queryKey: ['designation']});
      setScoreModalOpen(false);
      setEditingScore(null);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to save score').message),
  });

  const deleteScoreMutation = useMutation({
    mutationFn: (id: number) => gradesApi.remove(id),
    onSuccess: () => {
      toast.success('Score entry removed');
      queryClient.invalidateQueries({queryKey: ['grades']});
      setDeletingScore(null);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to delete score').message),
  });

  const openCreateExam = () => {
    setEditingExam(null);
    examForm.reset({
      examName: '',
      examType: 'MIDTERM',
      gradeLevel: gradeFilter || '10',
      subjectId: subjects[0] ? String(subjects[0].id) : '',
      termId: periods[0] ? String(periods[0].id) : '1',
      examDate: todayIsoDate(),
      startTime: '08:30',
      durationMinutes: 90,
      roomNumber: 'Room 101',
      maxScore: 100,
      isActive: true,
    });
    setExamModalOpen(true);
  };

  const openEditExam = (exam: Exam) => {
    setEditingExam(exam);
    examForm.reset({
      examName: exam.examName,
      examType: exam.examType,
      gradeLevel: exam.gradeLevel,
      subjectId: String(exam.subjectId),
      termId: String(exam.termId || 1),
      examDate: exam.examDate,
      startTime: exam.startTime,
      durationMinutes: exam.durationMinutes,
      roomNumber: exam.roomNumber,
      maxScore: exam.maxScore,
      isActive: exam.isActive,
    });
    setExamModalOpen(true);
  };

  const openCreateScore = () => {
    setEditingScore(null);
    scoreForm.reset({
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
    setScoreModalOpen(true);
  };

  const openEditScore = (g: Grade) => {
    setEditingScore(g);
    scoreForm.reset({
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
    setScoreModalOpen(true);
  };

  const examColumns: TableColumn<Exam>[] = [
    {
      key: 'id',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (e) => `EXM-${String(e.id).padStart(3, '0')}`,
    },
    {
      key: 'examName',
      header: 'Examination',
      render: (e) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{e.examName}</div>
          <div className="text-[11px] text-slate-500">{e.termName}</div>
        </div>
      ),
    },
    {
      key: 'subjectName',
      header: 'Subject',
      cellClassName: 'whitespace-nowrap',
      render: (e) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{e.subjectName || 'Subject'}</div>
          <div className="text-[11px] font-mono text-slate-400">{e.subjectCode || '—'}</div>
        </div>
      ),
    },
    {
      key: 'gradeLevel',
      header: 'Grade',
      cellClassName: 'text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap',
      render: (e) => `Grade ${e.gradeLevel}`,
    },
    {
      key: 'examType',
      header: 'Type',
      cellClassName: 'whitespace-nowrap',
      render: (e) => (
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
            EXAM_TYPE_CLS[e.examType] || 'bg-slate-100 text-slate-600 border-slate-200',
          )}
        >
          {EXAM_TYPES.find((t) => t.value === e.examType)?.label || e.examType}
        </span>
      ),
    },
    {
      key: 'examDate',
      header: 'Date & Time',
      cellClassName: 'text-xs text-slate-700 tabular-nums whitespace-nowrap',
      render: (e) => (
        <div>
          <div className="font-medium">{formatIsoDate(e.examDate)}</div>
          <div className="text-[11px] font-mono text-slate-400">
            {e.startTime} · {e.durationMinutes}m
          </div>
        </div>
      ),
    },
    {
      key: 'roomNumber',
      header: 'Room / Max',
      cellClassName: 'text-xs text-slate-700 tabular-nums whitespace-nowrap',
      render: (e) => `${e.roomNumber} · ${e.maxScore} pts`,
    },
    {
      key: 'status',
      header: 'Status',
      cellClassName: 'whitespace-nowrap',
      render: (e) => (
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
            e.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              : 'bg-slate-100 text-slate-600 border-slate-200/80',
          )}
        >
          {e.isActive ? 'Scheduled' : 'Completed'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (e) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewingExam(e)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            View
          </button>
          <button
            type="button"
            onClick={() => openEditExam(e)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeletingExam(e)}
            aria-label={`Delete ${e.examName}`}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const scoreColumns: TableColumn<Grade>[] = [
    {
      key: 'studentCode',
      header: 'Student ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (g) => g.studentCode || `STU-${g.studentId}`,
    },
    {
      key: 'studentName',
      header: 'Student',
      render: (g) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{g.studentName || 'Student'}</div>
          <div className="text-[11px] text-slate-500">{g.classroomName || '—'}</div>
        </div>
      ),
    },
    {
      key: 'subjectName',
      header: 'Subject',
      cellClassName: 'text-xs font-medium text-slate-800 whitespace-nowrap',
      render: (g) => g.subjectName || 'Subject',
    },
    {
      key: 'assessmentName',
      header: 'Assessment',
      cellClassName: 'whitespace-nowrap',
      render: (g) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{g.assessmentName}</div>
          <div className="text-[11px] text-slate-500">{g.term}</div>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      cellClassName: 'text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap',
      render: (g) => `${g.score} / ${g.maxScore}`,
    },
    {
      key: 'letterGrade',
      header: 'Grade',
      cellClassName: 'whitespace-nowrap',
      render: (g) => (
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border',
            g.letterGrade === 'A'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              : g.letterGrade === 'B' || g.letterGrade === 'C'
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200/80'
                : 'bg-amber-50 text-amber-700 border-amber-200/80',
          )}
        >
          {g.letterGrade}
        </span>
      ),
    },
    {
      key: 'gradedDate',
      header: 'Graded Date',
      cellClassName: 'text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (g) => formatIsoDate(g.gradedDate),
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
            onClick={() => openEditScore(g)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeletingScore(g)}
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
            Examinations & Assessment Scores
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Schedule Grades 1–12 examinations, assign rooms, and record official student scores.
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
          <Button onClick={tab === 'schedule' ? openCreateExam : openCreateScore} size="md">
            <Plus className="w-4 h-4" />
            {tab === 'schedule' ? 'Schedule Exam' : 'Record Score'}
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Scheduled Exams',
            value: kpi.totalExams,
            icon: ClipboardList,
            cls: 'bg-indigo-50 text-indigo-600',
          },
          {
            label: 'Active Upcoming',
            value: kpi.activeExams,
            icon: Clock,
            cls: 'bg-sky-50 text-sky-600',
          },
          {
            label: 'Recorded Score Entries',
            value: kpi.gradedEntries,
            icon: FileSpreadsheet,
            cls: 'bg-amber-50 text-amber-600',
          },
          {
            label: 'Average Assessment Score',
            value: `${kpi.avgScorePct}%`,
            icon: Award,
            cls: 'bg-emerald-50 text-emerald-600',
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

      {/* Table Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTab('schedule');
                  setPage(0);
                }}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer',
                  tab === 'schedule' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600',
                )}
              >
                Exam Schedule
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('scores');
                  setPage(0);
                }}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer',
                  tab === 'scores' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600',
                )}
              >
                Score Results
              </button>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search examinations or scores"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder={
                  tab === 'schedule'
                    ? 'Search exam name, subject, room...'
                    : 'Search student, subject, term...'
                }
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by grade"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Grades (1–12)</option>
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </select>

            {tab === 'schedule' ? (
              <select
                aria-label="Filter by exam type"
                value={examTypeFilter}
                onChange={(e) => {
                  setExamTypeFilter(e.target.value);
                  setPage(0);
                }}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">All Exam Types</option>
                {EXAM_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <Button
            variant="secondary"
            disabled={activeListLength === 0}
            onClick={() => {
              if (tab === 'schedule') {
                exportToCsv(
                  `exam-schedule-${todayIsoDate()}.csv`,
                  exams.map((e) => ({
                    ID: `EXM-${String(e.id).padStart(3, '0')}`,
                    ExamName: e.examName,
                    Type: e.examType,
                    Grade: `Grade ${e.gradeLevel}`,
                    Subject: e.subjectName || '',
                    Term: e.termName,
                    Date: e.examDate,
                    StartTime: e.startTime,
                    DurationMin: e.durationMinutes,
                    Room: e.roomNumber,
                    MaxScore: e.maxScore,
                    Status: e.isActive ? 'Scheduled' : 'Completed',
                  })),
                );
              } else {
                exportToCsv(
                  `exam-scores-${todayIsoDate()}.csv`,
                  filteredScores.map((g) => ({
                    StudentID: g.studentCode || g.studentId,
                    StudentName: g.studentName || '',
                    Class: g.classroomName || '',
                    Subject: g.subjectName || '',
                    Term: g.term,
                    Assessment: g.assessmentName,
                    Score: g.score,
                    MaxScore: g.maxScore,
                    LetterGrade: g.letterGrade,
                    GradedDate: g.gradedDate,
                  })),
                );
              }
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>

        {tab === 'schedule' ? (
          examsLoading ? (
            <div className="p-5">
              <TableSkeleton rows={6} cols={8} />
            </div>
          ) : pagedExams.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No examinations scheduled"
              description="Create a new examination schedule for Grades 1–12."
              actionLabel="Schedule Exam"
              onAction={openCreateExam}
            />
          ) : (
            <>
              <Table data={pagedExams} columns={examColumns} keyExtractor={(e) => e.id} />
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalElements={exams.length}
                size={pageSize}
                onPageChange={setPage}
              />
            </>
          )
        ) : scoresLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={8} />
          </div>
        ) : pagedScores.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No examination scores recorded"
            description="Record student scores to populate academic rankings and report cards."
            actionLabel="Record Score"
            onAction={openCreateScore}
          />
        ) : (
          <>
            <Table data={pagedScores} columns={scoreColumns} keyExtractor={(g) => g.id} />
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalElements={filteredScores.length}
              size={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* View Exam Details Modal */}
      <Modal
        open={Boolean(viewingExam)}
        onClose={() => setViewingExam(null)}
        title={viewingExam ? viewingExam.examName : 'Examination Details'}
        description={
          viewingExam ? `${viewingExam.subjectName || ''} · ${viewingExam.termName}` : undefined
        }
      >
        {viewingExam ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Grade Level', `Grade ${viewingExam.gradeLevel}`],
                ['Exam Type', EXAM_TYPES.find((t) => t.value === viewingExam.examType)?.label || viewingExam.examType],
                ['Exam Date', formatIsoDate(viewingExam.examDate)],
                ['Start Time & Duration', `${viewingExam.startTime} (${viewingExam.durationMinutes} min)`],
                ['Exam Room', viewingExam.roomNumber],
                ['Maximum Score', `${viewingExam.maxScore} pts`],
              ].map(([label, val]) => (
                <div key={label} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className="font-medium text-slate-900 mt-0.5 tabular-nums">{val}</div>
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setViewingExam(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const target = viewingExam;
                  setViewingExam(null);
                  openEditExam(target);
                }}
              >
                Edit Examination
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Create/Edit Exam Modal */}
      <Modal
        open={examModalOpen}
        onClose={() => {
          setExamModalOpen(false);
          setEditingExam(null);
        }}
        title={editingExam ? 'Edit Examination' : 'Schedule Examination'}
        description="Configure exam timetable, grade level, room, and maximum score."
      >
        <form
          onSubmit={examForm.handleSubmit((vals) => saveExamMutation.mutate(vals))}
          className="space-y-4"
        >
          <Input
            label="Examination Title"
            placeholder="Midterm Mathematics Exam"
            error={examForm.formState.errors.examName?.message}
            {...examForm.register('examName')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Exam Type" {...examForm.register('examType')}>
              {EXAM_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
            <Select label="Grade (1–12)" {...examForm.register('gradeLevel')}>
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
            <Select label="Subject" {...examForm.register('subjectId')}>
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Academic Term" {...examForm.register('termId')}>
              {periods.length > 0 ? (
                periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              ) : (
                <option value="1">Semester 1</option>
              )}
            </Select>
            <Input
              label="Exam Date"
              type="date"
              error={examForm.formState.errors.examDate?.message}
              {...examForm.register('examDate')}
            />
            <Input
              label="Start Time"
              type="time"
              error={examForm.formState.errors.startTime?.message}
              {...examForm.register('startTime')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Duration (Minutes)"
              type="number"
              error={examForm.formState.errors.durationMinutes?.message}
              {...examForm.register('durationMinutes', {valueAsNumber: true})}
            />
            <Input
              label="Room Number"
              error={examForm.formState.errors.roomNumber?.message}
              {...examForm.register('roomNumber')}
            />
            <Input
              label="Max Score"
              type="number"
              error={examForm.formState.errors.maxScore?.message}
              {...examForm.register('maxScore', {valueAsNumber: true})}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              {...examForm.register('isActive')}
            />
            Active / Upcoming Examination
          </label>

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setExamModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveExamMutation.isPending}>
              {editingExam ? 'Save Changes' : 'Schedule Exam'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create/Edit Score Modal */}
      <Modal
        open={scoreModalOpen}
        onClose={() => {
          setScoreModalOpen(false);
          setEditingScore(null);
        }}
        title={editingScore ? 'Edit Assessment Score' : 'Record Student Score'}
        description="Enter student score for report cards and Top 1–5 academic rankings."
      >
        <form
          onSubmit={scoreForm.handleSubmit((vals) => saveScoreMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Student" {...scoreForm.register('studentId')}>
              <option value="">Select student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.studentCode} — {s.fullName} (G{s.gradeLevel})
                </option>
              ))}
            </Select>
            <Select label="Class Cohort" {...scoreForm.register('classroomId')}>
              <option value="">Select class</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Subject" {...scoreForm.register('subjectId')}>
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select label="Term" {...scoreForm.register('term')}>
              <option value="Semester 1">Semester 1</option>
              <option value="Semester 2">Semester 2</option>
              <option value="Midterm">Midterm</option>
              <option value="Annual">Annual</option>
            </Select>
          </div>

          <Input
            label="Assessment Name"
            placeholder="Midterm Examination"
            error={scoreForm.formState.errors.assessmentName?.message}
            {...scoreForm.register('assessmentName')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Score"
              type="number"
              error={scoreForm.formState.errors.score?.message}
              {...scoreForm.register('score', {valueAsNumber: true})}
            />
            <Input
              label="Max Score"
              type="number"
              error={scoreForm.formState.errors.maxScore?.message}
              {...scoreForm.register('maxScore', {valueAsNumber: true})}
            />
            <Input label="Graded Date" type="date" {...scoreForm.register('gradedDate')} />
          </div>

          <Input label="Teacher Remarks" {...scoreForm.register('remarks')} />

          <div className="pt-2 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setScoreModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveScoreMutation.isPending}>
              {editingScore ? 'Save Changes' : 'Record Score'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingExam)}
        onClose={() => setDeletingExam(null)}
        onConfirm={() => deletingExam && deleteExamMutation.mutate(deletingExam.id)}
        title="Delete Examination"
        message={`Delete ${deletingExam?.examName}?`}
        isLoading={deleteExamMutation.isPending}
      />

      <ConfirmDialog
        open={Boolean(deletingScore)}
        onClose={() => setDeletingScore(null)}
        onConfirm={() => deletingScore && deleteScoreMutation.mutate(deletingScore.id)}
        title="Delete Score Record"
        message={`Remove score entry for ${deletingScore?.studentName || 'this student'}?`}
        isLoading={deleteScoreMutation.isPending}
      />
    </div>
  );
}
