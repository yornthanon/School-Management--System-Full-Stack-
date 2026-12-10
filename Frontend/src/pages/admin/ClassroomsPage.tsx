import {useState, useMemo} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Calendar, Download, GraduationCap, MoreVertical, Plus, Search, School, Upload} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {teachersApi} from '@/src/api/teachers';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {StatusText} from '@/src/components/ui/StatusText';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import type {Classroom} from '@/src/types';

const ALL_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const LEVEL_FILTERS: Array<{key: string; label: string; grades: string[]}> = [
  {key: 'ALL', label: 'All', grades: ALL_GRADES},
  {key: 'PRIMARY', label: 'Primary', grades: ['1', '2', '3', '4', '5', '6']},
  {key: 'LOWER_SECONDARY', label: 'Middle', grades: ['7', '8', '9']},
  {key: 'UPPER_SECONDARY', label: 'High', grades: ['10', '11', '12']},
];

const levelOf = (grade: string): string => {
  const num = Number.parseInt(grade, 10);
  if (num >= 1 && num <= 6) return 'PRIMARY';
  if (num >= 7 && num <= 9) return 'LOWER_SECONDARY';
  return 'UPPER_SECONDARY';
};

const levelLabel = (level: string): string => {
  if (level === 'PRIMARY') return 'Primary (1–6)';
  if (level === 'LOWER_SECONDARY') return 'Middle (7–9)';
  return 'High (10–12)';
};

const classroomSchema = z.object({
  name: z.string().min(2, 'Class name is required'),
  grade: z.string().min(1, 'Grade is required'),
  attendanceMode: z.enum(['DAILY', 'PER_PERIOD']),
  academicYear: z.string().min(4, 'Academic year is required'),
  roomNumber: z.string().min(1, 'Room number is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1').max(100),
  homeroomTeacherId: z.string().optional(),
  imageUrl: z.string().optional(),
});

type ClassroomFormValues = z.infer<typeof classroomSchema>;

