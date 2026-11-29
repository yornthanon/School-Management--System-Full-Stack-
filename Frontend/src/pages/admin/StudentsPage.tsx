import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Download, GraduationCap, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {studentsApi} from '@/src/api/students';
import {Avatar} from '@/src/components/ui/Avatar';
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
import {exportToCsv, formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {Student} from '@/src/types';

const studentSchema = z
  .object({
    username: z.string().min(3, 'Username must be at least 3 characters'),
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    gradeLevel: z.string().min(1, 'Grade level is required'),
    guardianName: z.string().optional(),
    guardianPhone: z.string().optional(),
    dateOfBirth: z.string().min(1, 'Date of birth is required'),
    status: z.enum(['ACTIVE', 'INACTIVE']),
    createLogin: z.boolean().optional(),
    password: z.string().optional(),
  })
  .superRefine((vals, ctx) => {
    if (vals.createLogin && (!vals.password || vals.password.length < 6)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Password must be at least 6 characters',
      });
    }
  });

type StudentFormValues = z.infer<typeof studentSchema>;

export function StudentsPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 50}),
  });

  const {data: studentsPage, isLoading} = useQuery({
    queryKey: ['students', {page, search, classroomId, statusFilter}],
    queryFn: () =>
      studentsApi.list({
        page,
        size: 12,
        search: search || undefined,
        classroomId: classroomId || undefined,
        status: statusFilter || undefined,
        sort: 'studentCode,asc',
      }),
  });

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      username: '',
      fullName: '',
      email: '',
      gradeLevel: '10',
      guardianName: '',
      guardianPhone: '',
      dateOfBirth: '2010-01-01',
      status: 'ACTIVE',
      createLogin: false,
      password: '',
    },
  });

  const createLogin = form.watch('createLogin');

  const saveMutation = useMutation({
    mutationFn: (values: StudentFormValues) =>
      editing ? studentsApi.update(editing.id, values) : studentsApi.create(values),
    onSuccess: () => {
      toast.success(editing ? 'Student updated' : 'Student created');
      queryClient.invalidateQueries({queryKey: ['students']});
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      const parsed = parseApiError(err, 'Failed to save student');
      toast.error(parsed.message);
      Object.entries(parsed.details).forEach(([field, msg]) => {
        if (field in form.getValues()) {
          form.setError(field as keyof StudentFormValues, {message: msg});
        }
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => studentsApi.remove(id),
    onSuccess: () => {
      toast.success('Student removed');
      queryClient.invalidateQueries({queryKey: ['students']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete student').message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      username: '',
      fullName: '',
      email: '',
      gradeLevel: '10',
      guardianName: '',
      guardianPhone: '',
      dateOfBirth: '2010-01-01',
      status: 'ACTIVE',
      createLogin: false,
      password: '',
    });
    setModalOpen(true);
  };

  const openEdit = (student: Student) => {
    setEditing(student);
    form.reset({
      username: student.username,
      fullName: student.fullName,
      email: student.email,
      gradeLevel: student.gradeLevel,
      guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '',
      dateOfBirth: student.dateOfBirth || '2010-01-01',
      status: student.status,
      createLogin: false,
      password: '',
    });
    setModalOpen(true);
  };

  const rows = studentsPage?.content || [];
  const classrooms = classroomsPage?.content || [];

  const columns: TableColumn<Student>[] = [
    {
      key: 'studentCode',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (student) => student.studentCode,
    },
    {
      key: 'fullName',
      header: 'Student',
      render: (student) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={student.fullName} indexOrRole={student.avatarIndex ?? 2} />
          <div>
            <div className="font-medium text-slate-900">{student.fullName}</div>
            <div className="text-xs text-slate-500">{student.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'classroomName',
      header: 'Classroom',
      cellClassName: 'text-slate-700 whitespace-nowrap',
      render: (student) => student.classroomName || 'Unassigned',
    },
    {
      key: 'gradeLevel',
      header: 'Grade',
      cellClassName: 'text-slate-700 tabular-nums whitespace-nowrap',
      render: (student) => `Grade ${student.gradeLevel}`,
    },
    {
      key: 'guardian',
      header: 'Guardian',
      cellClassName: 'text-slate-600',
      render: (student) => (
        <>
          <div>{student.guardianName || '-'}</div>
          <div className="text-xs text-slate-400 font-mono">{student.guardianPhone}</div>
        </>
      ),
    },
    {
      key: 'dateOfBirth',
      header: 'DOB',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (student) => formatIsoDate(student.dateOfBirth),
    },
    {
      key: 'status',
      header: 'Status',
      render: (student) => <StatusText status={student.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (student) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(student)}
            aria-label={`Edit ${student.fullName}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleting(student)}
            aria-label={`Delete ${student.fullName}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Student Directory
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {studentsPage?.totalElements ?? 0} total students
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={() =>
                exportToCsv(
                  `students-${todayIsoDate()}.csv`,
                  rows.map((s) => ({
                    Code: s.studentCode,
                    Name: s.fullName,
                    Email: s.email,
                    Grade: s.gradeLevel,
                    Classroom: s.classroomName || 'Unassigned',
                    Status: s.status,
                  })),
                )
              }
              disabled={rows.length === 0}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>

            <Button onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </Button>
          </div>
        </div>

        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by classroom"
              value={classroomId}
              onChange={(e) => {
                setClassroomId(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              <option value="">All classrooms</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search students"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search name, code, or email..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} cols={8} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No students found"
            description="No student records match your current search or filter criteria."
            actionLabel="Add Student"
            onAction={openCreate}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table data={rows} columns={columns} keyExtractor={(s) => s.id} />
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {rows.map((student) => (
                <div key={student.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={student.fullName}
                        indexOrRole={student.avatarIndex ?? 2}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {student.fullName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {student.studentCode} · {student.classroomName || 'Unassigned'}
                        </p>
                      </div>
                    </div>
                    <StatusText status={student.status} />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button variant="secondary" onClick={() => openEdit(student)}>
                      Edit
                    </Button>
                    <Button variant="danger" onClick={() => setDeleting(student)}>
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              page={studentsPage?.number ?? 0}
              totalPages={studentsPage?.totalPages ?? 1}
              totalElements={studentsPage?.totalElements ?? 0}
              size={studentsPage?.size ?? 12}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Student' : 'Add New Student'}
        description="Maintain student academic identity and guardian contact information."
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              error={form.formState.errors.fullName?.message}
              {...form.register('fullName')}
            />
            <Input
              label="Username"
              disabled={Boolean(editing)}
              error={form.formState.errors.username?.message}
              {...form.register('username')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email"
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <Select label="Grade Level" {...form.register('gradeLevel')}>
              {['9', '10', '11', '12'].map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Guardian Name" {...form.register('guardianName')} />
            <Input label="Guardian Phone" {...form.register('guardianPhone')} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Date of Birth"
              type="date"
              error={form.formState.errors.dateOfBirth?.message}
              {...form.register('dateOfBirth')}
            />
            <Select label="Status" {...form.register('status')}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>

          {!editing?.userId ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-[#4F5DF5] focus:ring-[#4F5DF5]"
                  {...form.register('createLogin')}
                />
                <span>Create login account (Student portal access)</span>
              </label>

              {createLogin ? (
                <Input
                  label="Login Password"
                  type="password"
                  placeholder="At least 6 characters"
                  error={form.formState.errors.password?.message}
                  {...form.register('password')}
                />
              ) : null}
            </div>
          ) : null}

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending
                ? 'Saving...'
                : editing
                  ? 'Save Changes'
                  : 'Create Student'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Student"
        message={`Are you sure you want to remove ${deleting?.fullName}? This will also remove their classroom enrollments, grades, and attendance logs.`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
