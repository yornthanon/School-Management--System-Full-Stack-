import {useMemo, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {ArrowLeft, BookOpen, GraduationCap, Plus, School, Trash2, Users} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {enrollmentsApi} from '@/src/api/enrollments';
import {subjectsApi} from '@/src/api/subjects';
import {teachersApi} from '@/src/api/teachers';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {StatusText} from '@/src/components/ui/StatusText';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {calculateOccupancyRate} from '@/src/lib/adminStats';
import {parseApiError} from '@/src/lib/errorParser';
import {formatIsoDate} from '@/src/lib/utils';
import type {ClassroomSubject, StudentClassEnrollment} from '@/src/types';

const addSubjectSchema = z.object({
  subjectId: z.string().min(1, 'Select a subject'),
  teacherId: z.string().optional(),
  schedule: z.string().min(2, 'Schedule is required'),
});

type AddSubjectValues = z.infer<typeof addSubjectSchema>;

export function ClassroomDetailPage() {
  const {id} = useParams();
  const classroomId = Number(id);
  const queryClient = useQueryClient();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [removingSubject, setRemovingSubject] = useState<ClassroomSubject | null>(null);

  const {
    data: classroom,
    isLoading: classroomLoading,
    isError: classroomError,
  } = useQuery({
    queryKey: ['classrooms', classroomId],
    queryFn: () => classroomsApi.getById(classroomId),
    enabled: Number.isFinite(classroomId) && classroomId > 0,
  });

  const {data: classroomSubjects = [], isLoading: subjectsLoading} = useQuery({
    queryKey: ['classroom-subjects', 'by-classroom', classroomId],
    queryFn: () => classroomsApi.subjectsByClassroom(classroomId),
    enabled: Number.isFinite(classroomId) && classroomId > 0,
  });

  const {data: enrollments = [], isLoading: enrollmentsLoading} = useQuery({
    queryKey: ['enrollments', 'by-classroom', classroomId],
    queryFn: () => enrollmentsApi.byClassroom(classroomId),
    enabled: Number.isFinite(classroomId) && classroomId > 0,
  });

  const {data: allSubjectsPage} = useQuery({
    queryKey: ['subjects', 'dropdown'],
    queryFn: () => subjectsApi.list({size: 100}),
  });

  const {data: teachersPage} = useQuery({
    queryKey: ['teachers', 'dropdown'],
    queryFn: () => teachersApi.list({size: 100}),
  });

  const allSubjects = allSubjectsPage?.content || [];
  const teachers = teachersPage?.content || [];

  const assignedSubjectIds = useMemo(
    () => new Set(classroomSubjects.map((cs) => cs.subjectId)),
    [classroomSubjects],
  );

  const availableSubjects = useMemo(
    () => allSubjects.filter((s) => !assignedSubjectIds.has(s.id)),
    [allSubjects, assignedSubjectIds],
  );

  const form = useForm<AddSubjectValues>({
    resolver: zodResolver(addSubjectSchema),
    defaultValues: {
      subjectId: '',
      teacherId: '',
      schedule: 'Mon/Wed/Fri 09:00 AM',
    },
  });

  const addSubjectMutation = useMutation({
    mutationFn: (vals: AddSubjectValues) =>
      classroomsApi.assignSubject({
        classroomId,
        subjectId: Number(vals.subjectId),
        teacherId: vals.teacherId ? Number(vals.teacherId) : undefined,
        schedule: vals.schedule,
      }),
    onSuccess: () => {
      toast.success('Subject added to classroom');
      queryClient.invalidateQueries({queryKey: ['classroom-subjects']});
      setAddModalOpen(false);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to add subject to classroom').message);
    },
  });

  const assignTeacherMutation = useMutation({
    mutationFn: ({assignmentId, teacherId}: {assignmentId: number; teacherId: string}) =>
      teacherId
        ? classroomsApi.assignTeacher(assignmentId, Number(teacherId))
        : classroomsApi.unassignTeacher(assignmentId),
    onSuccess: () => {
      toast.success('Teacher assignment updated');
      queryClient.invalidateQueries({queryKey: ['classroom-subjects']});
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to update teacher assignment').message);
    },
  });

  const removeSubjectMutation = useMutation({
    mutationFn: (assignmentId: number) => classroomsApi.removeSubjectAssignment(assignmentId),
    onSuccess: () => {
      toast.success('Subject removed from classroom');
      queryClient.invalidateQueries({queryKey: ['classroom-subjects']});
      setRemovingSubject(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to remove subject').message);
    },
  });

  const openAddSubject = () => {
    form.reset({
      subjectId: availableSubjects[0] ? String(availableSubjects[0].id) : '',
      teacherId: teachers[0] ? String(teachers[0].id) : '',
      schedule: 'Mon/Wed/Fri 09:00 AM',
    });
    setAddModalOpen(true);
  };

  if (classroomLoading) {
    return (
      <div className="space-y-5">
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 animate-pulse space-y-3">
          <div className="h-5 w-40 bg-slate-100 rounded" />
          <div className="h-4 w-72 bg-slate-100 rounded" />
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <TableSkeleton rows={4} cols={4} />
        </div>
      </div>
    );
  }

  if (classroomError || !classroom) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-900">Classroom not found</p>
        <p className="text-xs text-slate-500">
          The requested classroom does not exist or may have been deleted.
        </p>
        <div>
          <Link
            to="/admin/classrooms"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#4F5DF5] hover:bg-[#434EE4] rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Classrooms
          </Link>
        </div>
      </div>
    );
  }

  const enrolledCount = classroom.studentCount ?? enrollments.length;
  const occupancyPct = calculateOccupancyRate(enrolledCount, classroom.capacity);

  const subjectColumns: TableColumn<ClassroomSubject>[] = [
    {
      key: 'subjectName',
      header: 'Subject',
      render: (item) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-[#4F5DF5] font-medium">{item.subjectCode}</span>
          <span className="font-medium text-slate-900">{item.subjectName}</span>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      cellClassName: 'text-slate-600 whitespace-nowrap',
      render: (item) => item.schedule,
    },
    {
      key: 'teacherId',
      header: 'Assigned Teacher',
      render: (item) => (
        <select
          aria-label={`Assign teacher for ${item.subjectName}`}
          value={item.teacherId ? String(item.teacherId) : ''}
          disabled={assignTeacherMutation.isPending}
          onChange={(e) =>
            assignTeacherMutation.mutate({
              assignmentId: item.id,
              teacherId: e.target.value,
            })
          }
          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
        >
          <option value="">Unassigned</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.fullName} ({t.subject})
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      header: 'Remove',
      align: 'right',
      render: (item) => (
        <button
          type="button"
          onClick={() => setRemovingSubject(item)}
          aria-label={`Remove ${item.subjectName}`}
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  const studentColumns: TableColumn<StudentClassEnrollment>[] = [
    {
      key: 'studentCode',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (item) => item.studentCode,
    },
    {
      key: 'studentName',
      header: 'Student',
      cellClassName: 'font-medium text-slate-900',
      render: (item) => item.studentName,
    },
    {
      key: 'enrolledDate',
      header: 'Enrolled Date',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (item) => formatIsoDate(item.enrolledDate),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusText status={item.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/admin/classrooms"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#4F5DF5] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Classrooms
        </Link>
        <Link
          to="/admin/enrollment"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F5DF5] hover:underline"
        >
          Manage Enrollment
        </Link>
      </div>

      {/* Classroom Header Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center shrink-0">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">{classroom.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Grade {classroom.grade} · {classroom.academicYear} · {classroom.roomNumber} ·
                Homeroom: <span className="text-slate-700 font-medium">{classroom.homeroomTeacherName || 'Unassigned'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs">
            <div>
              <span className="text-slate-500">Subjects</span>
              <p className="font-display font-semibold text-base text-slate-900 tabular-nums">
                {classroomSubjects.length}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Enrolled</span>
              <p className="font-display font-semibold text-base text-slate-900 tabular-nums">
                {enrolledCount}/{classroom.capacity}{' '}
                <span className="text-xs font-normal text-slate-500">({occupancyPct}%)</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Subjects in Classroom */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-sm text-slate-900">
                Classroom Subjects & Teachers
              </h3>
              <p className="text-xs text-slate-500">
                Add subjects to this classroom and assign an instructor for each course.
              </p>
            </div>
          </div>

          <Button onClick={openAddSubject} disabled={availableSubjects.length === 0}>
            <Plus className="w-3.5 h-3.5" />
            Add Subject
          </Button>
        </div>

        {subjectsLoading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : classroomSubjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects assigned yet"
            description="Add curriculum subjects to this classroom and assign their teachers."
            actionLabel={availableSubjects.length > 0 ? 'Add Subject' : undefined}
            onAction={availableSubjects.length > 0 ? openAddSubject : undefined}
          />
        ) : (
          <Table data={classroomSubjects} columns={subjectColumns} keyExtractor={(s) => s.id} />
        )}
      </div>

      {/* Enrolled Students Summary */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-sm text-slate-900">
                Enrolled Students
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {enrollments.length} students assigned to {classroom.name}
              </p>
            </div>
          </div>
        </div>

        {enrollmentsLoading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : enrollments.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No students enrolled"
            description="Enroll students into this classroom from the Enrollment workspace."
          />
        ) : (
          <Table data={enrollments} columns={studentColumns} keyExtractor={(e) => e.id} />
        )}
      </div>

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={`Add Subject to ${classroom.name}`}
        description="Choose a curriculum subject, weekly schedule, and assigned teacher."
      >
        <form
          onSubmit={form.handleSubmit((vals) => addSubjectMutation.mutate(vals))}
          className="space-y-4"
        >
          <Select
            label="Subject"
            error={form.formState.errors.subjectId?.message}
            {...form.register('subjectId')}
          >
            <option value="">Select subject</option>
            {availableSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </Select>

          <Select label="Assign Teacher" {...form.register('teacherId')}>
            <option value="">Unassigned</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} ({t.subject})
              </option>
            ))}
          </Select>

          <Input
            label="Schedule"
            placeholder="Mon/Wed/Fri 09:00 AM"
            error={form.formState.errors.schedule?.message}
            {...form.register('schedule')}
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={addSubjectMutation.isPending}>
              {addSubjectMutation.isPending ? 'Adding...' : 'Add Subject'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removingSubject)}
        onClose={() => setRemovingSubject(null)}
        onConfirm={() => removingSubject && removeSubjectMutation.mutate(removingSubject.id)}
        title="Remove Subject"
        message={`Remove ${removingSubject?.subjectName} from ${classroom.name}?`}
        confirmLabel="Remove"
        isLoading={removeSubjectMutation.isPending}
      />
    </div>
  );
}
