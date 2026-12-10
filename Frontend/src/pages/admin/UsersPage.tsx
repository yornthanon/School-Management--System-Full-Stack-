import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {KeyRound, Plus, Search, ShieldCheck, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {usersApi} from '@/src/api/users';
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
import type {Role, User} from '@/src/types';

const createUserSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT']),
});

type CreateUserValues = z.infer<typeof createUserSchema>;

export function UsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleting, setDeleting] = useState<User | null>(null);

  const {data, isLoading} = useQuery({
    queryKey: ['users', {page, search, roleFilter}],
    queryFn: () =>
      usersApi.list({
        page,
        size: 12,
        search: search || undefined,
        role: roleFilter || undefined,
      }),
  });

  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      username: '',
      fullName: '',
      email: '',
      password: '',
      role: 'TEACHER',
    },
  });

  const createMutation = useMutation({
    mutationFn: (vals: CreateUserValues) => usersApi.create(vals),
    onSuccess: () => {
      toast.success('User account created');
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['teachers']});
      queryClient.invalidateQueries({queryKey: ['students']});
      setCreateOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err, 'Failed to create user');
      toast.error(parsed.message);
      Object.entries(parsed.details).forEach(([field, msg]) => {
        if (field in form.getValues()) {
          form.setError(field as keyof CreateUserValues, {message: msg});
        }
      });
    },
  });

  const resetPwdMutation = useMutation({
    mutationFn: () => usersApi.changePassword(resetTarget!.id, newPassword),
    onSuccess: () => {
      toast.success('Password reset successfully');
      setResetTarget(null);
      setNewPassword('');
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to reset password').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => usersApi.remove(id),
    onSuccess: () => {
      toast.success('User deleted');
      queryClient.invalidateQueries({queryKey: ['users']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete user').message);
    },
  });

  const rows = data?.content || [];

  const columns: TableColumn<User>[] = [
    {
      key: 'user',
      header: 'User',
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={u.fullName} indexOrRole={u.role} />
          <div>
            <div className="font-medium text-slate-900">{u.fullName}</div>
            <div className="text-xs text-slate-500">{u.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'username',
      header: 'Username',
      cellClassName: 'font-mono text-xs text-slate-600',
      render: (u) => u.username,
    },
    {
      key: 'role',
      header: 'Role',
      cellClassName: 'font-medium text-slate-700',
      render: (u) => u.role,
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <StatusText status={u.active === false ? 'INACTIVE' : 'ACTIVE'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setResetTarget(u);
              setNewPassword('');
            }}
            aria-label={`Reset password for ${u.fullName}`}
            title="Reset password"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleting(u)}
            aria-label={`Delete ${u.fullName}`}
            title="Delete user"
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
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                User Accounts & Roles
              </h2>
              <p className="text-xs text-slate-500">
                Create and manage Admin, Teacher, and Student login credentials
              </p>
            </div>
          </div>

          <Button
            onClick={() => {
              form.reset({username: '', fullName: '', email: '', password: '', role: 'TEACHER'});
              setCreateOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Create User
          </Button>
        </div>

        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(0);
            }}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
          >
            <option value="">All roles</option>
            {(['ADMIN', 'TEACHER', 'STUDENT'] as Role[]).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search users"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search user..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No users found"
            description="Create accounts for teachers, students, or additional administrators."
            actionLabel="Create User"
            onAction={() => setCreateOpen(true)}
          />
        ) : (
          <>
            <Table data={rows} columns={columns} keyExtractor={(u) => u.id} />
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
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create User Account"
        description="Assign an explicit role and initial sign-in password."
      >
        <form
          onSubmit={form.handleSubmit((vals) => createMutation.mutate(vals))}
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
              error={form.formState.errors.username?.message}
              {...form.register('username')}
            />
          </div>

          <Input
            label="Email"
            type="email"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Role" {...form.register('role')}>
              <option value="TEACHER">Teacher</option>
              <option value="STUDENT">Student</option>
              <option value="ADMIN">Admin</option>
            </Select>
            <Input
              label="Initial Password"
              type="password"
              error={form.formState.errors.password?.message}
              {...form.register('password')}
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.fullName}`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <Input
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 6 characters"
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button
              size="md"
              disabled={newPassword.length < 6}
              isLoading={resetPwdMutation.isPending}
              onClick={() => resetPwdMutation.mutate()}
            >
              {resetPwdMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete User Account"
        message={`Delete account for ${deleting?.fullName} (${deleting?.username})?`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
