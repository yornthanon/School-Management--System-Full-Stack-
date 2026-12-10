import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {useNavigate} from 'react-router-dom';
import {
  Building2,
  Calendar,
  Download,
  Eye,
  Pencil,
  Plus,
  School,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {teachersApi} from '@/src/api/teachers';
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
import {
  cn,
  downloadTextFile,
  exportToCsv,
  formatEducationLevelLabel,
  formatStreamLabel,
  parseCsvRows,
  todayIsoDate,
} from '@/src/lib/utils';
import type {AcademicStream, Classroom, EducationLevel} from '@/src/types';

const ALL_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const LEVEL_FILTERS: Array<{key: string; label: string; grades: string[]}> = [
  {key: 'ALL', label: 'All Levels', grades: ALL_GRADES},
  {key: 'PRIMARY', label: 'Primary (1–6)', grades: ['1', '2', '3', '4', '5', '6']},
  {key: 'LOWER_SECONDARY', label: 'Lower Secondary (7–9)', grades: ['7', '8', '9']},
  {key: 'UPPER_SECONDARY', label: 'Upper Secondary (10–12)', grades: ['10', '11', '12']},
];

const levelOf = (grade: string): EducationLevel => {
  const num = Number.parseInt(grade, 10);
  if (num >= 1 && num <= 6) return 'PRIMARY';
  if (num >= 7 && num <= 9) return 'LOWER_SECONDARY';
  return 'UPPER_SECONDARY';
};

const classroomSchema = z.object({
  name: z.string().min(2, 'Class name is required'),
  grade: z.string().min(1, 'Grade is required'),
  stream: z.enum(['GENERAL', 'SCIENCE', 'SOCIAL_SCIENCE']),
  attendanceMode: z.enum(['DAILY', 'PER_PERIOD']),
  academicYear: z.string().min(4, 'Academic year is required'),
  roomNumber: z.string().min(1, 'Room number is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1').max(120),
  homeroomTeacherId: z.string().optional(),
});

type ClassroomFormValues = z.infer<typeof classroomSchema>;

const CLASS_CSV_TEMPLATE =
  'name,grade,stream,attendanceMode,academicYear,roomNumber,capacity\nGrade 7-B,7,GENERAL,PER_PERIOD,2026-2027,Room 204,35\nGrade 11-B,11,SCIENCE,PER_PERIOD,2026-2027,Room 305,36\n';

export function ClassroomsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const {t} = useLanguage();

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [gradeFilter, setGradeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [viewing, setViewing] = useState<Classroom | null>(null);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [deleting, setDeleting] = useState<Classroom | null>(null);

  const {data: classroomsPage, isLoading} = useQuery({
    queryKey: ['classrooms', 'directory'],
    queryFn: () =>
      classroomsApi.list({
        page: 0,
        size: 100,
        sort: 'name,asc',
      }),
  });

  const {data: teachersPage} = useQuery({
    queryKey: ['teachers', 'dropdown'],
    queryFn: () => teachersApi.list({size: 100}),
  });

  const form = useForm<ClassroomFormValues>({
    resolver: zodResolver(classroomSchema),
    defaultValues: {
      name: '',
      grade: '10',
      stream: 'GENERAL',
      attendanceMode: 'PER_PERIOD',
      academicYear: '2026-2027',
      roomNumber: 'Room 101',
      capacity: 35,
      homeroomTeacherId: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: ClassroomFormValues) => {
      const payload = {
        ...vals,
        educationLevel: levelOf(vals.grade),
        homeroomTeacherId: vals.homeroomTeacherId ? Number(vals.homeroomTeacherId) : undefined,
      };
      return editing ? classroomsApi.update(editing.id, payload) : classroomsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Class updated' : 'Class created');
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      queryClient.invalidateQueries({queryKey: ['rooms']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to save class').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => classroomsApi.remove(id),
    onSuccess: () => {
      toast.success('Class deleted');
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      queryClient.invalidateQueries({queryKey: ['rooms']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete class').message);
    },
  });

  const allClassrooms = classroomsPage?.content || [];
  const teachers = teachersPage?.content || [];

  const filteredClassrooms = useMemo(() => {
    let list = allClassrooms;
    if (levelFilter !== 'ALL') {
      const allowedGrades = LEVEL_FILTERS.find((f) => f.key === levelFilter)?.grades || [];
      list = list.filter((c) => allowedGrades.includes(c.grade));
    }
    if (gradeFilter) {
      list = list.filter((c) => c.grade === gradeFilter);
    }
    if (statusFilter === 'FULL') {
      list = list.filter((c) => (c.studentCount ?? 0) >= c.capacity);
    } else if (statusFilter === 'AVAILABLE') {
      list = list.filter((c) => (c.studentCount ?? 0) < c.capacity);
    }
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(s) ||
          c.roomNumber.toLowerCase().includes(s) ||
          (c.homeroomTeacherName || '').toLowerCase().includes(s) ||
          `grade ${c.grade}`.includes(s),
      );
    }
    return list;
  }, [allClassrooms, levelFilter, gradeFilter, statusFilter, search]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filteredClassrooms.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedClassrooms = filteredClassrooms.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const kpi = useMemo(() => {
    const total = allClassrooms.length;
    const totalSeats = allClassrooms.reduce((sum, c) => sum + (c.capacity || 0), 0);
    const enrolled = allClassrooms.reduce((sum, c) => sum + (c.studentCount ?? 0), 0);
    const activeCohorts = allClassrooms.filter((c) => c.academicYear === '2026-2027').length || total;
    return {total, totalSeats, enrolled, activeCohorts};
  }, [allClassrooms]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      grade: '10',
      stream: 'GENERAL',
      attendanceMode: 'PER_PERIOD',
      academicYear: '2026-2027',
      roomNumber: 'Room 101',
      capacity: 35,
      homeroomTeacherId: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Classroom) => {
    setEditing(c);
    form.reset({
      name: c.name,
      grade: c.grade,
      stream: (c.stream as AcademicStream) || 'GENERAL',
      attendanceMode: c.attendanceMode ?? 'PER_PERIOD',
      academicYear: c.academicYear,
      roomNumber: c.roomNumber,
      capacity: c.capacity,
      homeroomTeacherId: c.homeroomTeacherId ? String(c.homeroomTeacherId) : '',
    });
    setModalOpen(true);
  };

  const handleCsvImport = async () => {
    const rows = parseCsvRows(csvText);
    if (!rows.length) {
      toast.error('Paste CSV rows with a valid header first');
      return;
    }
    setImporting(true);
    let created = 0;
    try {
      for (const row of rows) {
        if (!row.name || !row.grade) continue;
        await classroomsApi.create({
          name: row.name,
          grade: row.grade,
          educationLevel: levelOf(row.grade),
          stream: (row.stream as AcademicStream) || 'GENERAL',
          attendanceMode: row.attendanceMode === 'DAILY' ? 'DAILY' : 'PER_PERIOD',
          academicYear: row.academicYear || '2026-2027',
          roomNumber: row.roomNumber || 'TBD',
          capacity: Number(row.capacity) || 35,
        });
        created += 1;
      }
      toast.success(`Imported ${created} class(es)`);
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      queryClient.invalidateQueries({queryKey: ['rooms']});
      setImportOpen(false);
      setCsvText('');
    } catch (err) {
      toast.error(parseApiError(err, 'Failed to import classes').message);
    } finally {
      setImporting(false);
    }
  };

  const columns: TableColumn<Classroom>[] = [
    {
      key: 'id',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (cls) => `CLS-${String(cls.id).padStart(3, '0')}`,
    },
    {
      key: 'name',
      header: 'Class Name',
      render: (cls) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{cls.name}</div>
          <div className="text-[11px] text-slate-500">{formatStreamLabel(cls.stream)}</div>
        </div>
      ),
    },
    {
      key: 'grade',
      header: 'Grade & Level',
      cellClassName: 'whitespace-nowrap',
      render: (cls) => (
        <div>
          <div className="text-xs font-medium text-slate-800 tabular-nums">Grade {cls.grade}</div>
          <div className="text-[11px] text-slate-500">
            {formatEducationLevelLabel(cls.educationLevel || levelOf(cls.grade))}
          </div>
        </div>
      ),
    },
    {
      key: 'homeroomTeacherName',
      header: 'Homeroom Teacher',
      cellClassName: 'text-xs text-slate-700 whitespace-nowrap',
      render: (cls) => cls.homeroomTeacherName || 'Unassigned',
    },
    {
      key: 'roomNumber',
      header: 'Room',
      cellClassName: 'text-xs font-mono text-slate-700 whitespace-nowrap',
      render: (cls) => cls.roomNumber,
    },
    {
      key: 'attendanceMode',
      header: 'Roll Call Mode',
      cellClassName: 'text-xs text-slate-600 whitespace-nowrap',
      render: (cls) => (cls.attendanceMode === 'DAILY' ? 'Daily' : 'Per Period'),
    },
    {
      key: 'capacity',
      header: 'Occupancy',
      cellClassName: 'whitespace-nowrap',
      render: (cls) => {
        const count = cls.studentCount ?? 0;
        const pct = Math.min(100, Math.round((count / Math.max(cls.capacity, 1)) * 100));
        return (
          <div className="min-w-[105px]">
            <div className="flex items-center justify-between text-xs tabular-nums text-slate-700">
              <span className="font-medium">
                {count}/{cls.capacity}
              </span>
              <span className="text-[11px] text-slate-400">{pct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full',
                  pct >= 95 ? 'bg-amber-500' : 'bg-indigo-600',
                )}
                style={{width: `${pct}%`}}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'academicYear',
      header: 'Academic Year',
      cellClassName: 'text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap',
      render: (cls) => cls.academicYear,
    },
    {
      key: 'status',
      header: 'Status',
      cellClassName: 'whitespace-nowrap',
      render: (cls) => {
        const isFull = (cls.studentCount ?? 0) >= cls.capacity;
        return (
          <span
            className={cn(
              'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
              isFull
                ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
            )}
          >
            {isFull ? 'Full' : 'Active'}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (cls) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewing(cls)}
            aria-label={`View ${cls.name}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            View
          </button>
          <button
            type="button"
            onClick={() => navigate(`/admin/rooms?classroomFilter=${cls.id}`)}
            className="text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            Room
          </button>
          <button
            type="button"
            onClick={() => openEdit(cls)}
            aria-label={`Edit ${cls.name}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleting(cls)}
            aria-label={`Delete ${cls.name}`}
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
            {t.admin.classrooms.title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t.admin.classrooms.subtitle}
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
            {t.admin.classrooms.addButton}
          </Button>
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
                aria-label="Search classes"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search class, room, teacher..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by education level"
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {LEVEL_FILTERS.map((lf) => (
                <option key={lf.key} value={lf.key}>
                  {lf.label}
                </option>
              ))}
            </select>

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

            <select
              aria-label="Filter by occupancy status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="ALL">All Status</option>
              <option value="AVAILABLE">Seats Available</option>
              <option value="FULL">Full Capacity</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setCsvText('');
                setImportOpen(true);
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </Button>
            <Button
              variant="secondary"
              disabled={filteredClassrooms.length === 0}
              onClick={() =>
                exportToCsv(
                  `classes-${todayIsoDate()}.csv`,
                  filteredClassrooms.map((c) => ({
                    ID: `CLS-${String(c.id).padStart(3, '0')}`,
                    Name: c.name,
                    Grade: c.grade,
                    Level: c.educationLevel || levelOf(c.grade),
                    Stream: c.stream || 'GENERAL',
                    AttendanceMode: c.attendanceMode || 'PER_PERIOD',
                    AcademicYear: c.academicYear,
                    Room: c.roomNumber,
                    Enrolled: c.studentCount ?? 0,
                    Capacity: c.capacity,
                    HomeroomTeacher: c.homeroomTeacherName || 'Unassigned',
                  })),
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={9} />
          </div>
        ) : pagedClassrooms.length === 0 ? (
          <EmptyState
            icon={School}
            title="No classes found"
            description="No class records match your current search or filter criteria."
            actionLabel="Add Class"
            onAction={openCreate}
          />
        ) : (
          <>
            <Table data={pagedClassrooms} columns={columns} keyExtractor={(c) => c.id} />
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalElements={filteredClassrooms.length}
              size={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* View Class Details Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.name} (Grade ${viewing.grade})` : 'Class Details'}
        description={
          viewing
            ? `${formatEducationLevelLabel(viewing.educationLevel || levelOf(viewing.grade))} · Academic Year ${viewing.academicYear}`
            : undefined
        }
      >
        {viewing ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Room Number', viewing.roomNumber],
                ['Homeroom Teacher', viewing.homeroomTeacherName || 'Unassigned'],
                ['Academic Stream', formatStreamLabel(viewing.stream)],
                ['Roll Call Mode', viewing.attendanceMode === 'DAILY' ? 'Daily' : 'Per Period'],
                ['Enrolled Students', `${viewing.studentCount ?? 0} / ${viewing.capacity}`],
                ['Academic Year', viewing.academicYear],
              ].map(([label, val]) => (
                <div key={label} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className="font-medium text-slate-900 mt-0.5 tabular-nums">{val}</div>
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setViewing(null)}>
                Close
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const id = viewing.id;
                  setViewing(null);
                  navigate(`/admin/classrooms/${id}`);
                }}
              >
                Open Roster
              </Button>
              <Button
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
              >
                Edit Class
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add/Edit Class Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Class' : 'Add Class'}
        description="Configure class name, K–12 grade, stream, room, and homeroom teacher."
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Class Name"
              placeholder="Grade 10-A"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Select label="Grade (1–12)" {...form.register('grade')}>
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Academic Stream" {...form.register('stream')}>
              <option value="GENERAL">General Track</option>
              <option value="SCIENCE">Science Track</option>
              <option value="SOCIAL_SCIENCE">Social Science Track</option>
            </Select>
            <Select label="Attendance Mode" {...form.register('attendanceMode')}>
              <option value="PER_PERIOD">Per-Period Roll Call</option>
              <option value="DAILY">Daily Roll Call</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Room Number"
              error={form.formState.errors.roomNumber?.message}
              {...form.register('roomNumber')}
            />
            <Input
              label="Capacity"
              type="number"
              error={form.formState.errors.capacity?.message}
              {...form.register('capacity', {valueAsNumber: true})}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Academic Year"
              error={form.formState.errors.academicYear?.message}
              {...form.register('academicYear')}
            />
            <Select label="Homeroom Teacher" {...form.register('homeroomTeacherId')}>
              <option value="">Unassigned</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} ({t.subject})
                </option>
              ))}
            </Select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Save Class'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Classes (CSV)"
        description="Upload a CSV file or paste rows matching the template columns."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setCsvText(String(reader.result || ''));
                reader.readAsText(file);
              }}
              className="text-xs text-slate-600"
            />
            <button
              type="button"
              onClick={() => downloadTextFile('classes-template.csv', CLASS_CSV_TEMPLATE)}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Download CSV template
            </button>
          </div>
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={CLASS_CSV_TEMPLATE}
            className="w-full px-3 py-2 font-mono text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Close
            </Button>
            <Button onClick={handleCsvImport} isLoading={importing} disabled={!csvText.trim()}>
              Import Classes
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Class"
        message={`Delete ${deleting?.name}? All student enrollments for this class will be removed.`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
