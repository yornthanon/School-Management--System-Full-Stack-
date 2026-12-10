import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {
  Briefcase,
  Calendar,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import {toast} from 'sonner';
import {teachersApi} from '@/src/api/teachers';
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
import {
  cn,
  downloadTextFile,
  exportToCsv,
  formatIsoDate,
  parseCsvRows,
  todayIsoDate,
} from '@/src/lib/utils';
import type {Teacher} from '@/src/types';

const teacherSchema = z
  .object({
    username: z.string().min(3, 'Username must be at least 3 characters'),
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Valid email is required'),
    subject: z.string().min(2, 'Primary subject is required'),
    department: z.string().min(2, 'Department is required'),
    qualifications: z.string().optional(),
    specialization: z.string().optional(),
    phone: z.string().optional(),
    hireDate: z.string().min(1, 'Hire date is required'),
    dateOfBirth: z.string().optional(),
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

const TEACHER_CSV_TEMPLATE =
  'fullName,email,username,subject,department,qualifications,specialization,phone,hireDate,dateOfBirth,status\nVannak Meas,vannak.meas@school.local,vannak.meas,Physics,STEM,M.Sc. Physics,Upper Secondary Mechanics,012-400-881,2026-09-01,1985-05-12,ACTIVE\n';

export function TeachersPage() {
  const queryClient = useQueryClient();
  const {t} = useLanguage();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importResult, setImportResult] = useState<{
    createdCount: number;
    errors: Array<{row: number; message: string}>;
  } | null>(null);
  const [viewing, setViewing] = useState<Teacher | null>(null);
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
      qualifications: 'B.Ed.',
      specialization: '',
      phone: '',
      hireDate: todayIsoDate(),
      dateOfBirth: '1988-01-01',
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
      toast.success(
        editing ? t.admin.teachers.teacherUpdated : t.admin.teachers.teacherAdded,
      );
      queryClient.invalidateQueries({queryKey: ['teachers']});
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      const parsed = parseApiError(err, t.admin.teachers.failedToSave);
      toast.error(parsed.message);
      Object.entries(parsed.details).forEach(([field, msg]) => {
        if (field in form.getValues()) {
          form.setError(field as keyof TeacherFormValues, {message: msg});
        }
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: (rowsToImport: Array<Record<string, string>>) =>
      teachersApi.importCsvRows(rowsToImport),
    onSuccess: (res) => {
      setImportResult({createdCount: res.createdCount, errors: res.errors});
      if (res.createdCount > 0) {
        toast.success(`${res.createdCount} ${t.admin.teachers.importedCount}`);
        queryClient.invalidateQueries({queryKey: ['teachers']});
        queryClient.invalidateQueries({queryKey: ['users']});
        queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      }
      if (res.errors.length > 0) {
        toast.warning(`${res.errors.length} row(s) had validation errors`);
      }
    },
    onError: (err) => {
      toast.error(parseApiError(err, t.admin.teachers.importFailed).message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => teachersApi.remove(id),
    onSuccess: () => {
      toast.success(t.admin.teachers.teacherArchived);
      queryClient.invalidateQueries({queryKey: ['teachers']});
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, t.admin.teachers.failedToArchive).message);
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
      qualifications: 'B.Ed.',
      specialization: '',
      phone: '',
      hireDate: todayIsoDate(),
      dateOfBirth: '1988-01-01',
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
      qualifications: t.qualifications || 'B.Ed.',
      specialization: t.specialization || '',
      phone: t.phone || '',
      hireDate: t.hireDate || todayIsoDate(),
      dateOfBirth: t.dateOfBirth || '1988-01-01',
      status: t.status,
      createLogin: false,
      password: '',
    });
    setModalOpen(true);
  };

  const handleRunImport = () => {
    const parsed = parseCsvRows(csvText);
    if (parsed.length === 0) {
      toast.error(t.admin.teachers.importCsvHint);
      return;
    }
    importMutation.mutate(parsed);
  };

  const rawRows = data?.content || [];
  const rows = useMemo(() => {
    return rawRows.filter((t) => {
      if (departmentFilter && t.department !== departmentFilter) return false;
      if (statusFilter && t.status !== statusFilter) return false;
      return true;
    });
  }, [rawRows, departmentFilter, statusFilter]);

  const departments = useMemo(() => {
    const all = rawRows;
    return Array.from(new Set(all.map((t) => t.department).filter(Boolean))).sort();
  }, [rawRows]);

  const columns: TableColumn<Teacher>[] = [
    {
      key: 'teacherCode',
      header: t.common.id,
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (teacher) => teacher.teacherCode,
    },
    {
      key: 'fullName',
      header: t.admin.teachers.colTeacher,
      render: (teacher) => (
        <div className="flex items-center gap-3 min-w-[175px]">
          <Avatar
            name={teacher.fullName}
            indexOrRole={teacher.avatarIndex ?? teacher.id}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-900 truncate">
              {teacher.fullName}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{teacher.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'username',
      header: t.admin.teachers.colUsername,
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (teacher) => teacher.username || '—',
    },
    {
      key: 'phone',
      header: t.admin.teachers.colPhone,
      cellClassName: 'font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (teacher) => teacher.phone || '—',
    },
    {
      key: 'subject',
      header: t.admin.teachers.colSubjectDept,
      cellClassName: 'whitespace-nowrap',
      render: (teacher) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{teacher.subject}</div>
          <div className="text-[11px] text-slate-500">{teacher.department}</div>
        </div>
      ),
    },
    {
      key: 'specialization',
      header: t.admin.teachers.colSpecialization,
      cellClassName: 'text-xs text-slate-700 whitespace-nowrap max-w-[160px] truncate',
      render: (teacher) => teacher.specialization || '—',
    },
    {
      key: 'qualifications',
      header: t.admin.teachers.colQualifications,
      cellClassName: 'text-xs text-slate-700 whitespace-nowrap max-w-[180px] truncate',
      render: (teacher) => teacher.qualifications || 'B.Ed.',
    },
    {
      key: 'hireDate',
      header: t.admin.teachers.colHireDate,
      cellClassName: 'text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (teacher) => formatIsoDate(teacher.hireDate),
    },
    {
      key: 'dob',
      header: t.admin.teachers.colDob,
      cellClassName: 'text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (teacher) => formatIsoDate(teacher.dateOfBirth),
    },
    {
      key: 'status',
      header: t.admin.teachers.colStatus,
      cellClassName: 'whitespace-nowrap',
      render: (teacher) => (
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap',
            teacher.status === 'ACTIVE'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              : 'bg-amber-50 text-amber-700 border-amber-200/80',
          )}
        >
          {teacher.status === 'ACTIVE' ? t.statuses.ACTIVE : t.statuses.ON_LEAVE}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (teacher) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewing(teacher)}
            aria-label={`${t.common.view} ${teacher.fullName}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            {t.common.view}
          </button>
          <button
            type="button"
            onClick={() => openEdit(teacher)}
            aria-label={`${t.common.edit} ${teacher.fullName}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            {t.common.edit}
          </button>
          <button
            type="button"
            onClick={() => setDeleting(teacher)}
            aria-label={`${t.admin.teachers.archiveLabel} ${teacher.fullName}`}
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
            {t.admin.teachers.headerTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t.admin.teachers.subtitle}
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
            {t.admin.teachers.addButton}
          </Button>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              />
              <input
                type="text"
                aria-label="Search teachers"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder={t.admin.teachers.searchPlaceholder}
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setImportResult(null);
                setCsvText('');
                setImportOpen(true);
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              {t.admin.teachers.importButton}
            </Button>

            <Button
              variant="secondary"
              disabled={rows.length === 0}
              onClick={() =>
                exportToCsv(
                  `teachers-${todayIsoDate()}.csv`,
                  rows.map((t) => ({
                    Code: t.teacherCode,
                    Username: t.username,
                    Name: t.fullName,
                    Email: t.email,
                    Phone: t.phone,
                    Subject: t.subject,
                    Department: t.department,
                    Specialization: t.specialization || '',
                    Qualifications: t.qualifications || '',
                    'Date of Birth': t.dateOfBirth,
                    'Hire Date': t.hireDate,
                    Status: t.status,
                  })),
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              {t.common.exportCsv}
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={8} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={t.admin.teachers.noTeachersFound}
            description={t.admin.teachers.noTeachersDesc}
            actionLabel={t.admin.teachers.addTeacher}
            onAction={openCreate}
          />
        ) : (
          <>
            <Table data={rows} columns={columns} keyExtractor={(t) => t.id} />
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

      {/* View Teacher Profile Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.fullName} (${viewing.teacherCode})` : t.admin.teachers.teacherProfile}
        description={
          viewing ? `${viewing.subject} · ${viewing.department} · @${viewing.username}` : undefined
        }
      >
        {viewing ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Code', viewing.teacherCode],
                ['Username', viewing.username || '—'],
                ['User ID', viewing.userId?.toString() || '—'],
                ['Email', viewing.email],
                ['Phone', viewing.phone || '—'],
                ['Subject', viewing.subject],
                ['Department', viewing.department],
                ['Specialization', viewing.specialization || '—'],
                ['Qualifications', viewing.qualifications || '—'],
                ['Hire Date', formatIsoDate(viewing.hireDate)],
                ['Date of Birth', formatIsoDate(viewing.dateOfBirth)],
                ['Created At', viewing.createdAt ? formatIsoDate(viewing.createdAt) : '—'],
                ['Deleted At', viewing.deletedAt ? formatIsoDate(viewing.deletedAt) : '—'],
                ['Status', viewing.status],
              ].map(([label, val]) => (
                <div key={label} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                    {val}
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setViewing(null)}>
                {t.common.close}
              </Button>
              <Button
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
              >
                {t.admin.teachers.editTeacher}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add/Edit Teacher Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? t.admin.teachers.editTeacher : t.admin.teachers.addTeacher}
        description={t.admin.teachers.modalDescription}
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.admin.teachers.formFullName}
              error={form.formState.errors.fullName?.message}
              {...form.register('fullName')}
            />
            <Input
              label={t.admin.teachers.formUsername}
              disabled={Boolean(editing)}
              error={form.formState.errors.username?.message}
              {...form.register('username')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.admin.teachers.formEmail}
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <Input
              label={t.admin.teachers.formPhone}
              placeholder="012 345 678"
              error={form.formState.errors.phone?.message}
              {...form.register('phone')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.admin.teachers.formSubject}
              placeholder="Mathematics"
              error={form.formState.errors.subject?.message}
              {...form.register('subject')}
            />
            <Input
              label={t.admin.teachers.formDepartment}
              error={form.formState.errors.department?.message}
              {...form.register('department')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={t.admin.teachers.formHireDate}
              type="date"
              error={form.formState.errors.hireDate?.message}
              {...form.register('hireDate')}
            />
            <Input
              label={t.admin.teachers.formDob}
              type="date"
              {...form.register('dateOfBirth')}
            />
            <Select label={t.admin.teachers.formStatus} {...form.register('status')}>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.admin.teachers.formQualifications}
              placeholder="M.Ed. Mathematics"
              {...form.register('qualifications')}
            />
            <Input
              label={t.admin.teachers.formSpecialization}
              placeholder="Upper Secondary Calculus"
              {...form.register('specialization')}
            />
          </div>

          {!editing?.userId ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  {...form.register('createLogin')}
                />
                <span>{t.admin.teachers.createLoginToggle}</span>
              </label>

              {createLogin ? (
                <Input
                  label={t.admin.teachers.passwordPlaceholder}
                  type="password"
                  placeholder={t.admin.teachers.passwordPlaceholder}
                  error={form.formState.errors.password?.message}
                  {...form.register('password')}
                />
              ) : null}
            </div>
          ) : null}

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? t.common.saving : t.admin.teachers.saveTeacher}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={t.admin.teachers.importTitle}
        description={t.admin.teachers.importDescription}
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
              onClick={() =>
                downloadTextFile('teachers-template.csv', TEACHER_CSV_TEMPLATE)
              }
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              {t.admin.teachers.downloadTemplate}
            </button>
          </div>

          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={TEACHER_CSV_TEMPLATE}
            className="w-full px-3 py-2 font-mono text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          {importResult ? (
            <div className="border border-slate-200 rounded-lg p-3 text-xs space-y-1.5 bg-slate-50">
              <p className="font-semibold text-slate-900">
                {importResult.createdCount} {t.admin.teachers.importCreated} · {importResult.errors.length} {t.admin.teachers.importErrors}
              </p>
              {importResult.errors.map((err, i) => (
                <p key={i} className="text-rose-700">
                  Row {err.row}: {err.message}
                </p>
              ))}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setImportOpen(false)}>
              {t.common.close}
            </Button>
            <Button
              size="md"
              onClick={handleRunImport}
              isLoading={importMutation.isPending}
              disabled={!csvText.trim()}
            >
              {t.admin.teachers.importButton}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title={t.admin.teachers.archiveTitle}
        message={
          deleting
            ? `${t.admin.teachers.archiveMessage} ${deleting.fullName}? ${t.admin.teachers.archiveHistorical}`
            : ''
        }
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