export function ClassroomsPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [deleting, setDeleting] = useState<Classroom | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const {data: classroomsPage, isLoading} = useQuery({
    queryKey: ['classrooms', {page, search}],
    queryFn: () =>
      classroomsApi.list({
        page,
        size: 12,
        search: search || undefined,
        sort: 'name,asc',
      }),
  });

  const {data: teachersPage} = useQuery({
    queryKey: ['teachers', 'dropdown'],
    queryFn: () => teachersApi.list({size: 50}),
  });

  const form = useForm<ClassroomFormValues>({
    resolver: zodResolver(classroomSchema),
    defaultValues: {
      name: '',
      grade: '10',
      attendanceMode: 'PER_PERIOD',
      academicYear: '2026-2027',
      roomNumber: 'Room 101',
      capacity: 30,
      homeroomTeacherId: '',
      imageUrl: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: ClassroomFormValues) => {
      const payload = {
        ...vals,
        homeroomTeacherId: vals.homeroomTeacherId ? Number(vals.homeroomTeacherId) : undefined,
        imageUrl: vals.imageUrl,
      };
      return editing ? classroomsApi.update(editing.id, payload) : classroomsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Class updated' : 'Class created');
      queryClient.invalidateQueries({queryKey: ['classrooms']});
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
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete class').message);
    },
  });

  const classrooms = useMemo(() => {
    let list = classroomsPage?.content || [];
    if (levelFilter !== 'ALL') {
      list = list.filter((c) => LEVEL_FILTERS.find((f) => f.key === levelFilter)?.grades.includes(c.grade));
    }
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(s) ||
          c.roomNumber.toLowerCase().includes(s) ||
          (c.homeroomTeacherName || '').toLowerCase().includes(s),
      );
    }
    return list;
  }, [classroomsPage, search, levelFilter]);
  const teachers = teachersPage?.content || [];

  const columns: TableColumn<Classroom>[] = [
    {
      key: 'id',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (cls) => String(cls.id),
    },
    {
      key: 'name',
      header: 'Name',
      cellClassName: 'text-slate-700 whitespace-nowrap',
      render: (cls) => cls.name,
    },
    {
      key: 'level',
      header: 'Level',
      cellClassName: 'text-slate-700 whitespace-nowrap',
      render: (cls) => levelLabel(levelOf(cls.grade)),
    },
    {
      key: 'homeroomTeacherName',
      header: 'Homeroom Teacher',
      cellClassName: 'text-slate-700 whitespace-nowrap',
      render: (cls) => cls.homeroomTeacherName || 'Unassigned',
    },
    {
      key: 'roomNumber',
      header: 'Room',
      cellClassName: 'text-slate-700 whitespace-nowrap',
      render: (cls) => cls.roomNumber,
    },
    {
      key: 'grade',
      header: 'Grade',
      cellClassName: 'text-slate-700 tabular-nums whitespace-nowrap',
      render: (cls) => `Grade ${cls.grade}`,
    },
    {
      key: 'capacity',
      header: 'Capacity',
      cellClassName: 'text-slate-700 tabular-nums whitespace-nowrap',
      render: (cls) => String(cls.capacity),
    },
    {
      key: 'status',
      header: 'Status',
      cellClassName: 'whitespace-nowrap',
      render: () => <StatusText status="ACTIVE" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (cls) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(cls)}
            aria-label={`View ${cls.name}`}
            className="text-xs text-slate-600 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] px-2 py-1.5 rounded-lg transition-colors"
          >
            View
          </button>
          <button
            type="button"
            onClick={() => openEdit(cls)}
            aria-label={`Edit ${cls.name}`}
            className="ml-1 text-xs text-slate-600 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] px-2 py-1.5 rounded-lg transition-colors"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleting(cls)}
            aria-label={`Delete ${cls.name}`}
            className="ml-1 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const openCreate = () => {
    setEditing(null);
    setImageFile(null);
    setImagePreview(null);
    form.reset({
      name: '',
      grade: '10',
      attendanceMode: 'PER_PERIOD',
      academicYear: '2026-2027',
      roomNumber: 'Room 101',
      capacity: 30,
      homeroomTeacherId: '',
      imageUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Classroom) => {
    setEditing(c);
    setImageFile(null);
    setImagePreview(c.imageUrl || null);
    form.reset({
      name: c.name,
      grade: c.grade,
      attendanceMode: c.attendanceMode ?? 'DAILY',
      academicYear: c.academicYear,
      roomNumber: c.roomNumber,
      capacity: c.capacity,
      homeroomTeacherId: c.homeroomTeacherId ? String(c.homeroomTeacherId) : '',
      imageUrl: c.imageUrl || '',
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search classes"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search class name, room, teacher..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2">
            <Select
              label="Level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="w-48"
            >
              <option value="ALL">All Levels</option>
              {LEVEL_FILTERS.filter(f => f.key !== 'ALL').map((lf) => (
                <option key={lf.key} value={lf.key}>
                  {lf.label}
                </option>
              ))}
            </Select>

            <Select label="Classroom" value="" onChange={() => {}}>
              <option value="">All Classrooms</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            <Select label="Status" value="ALL">
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DROPPED">Dropped</option>
              <option value="GRADUATED">Graduated</option>
            </Select>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(true);
                setEditing(null);
                form.reset({
                  name: '',
                  grade: '10',
                  attendanceMode: 'PER_PERIOD',
                  academicYear: '2026-2027',
                  roomNumber: 'Room 101',
                  capacity: 30,
                  homeroomTeacherId: '',
                  imageUrl: '',
                });
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </Button>

            <Button variant="secondary">
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={10} />
          </div>
        ) : classrooms.length === 0 ? (
          <div className="p-8 text-center">
            <EmptyState
              icon={School}
              title="No classes found"
              description="No class records match your current search or filter criteria."
              actionLabel="Add Class"
              onAction={openCreate}
            />
          </div>
        ) : (
          <>
            <Table data={classrooms} columns={columns} keyExtractor={(c) => c.id} />

            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500 font-medium">
                Showing {classrooms.length} of {classroomsPage?.totalElements ?? 0}
              </div>
              <Pagination
                page={classroomsPage?.number ?? 0}
                totalPages={classroomsPage?.totalPages ?? 1}
                totalElements={classroomsPage?.totalElements ?? 0}
                size={classroomsPage?.size ?? 12}
                onPageChange={setPage}
              />
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page <= 0}
                  className="px-2 py-1 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page + 1 >= (classroomsPage?.totalPages ?? 1)}
                  className="px-2 py-1 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Class Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Class' : 'Add Class'}
        description="Manage class name, grade, level, and homeroom teacher."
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
            <Select
              label="Grade (1–12)"
              value={form.watch('grade')}
              onChange={(e) => {
                form.setValue('grade', e.target.value);
              }}
            >
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-slate-700">Room Image</label>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setImageFile(file);
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = reader.result as string;
                      setImagePreview(dataUrl);
                      form.setValue('imageUrl', dataUrl);
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="block w-full text-sm text-slate-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-full file:border-0
                    file:text-sm file:font-semibold
                    file:bg-[#EEF1FF] file:text-[#4F5DF5]
                    hover:file:bg-[#4F5DF5] hover:file:text-white"
                />
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="w-16 h-16 rounded-lg object-cover border border-slate-200" />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center">
                    <School className="w-5 h-5 text-slate-400" />
                  </div>
                )}
              </div>
            </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Attendance Mode" {...form.register('attendanceMode')}>
              <option value="DAILY">Daily Roll Call</option>
              <option value="PER_PERIOD">Per-Period Roll Call</option>
            </Select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Class'}
            </Button>
          </div>
        </form>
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

function cn(...classes: (string | undefined | null | boolean)[]): string {
  return classes.filter(Boolean).join(' ');
}
