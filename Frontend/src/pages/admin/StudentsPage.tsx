import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {
  Calendar,
  Download,
  Eye,
  GraduationCap,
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
import {studentsApi} from '@/src/api/students';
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
import type {Student} from '@/src/types';

const ALL_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const studentSchema = z
  .object({
    username: z.string().min(3, t0('usernameMinLength')),
    fullName: z.string().min(2, t0('fullNameRequired')),
    email: z.string().email(t0('invalidEmail')),
    gender: z.enum(['MALE', 'FEMALE']),
    gradeLevel: z.string().min(1, t0('gradeRequired')),
    guardianName: z.string().optional(),
    guardianPhone: z.string().optional(),
    previousSchool: z.string().optional(),
    address: z.string().optional(),
    dateOfBirth: z.string().min(1, t0('dobRequired')),
    admissionDate: z.string().optional(),
    status: z.enum([
      'ACTIVE',
      'INACTIVE',
      'SUSPENDED',
      'TRANSFERRED',
      'DROPPED',
      'GRADUATED',
    ]),
    createLogin: z.boolean().optional(),
    password: z.string().optional(),
  })
  .superRefine((vals, ctx) => {
    if (vals.createLogin && (!vals.password || vals.password.length < 6)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: t0('passwordMinLength'),
      });
    }
  });

type StudentFormValues = z.infer<typeof studentSchema>;

// Fallback t for schema messages before component renders
function t0(key: string): string {
  const fallback: Record<string, string> = {
    usernameMinLength: 'Username must be at least 3 characters',
    fullNameRequired: 'Full name is required',
    invalidEmail: 'Enter a valid email address',
    gradeRequired: 'Grade level is required',
    dobRequired: 'Date of birth is required',
    passwordMinLength: 'Password must be at least 6 characters',
  };
  return fallback[key] ?? key;
}

const STUDENT_CSV_TEMPLATE =
  'fullName,email,username,gender,gradeLevel,guardianName,guardianPhone,dateOfBirth,admissionDate,status\nSokha Chan,sokha.chan@school.local,sokha.chan,FEMALE,5,Chan Vanna,012-555-1201,2015-04-12,2026-09-01,ACTIVE\nRithy Dara,rithy.dara@school.local,rithy.dara,MALE,8,Dara Pisey,012-555-1202,2012-08-19,2026-09-01,ACTIVE\n';

