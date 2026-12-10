import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {BookOpen, ChevronRight, Pencil, Plus, School, Search, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {subjectsApi} from '@/src/api/subjects';
import {teachersApi} from '@/src/api/teachers';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {calculateOccupancyRate} from '@/src/lib/adminStats';
import {parseApiError} from '@/src/lib/errorParser';
import {formatEducationLevelLabel, formatStreamLabel} from '@/src/lib/utils';
import type {Classroom, ClassroomSubject, EducationLevel} from '@/src/types';

const ALL_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

function inferLevel(grade: string): EducationLevel {
  const num = Number.parseInt(grade, 10);
  if (num >= 1 && num <= 6) return 'PRIMARY';
  if (num >= 7 && num <= 9) return 'LOWER_SECONDARY';
  return 'UPPER_SECONDARY';
}

const classroomSchema = z.object({
  name: z.string().min(2, 'Classroom name is required'),
  grade: z.string().min(1, 'Grade is required'),
  educationLevel: z.enum(['PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY']),
  stream: z.enum(['GENERAL', 'SCIENCE', 'SOCIAL_SCIENCE']),
  attendanceMode: z.enum(['DAILY', 'PER_PERIOD']),
  academicYear: z.string().min(4, 'Academic year is required'),
  roomNumber: z.string().min(1, 'Room number is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1').max(100),
  homeroomTeacherId: z.string().optional(),
});

const assignSubjectSchema = z.object({
  classroomId: z.string().min(1, 'Classroom is required'),
  subjectId: z.string().min(1, 'Subject is required'),
  teacherId: z.string().optional(),
  schedule: z.string().min(2, 'Schedule is required'),
});

type ClassroomFormValues = z.infer<typeof classroomSchema>;
type AssignSubjectValues = z.infer<typeof assignSubjectSchema>;

export function ClassroomsPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [deleting, setDeleting] = useState<Classroom | null>(null);

  const {data: classroomsPage, isLoading} = useQuery({
    queryKey: ['classrooms', {page, search, gradeFilter}],
    queryFn: () =>
      classroomsApi.list({
        page,
        size: 16,
        search: search || undefined,
        grade: gradeFilter || undefined,
        sort: 'name,asc',
      }),
  });

  const {data: teachersPage} = useQuery({
    queryKey: ['teachers', 'dropdown'],
    queryFn: () => teachersApi.list({size: 50}),
  });

  const {data: subjectsPage} = useQuery({
    queryKey: ['subjects', 'dropdown'],
    queryFn: () => subjectsApi.list({size: 50}),
  });

  const {data: classroomSubjectsPage} = useQuery({
    queryKey: ['classroom-subjects'],
    queryFn: () => classroomsApi.listSubjects({size: 100}),
  });

  const form = useForm<ClassroomFormValues>({
    resolver: zodResolver(classroomSchema),
    defaultValues: {
      name: '',
      grade: '10',
      educationLevel: 'UPPER_SECONDARY',
      stream: 'GENERAL',
      attendanceMode: 'PER_PERIOD',
      academicYear: '2026-2027',
      roomNumber: 'Room 101',
      capacity: 30,
      homeroomTeacherId: '',
    },
  });

  const assignForm = useForm<AssignSubjectValues>({
    resolver: zodResolver(assignSubjectSchema),
    defaultValues: {
      classroomId: '',
      subjectId: '',
      teacherId: '',
      schedule: 'Mon/Wed/Fri 09:00 AM',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: ClassroomFormValues) => {
      const payload = {
        ...vals,
        homeroomTeacherId: vals.homeroomTeacherId ? Number(vals.homeroomTeacherId) : undefined,
      };
      return editing ? classroomsApi.update(editing.id, payload) : classroomsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Classroom updated' : 'Classroom created');
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to save classroom').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => classroomsApi.remove(id),
    onSuccess: () => {
      toast.success('Classroom deleted');
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete classroom').message);
    },
  });

  const assignMutation = useMutation({
    mutationFn: (vals: AssignSubjectValues) =>
      classroomsApi.assignSubject({
        classroomId: Number(vals.classroomId),
        subjectId: Number(vals.subjectId),
        teacherId: vals.teacherId ? Number(vals.teacherId) : undefined,
        schedule: vals.schedule,
      }),
    onSuccess: () => {
      toast.success('Subject assigned to classroom');
      queryClient.invalidateQueries({queryKey: ['classroom-subjects']});
      setAssignModalOpen(false);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to assign subject').message);
    },
  });

  const removeAssignmentMutation = useMutation({
    mutationFn: (id: number) => classroomsApi.removeSubjectAssignment(id),
    onSuccess: () => {
      toast.success('Subject assignment removed');
      queryClient.invalidateQueries({queryKey: ['classroom-subjects']});
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to remove assignment').message);
    },
  });

  const classrooms = classroomsPage?.content || [];
  const teachers = teachersPage?.content || [];
  const subjects = subjectsPage?.content || [];
  const assignments = classroomSubjectsPage?.content || [];

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      grade: '10',
      educationLevel: 'UPPER_SECONDARY',
      stream: 'GENERAL',
      attendanceMode: 'PER_PERIOD',
      academicYear: '2026-2027',
      roomNumber: 'Room 101',
      capacity: 30,
      homeroomTeacherId: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Classroom) => {
    setEditing(c);
    form.reset({
      name: c.name,
      grade: c.grade,
      educationLevel: c.educationLevel ?? inferLevel(c.grade),
      stream: c.stream ?? 'GENERAL',
      attendanceMode: c.attendanceMode ?? 'DAILY',
      academicYear: c.academicYear,
      roomNumber: c.roomNumber,
      capacity: c.capacity,
      homeroomTeacherId: c.homeroomTeacherId ? String(c.homeroomTeacherId) : '',
    });
    setModalOpen(true);
  };

  const classroomColumns: TableColumn<Classroom>[] = [
    {
      key: 'name',
      header: 'Classroom',
      render: (cls) => (
        <div>
          <Link
            to={`/admin/classrooms/${cls.id}`}
            className="inline-flex items-center gap-1.5 text-slate-900 hover:text-[#4F5DF5] font-medium transition-colors"
          >
            <span>{cls.name}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </Link>
          <div className="text-xs text-slate-500">
            {formatEducationLevelLabel(cls.educationLevel ?? inferLevel(cls.grade))} ·{' '}
            {formatStreamLabel(cls.stream)}
          </div>
        </div>
      ),
    },
    {
      key: 'grade',
      header: 'Grade',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (cls) => `Grade ${cls.grade}`,
    },
    {
      key: 'academicYear',
      header: 'Academic Year',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (cls) => cls.academicYear,
    },
    {
      key: 'roomNumber',
      header: 'Room / Mode',
      render: (cls) => (
        <div className="text-xs">
          <div className="text-slate-800 font-medium">{cls.roomNumber}</div>
          <div className="text-slate-400">
            {cls.attendanceMode === 'PER_PERIOD' ? 'Per-period roll call' : 'Daily roll call'}
          </div>
        </div>
      ),
    },
    {
      key: 'homeroomTeacherName',
      header: 'Homeroom Teacher',
      cellClassName: 'text-slate-700',
      render: (cls) => cls.homeroomTeacherName || 'Unassigned',
    },
    {
      key: 'enrollment',
      header: 'Occupancy',
      render: (cls) => {
        const count = cls.studentCount ?? 0;
        const pct = calculateOccupancyRate(count, cls.capacity);
        return (
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs tabular-nums text-slate-700">
              {count} / {cls.capacity}
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">({pct}%)</span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (cls) => (
        <div className="inline-flex items-center gap-1">
          <Link
            to={`/admin/classrooms/${cls.id}`}
            aria-label={`View ${cls.name} details`}
            className="px-2 py-1 rounded-lg text-xs font-medium text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors whitespace-nowrap"
          >
            Details
          </Link>
          <button
            type="button"
            onClick={() => openEdit(cls)}
            aria-label={`Edit ${cls.name}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleting(cls)}
            aria-label={`Delete ${cls.name}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const assignmentColumns: TableColumn<ClassroomSubject>[] = [
    {
      key: 'classroomName',
      header: 'Classroom',
      cellClassName: 'font-medium text-slate-900',
      render: (item) => item.classroomName,
    },
    {
      key: 'subjectName',
      header: 'Subject',
      cellClassName: 'text-slate-700',
      render: (item) => (
        <>
          <span className="font-mono text-xs text-[#4F5DF5] mr-1.5">{item.subjectCode}</span>
          {item.subjectName}
        </>
      ),
    },
    {
      key: 'teacherName',
      header: 'Teacher',
      cellClassName: 'text-slate-600',
      render: (item) => item.teacherName || 'Unassigned',
    },
    {
      key: 'schedule',
      header: 'Schedule',
      cellClassName: 'text-slate-600',
      render: (item) => item.schedule,
    },
    {
      key: 'remove',
      header: 'Remove',
      align: 'right',
      render: (item) => (
        <button
          type="button"
          onClick={() => removeAssignmentMutation.mutate(item.id)}
          aria-label={`Remove ${item.subjectName} from ${item.classroomName}`}
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <School className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                K–12 Classrooms &amp; Streams
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {classroomsPage?.totalElements ?? 0} classrooms (Grades 1–12)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by grade"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              <option value="">All grades (1–12)</option>
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </select>

            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search classrooms"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search classroom..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>

            <Button onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" />
              Add Classroom
            </Button>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={4} cols={7} />
        ) : classrooms.length === 0 ? (
          <EmptyState
            icon={School}
            title="No classrooms found"
            description="Create classrooms across Primary, Lower Secondary, and Upper Secondary tracks."
            actionLabel="Add Classroom"
            onAction={openCreate}
          />
        ) : (
          <>
            <Table data={classrooms} columns={classroomColumns} keyExtractor={(c) => c.id} />
            <Pagination
              page={classroomsPage?.number ?? 0}
              totalPages={classroomsPage?.totalPages ?? 1}
              totalElements={classroomsPage?.totalElements ?? 0}
              size={classroomsPage?.size ?? 16}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Classroom Subject Schedule */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Classroom Subject Assignments
              </h2>
              <p className="text-xs text-slate-500">
                Assigned subjects, teachers, and meeting times
              </p>
            </div>
          </div>

          <Button
            onClick={() => {
              assignForm.reset({
                classroomId: classrooms[0] ? String(classrooms[0].id) : '',
                subjectId: subjects[0] ? String(subjects[0].id) : '',
                teacherId: teachers[0] ? String(teachers[0].id) : '',
                schedule: 'Mon/Wed/Fri 09:00 AM',
              });
              setAssignModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Assign Subject
          </Button>
        </div>

        {assignments.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subject schedules assigned"
            description="Map curriculum subjects and teachers to classrooms."
            actionLabel="Assign Subject"
            onAction={() => setAssignModalOpen(true)}
          />
        ) : (
          <Table data={assignments} columns={assignmentColumns} keyExtractor={(a) => a.id} />
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Classroom' : 'Add Classroom'}
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Classroom Name"
              placeholder="Grade 11-Science"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Select
              label="Grade (1–12)"
              value={form.watch('grade')}
              onChange={(e) => {
                const g = e.target.value;
                form.setValue('grade', g);
                const lvl = inferLevel(g);
                form.setValue('educationLevel', lvl);
                form.setValue('attendanceMode', lvl === 'UPPER_SECONDARY' ? 'PER_PERIOD' : 'DAILY');
              }}
            >
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Education Level" {...form.register('educationLevel')}>
              <option value="PRIMARY">Primary (1–6)</option>
              <option value="LOWER_SECONDARY">Lower Secondary (7–9)</option>
              <option value="UPPER_SECONDARY">Upper Secondary (10–12)</option>
            </Select>
            <Select label="Academic Stream" {...form.register('stream')}>
              <option value="GENERAL">General</option>
              <option value="SCIENCE">Science Track</option>
              <option value="SOCIAL_SCIENCE">Social Science Track</option>
            </Select>
            <Select label="Attendance Mode" {...form.register('attendanceMode')}>
              <option value="DAILY">Daily Roll Call</option>
              <option value="PER_PERIOD">Per-Period Roll Call</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Academic Year"
              error={form.formState.errors.academicYear?.message}
              {...form.register('academicYear')}
            />
            <Input
              label="Room"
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

          <Select label="Homeroom Teacher" {...form.register('homeroomTeacherId')}>
            <option value="">Unassigned</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} ({t.subject})
              </option>
            ))}
          </Select>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Classroom'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Subject to Classroom"
      >
        <form
          onSubmit={assignForm.handleSubmit((vals) => assignMutation.mutate(vals))}
          className="space-y-4"
        >
          <Select
            label="Classroom"
            error={assignForm.formState.errors.classroomId?.message}
            {...assignForm.register('classroomId')}
          >
            <option value="">Select classroom</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.academicYear})
              </option>
            ))}
          </Select>

          <Select
            label="Subject"
            error={assignForm.formState.errors.subjectId?.message}
            {...assignForm.register('subjectId')}
          >
            <option value="">Select subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </Select>

          <Select label="Teacher" {...assignForm.register('teacherId')}>
            <option value="">Unassigned</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </Select>

          <Input
            label="Schedule"
            placeholder="Mon/Wed/Fri 09:00 AM"
            error={assignForm.formState.errors.schedule?.message}
            {...assignForm.register('schedule')}
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={assignMutation.isPending}>
              {assignMutation.isPending ? 'Assigning...' : 'Assign Subject'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Classroom"
        message={`Delete ${deleting?.name}? All student enrollments and subject assignments for this room will be removed.`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
