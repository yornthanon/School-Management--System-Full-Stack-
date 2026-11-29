import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Pencil, Plus, Search, Trash2, UserCheck} from 'lucide-react';
import {toast} from 'sonner';
import {teachersApi} from '@/src/api/teachers';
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
import {formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {Teacher} from '@/src/types';

const teacherSchema = z
  .object({
    username: z.string().min(3, 'Username must be at least 3 characters'),
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Valid email is required'),
    subject: z.string().min(2, 'Primary subject is required'),
    department: z.string().min(2, 'Department is required'),
    phone: z.string().optional(),
    hireDate: z.string().min(1, 'Hire date is required'),
    status: z.enum(['ACTIVE', 'ON_LEAVE']),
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

type TeacherFormValues = z.infer<typeof teacherSchema>;

export function TeachersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [deleting, setDeleting] = useState<Teacher | null>(null);

  const {data, isLoading} = useQuery({
    queryKey: ['teachers', {page, search}],
    queryFn: () =>
      teachersApi.list({
        page,
        size: 12,
        search: search || undefined,
        sort: 'teacherCode,asc',
      }),
  });

  const form = useForm<TeacherFormValues>({
    resolver: zodResolver(teacherSchema),
    defaultValues: {
      username: '',
      fullName: '',
      email: '',
      subject: '',
      department: 'STEM',
      phone: '',
      hireDate: todayIsoDate(),
      status: 'ACTIVE',
      createLogin: false,
      password: '',
    },
  });

  const createLogin = form.watch('createLogin');

  const saveMutation = useMutation({
    mutationFn: (vals: TeacherFormValues) =>
      editing ? teachersApi.update(editing.id, vals) : teachersApi.create(vals),
    onSuccess: () => {
      toast.success(editing ? 'Teacher updated' : 'Teacher added');
      queryClient.invalidateQueries({queryKey: ['teachers']});
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      const parsed = parseApiError(err, 'Failed to save teacher');
      toast.error(parsed.message);
      Object.entries(parsed.details).forEach(([field, msg]) => {
        if (field in form.getValues()) {
          form.setError(field as keyof TeacherFormValues, {message: msg});
        }
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => teachersApi.remove(id),
    onSuccess: () => {
      toast.success('Teacher deleted');
      queryClient.invalidateQueries({queryKey: ['teachers']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete teacher').message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      username: '',
      fullName: '',
      email: '',
      subject: '',
      department: 'STEM',
      phone: '',
      hireDate: todayIsoDate(),
      status: 'ACTIVE',
      createLogin: false,
      password: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    form.reset({
      username: t.username,
      fullName: t.fullName,
      email: t.email,
      subject: t.subject,
      department: t.department,
      phone: t.phone || '',
      hireDate: t.hireDate || todayIsoDate(),
      status: t.status,
      createLogin: false,
      password: '',
    });
    setModalOpen(true);
  };

  const rows = data?.content || [];

  const columns: TableColumn<Teacher>[] = [
    {
      key: 'teacherCode',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (teacher) => teacher.teacherCode,
    },
    {
      key: 'fullName',
      header: 'Teacher',
      render: (teacher) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={teacher.fullName} indexOrRole={teacher.avatarIndex ?? 1} />
          <div>
            <div className="font-medium text-slate-900">{teacher.fullName}</div>
            <div className="text-xs text-slate-500">{teacher.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      cellClassName: 'font-medium text-slate-700',
      render: (teacher) => teacher.subject,
    },
    {
      key: 'department',
      header: 'Department',
      cellClassName: 'text-slate-600',
      render: (teacher) => teacher.department,
    },
    {
      key: 'hireDate',
      header: 'Hire Date',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (teacher) => formatIsoDate(teacher.hireDate),
    },
    {
      key: 'status',
      header: 'Status',
      render: (teacher) => <StatusText status={teacher.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (teacher) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(teacher)}
            aria-label={`Edit ${teacher.fullName}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleting(teacher)}
            aria-label={`Delete ${teacher.fullName}`}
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
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">Faculty Roster</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {data?.totalElements ?? 0} faculty members
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search teachers"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search teacher or subject..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>

            <Button onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" />
              Add Teacher
            </Button>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="No teachers found"
            description="Add faculty members to assign subjects and homeroom classrooms."
            actionLabel="Add Teacher"
            onAction={openCreate}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table data={rows} columns={columns} keyExtractor={(t) => t.id} />
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {rows.map((teacher) => (
                <div key={teacher.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={teacher.fullName}
                      indexOrRole={teacher.avatarIndex ?? 1}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {teacher.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {teacher.subject} · {teacher.department}
                      </p>
                    </div>
                  </div>
                  <StatusText status={teacher.status} />
                </div>
              ))}
            </div>

            <Pagination
              page={data?.number ?? 0}
              totalPages={data?.totalPages ?? 1}
              totalElements={data?.totalElements ?? 0}
              size={data?.size ?? 12}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Teacher' : 'Add Teacher'}
        description="Manage faculty assignments, contact emails, and active teaching status."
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
            <Input
              label="Primary Subject"
              placeholder="Mathematics"
              error={form.formState.errors.subject?.message}
              {...form.register('subject')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone"
              placeholder="+1 (555) 210-4400"
              error={form.formState.errors.phone?.message}
              {...form.register('phone')}
            />
            <Input
              label="Department"
              error={form.formState.errors.department?.message}
              {...form.register('department')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Hire Date"
              type="date"
              error={form.formState.errors.hireDate?.message}
              {...form.register('hireDate')}
            />
            <Select label="Status" {...form.register('status')}>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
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
                <span>Create login account (Teacher portal access)</span>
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
              {saveMutation.isPending ? 'Saving...' : 'Save Teacher'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Teacher"
        message={`Remove ${deleting?.fullName} from the faculty roster?`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