const STATUS_BADGE: Record<string, {label: string; cls: string}> = {
  ACTIVE: {label: 'Active', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80'},
  INACTIVE: {label: 'Inactive', cls: 'bg-slate-100 text-slate-600 border-slate-200/80'},
  SUSPENDED: {label: 'Suspended', cls: 'bg-amber-50 text-amber-700 border-amber-200/80'},
  TRANSFERRED: {label: 'Transferred', cls: 'bg-amber-50 text-amber-700 border-amber-200/80'},
  DROPPED: {label: 'Dropped', cls: 'bg-rose-50 text-rose-700 border-rose-200/80'},
  GRADUATED: {label: 'Graduated', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80'},
};

export function StudentsPage() {
  const queryClient = useQueryClient();
  const {t} = useLanguage();

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importResult, setImportResult] = useState<{
    createdCount: number;
    errors: Array<{row: number; message: string}>;
  } | null>(null);
  const [viewing, setViewing] = useState<Student | null>(null);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 50}),
  });

  const {data: studentsPage, isLoading} = useQuery({
    queryKey: ['students', {page, search, classroomId, statusFilter, levelFilter}],
    queryFn: () =>
      studentsApi.list({
        page,
        size: 12,
        search: search || undefined,
        classroomId: classroomId || undefined,
        status: statusFilter || undefined,
        level: levelFilter || undefined,
        sort: 'studentCode,asc',
      }),
  });

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      username: '',
      fullName: '',
      email: '',
      gender: 'MALE',
      gradeLevel: '10',
      guardianName: '',
      guardianPhone: '',
      previousSchool: '',
      address: '',
      dateOfBirth: '2010-01-01',
      admissionDate: todayIsoDate(),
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
      toast.success(
        editing ? t.admin.students.studentUpdated : t.admin.students.studentCreated,
      );
      queryClient.invalidateQueries({queryKey: ['students']});
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      const parsed = parseApiError(err, t.admin.students.failedToSave);
      toast.error(parsed.message);
      Object.entries(parsed.details).forEach(([field, msg]) => {
        if (field in form.getValues()) {
          form.setError(field as keyof StudentFormValues, {message: msg});
        }
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: (rowsToImport: Array<Record<string, string>>) =>
      studentsApi.importCsvRows(rowsToImport),
    onSuccess: (res) => {
      setImportResult({createdCount: res.createdCount, errors: res.errors});
      if (res.createdCount > 0) {
        toast.success(`${res.createdCount} ${t.admin.students.importedCount}`);
        queryClient.invalidateQueries({queryKey: ['students']});
        queryClient.invalidateQueries({queryKey: ['users']});
        queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      }
      if (res.errors.length > 0) {
        toast.warning(`${res.errors.length} row(s) had validation errors`);
      }
    },
    onError: (err) => {
      toast.error(parseApiError(err, t.admin.students.importFailed).message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => studentsApi.remove(id),
    onSuccess: () => {
      toast.success(t.admin.students.studentArchived);
      queryClient.invalidateQueries({queryKey: ['students']});
      queryClient.invalidateQueries({queryKey: ['users']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, t.admin.students.failedToArchive).message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      username: '',
      fullName: '',
      email: '',
      gender: 'MALE',
      gradeLevel: '10',
      guardianName: '',
      guardianPhone: '',
      previousSchool: '',
      address: '',
      dateOfBirth: '2010-01-01',
      admissionDate: todayIsoDate(),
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
      gender: student.gender ?? 'MALE',
      gradeLevel: student.gradeLevel,
      guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '',
      previousSchool: student.previousSchool || '',
      address: student.address || '',
      dateOfBirth: student.dateOfBirth || '2010-01-01',
      admissionDate: student.admissionDate || todayIsoDate(),
      status: student.status,
      createLogin: false,
      password: '',
    });
    setModalOpen(true);
  };

  const handleRunImport = () => {
    const parsed = parseCsvRows(csvText);
    if (parsed.length === 0) {
      toast.error(t.admin.students.importCsvHint);
      return;
    }
    importMutation.mutate(parsed);
  };

  const rows = studentsPage?.content || [];
  const classrooms = classroomsPage?.content || [];

  const columns: TableColumn<Student>[] = [
    {
      key: 'studentCode',
      header: t.common.id,
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (student) => student.studentCode,
    },
    {
      key: 'fullName',
      header: t.admin.students.colStudentName,
      render: (student) => (
        <div className="flex items-center gap-3 min-w-[175px]">
          <Avatar
            name={student.fullName}
            indexOrRole={student.avatarIndex ?? student.id}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-900 truncate">
              {student.fullName}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{student.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'gender',
      header: 'Gender',
      cellClassName: 'text-xs text-slate-600 whitespace-nowrap',
      render: (student) =>
        student.gender === 'FEMALE' ? t.common.female : t.common.male,
    },
    {
      key: 'classroomName',
      header: t.admin.students.colClassGrade,
      cellClassName: 'whitespace-nowrap',
      render: (student) => (
        <div>
          <div className="text-xs font-medium text-slate-800">
            {student.classroomName || t.common.unassigned}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            Grade {student.gradeLevel}
          </div>
        </div>
      ),
    },
    {
      key: 'guardianName',
      header: t.admin.students.colGuardianContact,
      cellClassName: 'whitespace-nowrap',
      render: (student) => (
        <div>
          <div className="text-xs font-medium text-slate-800">
            {student.guardianName || '—'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
            {student.guardianPhone || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'previousSchool',
      header: t.admin.students.colPreviousSchool,
      cellClassName: 'text-xs text-slate-600 whitespace-nowrap max-w-[160px] truncate',
      render: (student) => student.previousSchool || '—',
    },
    {
      key: 'admissionDate',
      header: t.admin.students.colAdmission,
      cellClassName: 'text-xs text-slate-600 tabular-nums whitespace-nowrap',
      render: (student) =>
        formatIsoDate(student.admissionDate || student.dateOfBirth),
    },
    {
      key: 'status',
      header: t.admin.students.colStatus,
      cellClassName: 'whitespace-nowrap',
      render: (student) => {
        const cfg =
          STATUS_BADGE[student.status] || {
            label: student.status,
            cls: 'bg-slate-100 text-slate-600 border-slate-200/80',
          };
        const label =
          t.statuses[student.status as keyof typeof t.statuses] || cfg.label;
        return (
          <span
            className={cn(
              'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap',
              cfg.cls,
            )}
          >
            {label}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (student) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewing(student)}
            aria-label={`${t.common.view} ${student.fullName}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            {t.common.view}
          </button>
          <button
            type="button"
            onClick={() => openEdit(student)}
            aria-label={`${t.common.edit} ${student.fullName}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            {t.common.edit}
          </button>
          <button
            type="button"
            onClick={() => setDeleting(student)}
            aria-label={`${t.admin.students.archiveTitle} ${student.fullName}`}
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
            {t.admin.students.title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t.admin.students.subtitle}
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
            {t.admin.students.addButton}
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
                aria-label="Search students"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder={t.admin.students.searchPlaceholder}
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
              <option value="">All Levels</option>
              <option value="PRIMARY">Primary (1–6)</option>
              <option value="LOWER_SECONDARY">Lower Secondary (7–9)</option>
              <option value="UPPER_SECONDARY">Upper Secondary (10–12)</option>
            </select>

            <select
              aria-label="Filter by classroom"
              value={classroomId}
              onChange={(e) => {
                setClassroomId(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Classrooms</option>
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
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="TRANSFERRED">Transferred</option>
              <option value="DROPPED">Dropped</option>
              <option value="GRADUATED">Graduated</option>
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
              {t.admin.students.importCsv}
            </Button>

            <Button
              variant="secondary"
              disabled={rows.length === 0}
              onClick={() =>
                exportToCsv(
                  `students-${todayIsoDate()}.csv`,
                  rows.map((s) => ({
                    ID: s.studentCode,
                    Name: s.fullName,
                    Email: s.email,
                    Gender: s.gender || '',
                    Grade: s.gradeLevel,
                    Class: s.classroomName || t.common.unassigned,
                    Guardian: s.guardianName || '',
                    GuardianPhone: s.guardianPhone || '',
                    PreviousSchool: s.previousSchool || '',
                    DateOfBirth: s.dateOfBirth,
                    AdmissionDate: s.admissionDate || '',
                    Status: s.status,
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
            <TableSkeleton rows={6} cols={9} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t.admin.students.noStudentsFound}
            description={t.admin.students.noStudentsDesc}
            actionLabel={t.admin.students.addStudent}
            onAction={openCreate}
          />
        ) : (
          <>
            <Table data={rows} columns={columns} keyExtractor={(s) => s.id} />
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

      {/* View Student Profile Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.fullName} (${viewing.studentCode})` : t.admin.students.studentProfile}
        description={
          viewing
            ? `Grade ${viewing.gradeLevel} · ${viewing.classroomName || t.common.unassigned} · @${viewing.username}`
            : undefined
        }
      >
        {viewing ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Email', viewing.email],
                [
                  'Gender',
                  viewing.gender === 'FEMALE' ? t.common.female : t.common.male,
                ],
                ['Date of Birth', formatIsoDate(viewing.dateOfBirth)],
                ['Admission Date', formatIsoDate(viewing.admissionDate)],
                ['Guardian Name', viewing.guardianName || '—'],
                ['Guardian Phone', viewing.guardianPhone || '—'],
                ['Previous School', viewing.previousSchool || '—'],
                ['Status', STATUS_BADGE[viewing.status]?.label || viewing.status],
              ].map(([label, val]) => (
                <div key={label} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                    {val}
                  </div>
                </div>
              ))}
            </div>
            {viewing.address ? (
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                <div className="text-[11px] text-slate-400">Home Address</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {viewing.address}
                </div>
              </div>
            ) : null}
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
                {t.admin.students.editStudent}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add/Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? t.admin.students.editStudent : t.admin.students.addStudent}
        description={t.admin.students.modalDescription}
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.admin.students.formFullName}
              error={form.formState.errors.fullName?.message}
              {...form.register('fullName')}
            />
            <Input
              label={t.admin.students.formUsername}
              disabled={Boolean(editing)}
              error={form.formState.errors.username?.message}
              {...form.register('username')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={t.admin.students.formEmail}
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <Select label="Gender" {...form.register('gender')}>
              <option value="MALE">{t.common.male}</option>
              <option value="FEMALE">{t.common.female}</option>
            </Select>
            <Select label={t.admin.students.formGradeLevel} {...form.register('gradeLevel')}>
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={t.admin.students.formDob}
              type="date"
              error={form.formState.errors.dateOfBirth?.message}
              {...form.register('dateOfBirth')}
            />
            <Input label={t.admin.students.formAdmissionDate} type="date" {...form.register('admissionDate')} />
            <Select label={t.admin.students.formStatus} {...form.register('status')}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="TRANSFERRED">Transferred</option>
              <option value="DROPPED">Dropped</option>
              <option value="GRADUATED">Graduated</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label={t.admin.students.formGuardianName} {...form.register('guardianName')} />
            <Input label={t.admin.students.formGuardianPhone} {...form.register('guardianPhone')} />
            <Input
              label={t.admin.students.formPreviousSchool}
              {...form.register('previousSchool')}
            />
          </div>

          <Input label={t.admin.students.formAddress} {...form.register('address')} />

          {!editing?.userId ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  {...form.register('createLogin')}
                />
                <span>{t.admin.students.createLoginToggle}</span>
              </label>

              {createLogin ? (
                <Input
                  label={t.admin.students.formPassword}
                  type="password"
                  placeholder={t.admin.students.passwordPlaceholder}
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
              {saveMutation.isPending ? t.common.saving : editing ? t.common.save : t.admin.students.createStudent}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={t.admin.students.importTitle}
        description={t.admin.students.importDescription}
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
                downloadTextFile('students-template.csv', STUDENT_CSV_TEMPLATE)
              }
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              {t.admin.students.downloadTemplate}
            </button>
          </div>

          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={STUDENT_CSV_TEMPLATE}
            className="w-full px-3 py-2 font-mono text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          {importResult ? (
            <div className="border border-slate-200 rounded-lg p-3 text-xs space-y-1.5 bg-slate-50">
              <p className="font-semibold text-slate-900">
                {importResult.createdCount} {t.admin.students.importCreated} · {importResult.errors.length} {t.admin.students.importErrors}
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
              {t.admin.students.importButton}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title={t.admin.students.archiveTitle}
        message={
          deleting
            ? `${t.admin.students.archiveMessage} ${deleting.fullName}? ${t.admin.students.archiveHistorical}`
            : ''
        }
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
