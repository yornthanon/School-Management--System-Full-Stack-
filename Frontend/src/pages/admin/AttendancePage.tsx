import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {
  Award,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {toast} from 'sonner';
import {attendanceApi} from '@/src/api/attendance';
import {classroomsApi} from '@/src/api/classrooms';
import {studentsApi} from '@/src/api/students';
import {subjectsApi} from '@/src/api/subjects';
import {teachersApi} from '@/src/api/teachers';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {cn, exportToCsv, formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {Attendance, AttendanceStatus} from '@/src/types';
import type {Teacher} from '@/src/types';

const STATUS_BADGE: Record<AttendanceStatus, {label: string; cls: string}> = {
  PRESENT: {label: 'Present', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80'},
  LATE: {label: 'Late', cls: 'bg-amber-50 text-amber-700 border-amber-200/80'},
  ABSENT: {label: 'Absent', cls: 'bg-rose-50 text-rose-700 border-rose-200/80'},
  EXCUSED: {label: 'Excused', cls: 'bg-sky-50 text-sky-700 border-sky-200/80'},
};

const TEACHER_STATUS_CLS: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  ON_LEAVE: 'bg-amber-50 text-amber-700 border-amber-200/80',
};

const attendanceSchema = z.object({
  studentId: z.string().min(1, 'Student is required'),
  classroomId: z.string().min(1, 'Classroom is required'),
  subjectId: z.string().optional(),
  periodNumber: z.number().min(1).max(7).optional(),
  date: z.string().min(1, 'Date is required'),
  checkInTime: z.string().optional(),
  checkOutTime: z.string().optional(),
  status: z.enum(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']),
  notes: z.string().optional(),
});

type AttendanceFormValues = z.infer<typeof attendanceSchema>;

interface StudentAttendanceSummary {
  studentId: number;
  studentCode: string;
  fullName: string;
  classroomName: string;
  gradeLevel: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
}

interface TeacherAttendanceSummary {
  teacherId: number;
  teacherCode: string;
  fullName: string;
  subject: string;
  department: string;
  present: number;
  absent: number;
  onLeave: number;
  total: number;
}

export function AttendancePage() {
  const queryClient = useQueryClient();
  const {t} = useLanguage();

  const [tab, setTab] = useState<'students' | 'teachers'>('students');

  /* ---------- Student Attendance State ---------- */
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkClassroomId, setBulkClassroomId] = useState('');
  const [bulkDate, setBulkDate] = useState(todayIsoDate());
  const [bulkStatuses, setBulkStatuses] = useState<Record<number, AttendanceStatus>>({});
  const [bulkSaving, setBulkSaving] = useState(false);

  const [viewing, setViewing] = useState<Attendance | null>(null);
  const [editing, setEditing] = useState<Attendance | null>(null);
  const [deleting, setDeleting] = useState<Attendance | null>(null);

  const {data: attendancePage, isLoading} = useQuery({
    queryKey: ['attendance', {page, search, classroomId, statusFilter, dateFilter}],
    queryFn: () =>
      attendanceApi.list({
        page,
        size: 12,
        search: search || undefined,
        classroomId: classroomId || undefined,
        status: statusFilter || undefined,
        date: dateFilter || undefined,
        sort: 'date,desc',
      }),
  });

  const {data: allAttendancePage} = useQuery({
    queryKey: ['attendance', 'all'],
    queryFn: () => attendanceApi.list({size: 1000}),
  });

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 200}),
  });

  const {data: studentsPage} = useQuery({
    queryKey: ['students', 'dropdown'],
    queryFn: () => studentsApi.list({size: 500}),
  });

  const {data: subjectsPage} = useQuery({
    queryKey: ['subjects', 'dropdown'],
    queryFn: () => subjectsApi.list({size: 200}),
  });

  const rows = attendancePage?.content || [];
  const allRows = allAttendancePage?.content || rows;
  const classrooms = classroomsPage?.content || [];
  const students = studentsPage?.content || [];
  const subjects = subjectsPage?.content || [];

  /* ---------- Student Summary Aggregation ---------- */
  const studentSummary = useMemo(() => {
    const map = new Map<number, StudentAttendanceSummary>();
    for (const s of students) {
      const cls = classrooms.find((c) => String(c.id) === String(s.classroomId));
      map.set(s.id, {
        studentId: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        classroomName: cls?.name || '—',
        gradeLevel: s.gradeLevel,
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        total: 0,
      });
    }
    for (const r of allRows) {
      const s = map.get(r.studentId);
      if (!s) continue;
      s.total += 1;
      if (r.status === 'PRESENT') s.present += 1;
      else if (r.status === 'ABSENT') s.absent += 1;
      else if (r.status === 'LATE') s.late += 1;
      else if (r.status === 'EXCUSED') s.excused += 1;
    }
    return Array.from(map.values());
  }, [students, classrooms, allRows]);

  const filteredStudentSummary = useMemo(() => {
    return studentSummary.filter((s) => {
      if (classroomId) {
        const cls = classrooms.find((c) => String(c.id) === classroomId);
        if (!cls || s.classroomName !== cls.name) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        if (
          !s.fullName.toLowerCase().includes(q) &&
          !s.studentCode.toLowerCase().includes(q) &&
          !s.classroomName.toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }, [studentSummary, classroomId, search, classrooms]);

  const studentPageSize = 12;
  const studentTotalPages = Math.max(1, Math.ceil(filteredStudentSummary.length / studentPageSize));
  const safeStudentPage = Math.min(page, studentTotalPages - 1);
  const pagedStudentSummary = filteredStudentSummary.slice(
    safeStudentPage * studentPageSize,
    safeStudentPage * studentPageSize + studentPageSize,
  );

  const studentKPI = useMemo(() => {
    const total = filteredStudentSummary.length;
    const present = filteredStudentSummary.reduce((sum, s) => sum + s.present, 0);
    const absent = filteredStudentSummary.reduce((sum, s) => sum + s.absent, 0);
    const late = filteredStudentSummary.reduce((sum, s) => sum + s.late, 0);
    const excused = filteredStudentSummary.reduce((sum, s) => sum + s.excused, 0);
    return {total, present, absent, late, excused};
  }, [filteredStudentSummary]);

  const form = useForm<AttendanceFormValues>({
    resolver: zodResolver(attendanceSchema),
    defaultValues: {
      studentId: '',
      classroomId: '',
      subjectId: '',
      periodNumber: 1,
      date: todayIsoDate(),
      checkInTime: '07:55',
      checkOutTime: '12:00',
      status: 'PRESENT',
      notes: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: AttendanceFormValues) => {
      const payload: Partial<Attendance> = {
        studentId: Number(vals.studentId),
        classroomId: Number(vals.classroomId),
        subjectId: vals.subjectId ? Number(vals.subjectId) : undefined,
        periodNumber: vals.periodNumber,
        date: vals.date,
        checkInTime: vals.checkInTime || '',
        checkOutTime: vals.checkOutTime || '',
        status: vals.status,
        notes: vals.notes || '',
      };
      return editing ? attendanceApi.update(editing.id, payload) : attendanceApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Attendance updated' : 'Attendance recorded');
      queryClient.invalidateQueries({queryKey: ['attendance']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to save attendance').message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => attendanceApi.remove(id),
    onSuccess: () => {
      toast.success('Attendance record deleted');
      queryClient.invalidateQueries({queryKey: ['attendance']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to delete attendance').message),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      studentId: students[0] ? String(students[0].id) : '',
      classroomId: classrooms[0] ? String(classrooms[0].id) : '',
      subjectId: '',
      periodNumber: 1,
      date: todayIsoDate(),
      checkInTime: '07:55',
      checkOutTime: '12:00',
      status: 'PRESENT',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (att: Attendance) => {
    setEditing(att);
    form.reset({
      studentId: String(att.studentId),
      classroomId: String(att.classroomId),
      subjectId: att.subjectId ? String(att.subjectId) : '',
      periodNumber: att.periodNumber || 1,
      date: att.date,
      checkInTime: att.checkInTime || '',
      checkOutTime: att.checkOutTime || '',
      status: att.status,
      notes: att.notes || '',
    });
    setModalOpen(true);
  };

  const bulkStudents = useMemo(() => {
    if (!bulkClassroomId) return [];
    const cls = classrooms.find((c) => String(c.id) === bulkClassroomId);
    const matching = students.filter(
      (s) =>
        String(s.classroomId) === bulkClassroomId ||
        (cls && s.gradeLevel === cls.grade),
    );
    return matching.slice(0, 30);
  }, [bulkClassroomId, classrooms, students]);

  const openBulkRollCall = () => {
    const defaultClassId = classroomId || (classrooms[0] ? String(classrooms[0].id) : '');
    setBulkClassroomId(defaultClassId);
    setBulkDate(todayIsoDate());
    setBulkStatuses({});
    setBulkOpen(true);
  };

  const handleBulkSave = async () => {
    if (!bulkClassroomId || bulkStudents.length === 0) return;
    setBulkSaving(true);
    try {
      for (const s of bulkStudents) {
        const status = bulkStatuses[s.id] || 'PRESENT';
        await attendanceApi.create({
          studentId: s.id,
          classroomId: Number(bulkClassroomId),
          date: bulkDate,
          checkInTime: status === 'ABSENT' ? '' : status === 'LATE' ? '08:15' : '07:55',
          checkOutTime: status === 'ABSENT' ? '' : '12:00',
          status,
          notes: status === 'ABSENT' ? 'Marked via daily roll call' : '',
        });
      }
      toast.success(`Saved roll call for ${bulkStudents.length} student(s)`);
      queryClient.invalidateQueries({queryKey: ['attendance']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setBulkOpen(false);
    } catch (err) {
      toast.error(parseApiError(err, 'Failed to save roll call').message);
    } finally {
      setBulkSaving(false);
    }
  };

  /* ---------- Teacher Attendance State ---------- */
  const {data: teachersPage, isLoading: teachersLoading} = useQuery({
    queryKey: ['teachers', 'dropdown'],
    queryFn: () => teachersApi.list({size: 300}),
  });

  const allTeachers = teachersPage?.content || [];
  const [teacherDateFilter, setTeacherDateFilter] = useState(todayIsoDate());
  const [teacherStatuses, setTeacherStatuses] = useState<Record<number, 'PRESENT' | 'ABSENT' | 'ON_LEAVE'>>({});

  const teacherAttendanceKPI = useMemo(() => {
    const total = allTeachers.length;
    const present = Object.values(teacherStatuses).filter((s) => s === 'PRESENT').length;
    const absent = Object.values(teacherStatuses).filter((s) => s === 'ABSENT').length;
    const onLeave = Object.values(teacherStatuses).filter((s) => s === 'ON_LEAVE').length;
    return {total, present, absent, onLeave};
  }, [allTeachers, teacherStatuses]);

  const initializeTeacherStatuses = () => {
    const next: Record<number, 'PRESENT' | 'ABSENT' | 'ON_LEAVE'> = {};
    for (const t of allTeachers) {
      next[t.id] = t.status === 'ACTIVE' ? 'PRESENT' : 'ON_LEAVE';
    }
    setTeacherStatuses(next);
  };

  const handleSaveTeacherAttendance = async () => {
    const updates = allTeachers.map((t) => {
      const status = teacherStatuses[t.id];
      return teachersApi.update(t.id, {
        status: status === 'PRESENT' ? 'ACTIVE' : status === 'ABSENT' ? 'ON_LEAVE' : 'ON_LEAVE',
      });
    });
    try {
      await Promise.all(updates);
      toast.success(`Saved attendance for ${allTeachers.length} teacher(s)`);
      queryClient.invalidateQueries({queryKey: ['teachers']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
    } catch (err) {
      toast.error(parseApiError(err, 'Failed to save teacher attendance').message);
    }
  };

  /* ---------- Teacher Summary Aggregation ---------- */
  const teacherSummary = useMemo(() => {
    const map = new Map<number, TeacherAttendanceSummary>();
    for (const t of allTeachers) {
      map.set(t.id, {
        teacherId: t.id,
        teacherCode: t.teacherCode,
        fullName: t.fullName,
        subject: t.subject,
        department: t.department,
        present: 0,
        absent: 0,
        onLeave: 0,
        total: 0,
      });
    }
    for (const [tid, status] of Object.entries(teacherStatuses)) {
      const t = map.get(Number(tid));
      if (!t) continue;
      t.total += 1;
      if (status === 'PRESENT') t.present += 1;
      else if (status === 'ABSENT') t.absent += 1;
      else if (status === 'ON_LEAVE') t.onLeave += 1;
    }
    return Array.from(map.values());
  }, [allTeachers, teacherStatuses]);

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/60 pb-2">
        <button
          type="button"
          onClick={() => setTab('students')}
          className={cn(
            'px-4 py-2 text-xs font-medium rounded-lg transition-colors',
            tab === 'students'
              ? 'bg-indigo-50 text-indigo-700 shadow-sm'
              : 'text-slate-600 hover:bg-slate-50',
          )}
        >
          <Users className="w-3.5 h-3.5" /> Student Attendance
        </button>
        <button
          type="button"
          onClick={() => setTab('teachers')}
          className={cn(
            'px-4 py-2 text-xs font-medium rounded-lg transition-colors',
            tab === 'teachers'
              ? 'bg-indigo-50 text-indigo-700 shadow-sm'
              : 'text-slate-600 hover:bg-slate-50',
          )}
        >
          <Users className="w-3.5 h-3.5" /> Teacher Attendance
        </button>
      </div>

      {/* ============ STUDENT ATTENDANCE SUMMARY ============ */}
      {tab === 'students' ? (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
                {t.admin.attendance.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t.admin.attendance.subtitle}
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
              <Button variant="secondary" onClick={openBulkRollCall} size="md">
                <UserCheck className="w-4 h-4" />
                {t.admin.attendance.bulkRollCall}
              </Button>
              <Button onClick={openCreate} size="md">
                <Plus className="w-4 h-4" />
                {t.admin.attendance.markAttendance}
              </Button>
            </div>
          </div>

          {/* Table Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label="Search students"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Search student name, code, class..."
                    className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <select
                  aria-label="Filter by classroom"
                  value={classroomId}
                  onChange={(e) => {
                    setClassroomId(e.target.value);
                    setPage(0);
                  }}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">All Classes</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                variant="secondary"
                disabled={filteredStudentSummary.length === 0}
                onClick={() =>
                  exportToCsv(
                    `student-attendance-summary-${todayIsoDate()}.csv`,
                    filteredStudentSummary.map((s) => ({
                      ID: `STU-${String(s.studentId).padStart(3, '0')}`,
                      Student: s.fullName,
                      Code: s.studentCode,
                      Class: s.classroomName,
                      Grade: s.gradeLevel,
                      Present: s.present,
                      Absent: s.absent,
                      Late: s.late,
                      Excused: s.excused,
                      Total: s.total,
                    })),
                  )
                }
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
            </div>

            {isLoading ? (
              <div className="p-5">
                <TableSkeleton rows={6} cols={8} />
              </div>
            ) : filteredStudentSummary.length === 0 ? (
              <EmptyState
                icon={CalendarCheck}
                title="No student attendance records found"
                description="No students match your current search or class filter."
                actionLabel="Mark Attendance"
                onAction={openCreate}
              />
            ) : (
              <div className="px-4 space-y-2">
                {pagedStudentSummary.map((s) => (
                  <div
                    key={s.studentId}
                    className="flex items-center justify-between px-4 py-3 rounded-lg border border-slate-100 bg-white hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={s.fullName} indexOrRole={s.studentId} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <div className="font-medium text-slate-900 text-sm">
                            {s.fullName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate">
                            {s.studentCode}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <span className="font-medium">{s.classroomName}</span>
                          <span>·</span>
                          <span>Grade {s.gradeLevel}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="text-emerald-600 font-medium">{s.present}</span>
                      <span className="text-amber-600 font-medium">{s.late}</span>
                      <span className="text-red-600 font-medium">{s.absent}</span>
                      <span className="text-slate-600 font-medium">{s.excused}</span>
                      <span className="text-slate-500">{s.total}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit({...({} as Attendance), studentId: s.studentId} as Attendance)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Pagination
              page={safeStudentPage}
              totalPages={studentTotalPages}
              totalElements={filteredStudentSummary.length}
              size={studentPageSize}
              onPageChange={setPage}
            />
          </div>

          {/* Single Create/Edit Modal */}
          <Modal
            open={modalOpen}
            onClose={() => {
              setModalOpen(false);
              setEditing(null);
            }}
            title={editing ? 'Edit Attendance Record' : 'Mark Student Attendance'}
            description="Log check-in/out times and attendance status."
          >
            <form
              onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select label="Student" {...form.register('studentId')}>
                  <option value="">Select student</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.studentCode} — {s.fullName}
                    </option>
                  ))}
                </Select>
                <Select label="Classroom" {...form.register('classroomId')}>
                  <option value="">Select classroom</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Select label="Subject (Optional)" {...form.register('subjectId')}>
                  <option value="">Daily Roll Call</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Input label="Date" type="date" {...form.register('date')} />
                <Select label="Status" {...form.register('status')}>
                  <option value="PRESENT">Present</option>
                  <option value="LATE">Late</option>
                  <option value="ABSENT">Absent</option>
                  <option value="EXCUSED">Excused</option>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Check-In Time" type="time" {...form.register('checkInTime')} />
                <Input label="Check-Out Time" type="time" {...form.register('checkOutTime')} />
              </div>

              <Input label="Notes" placeholder="Optional reason or note..." {...form.register('notes')} />

              <div className="pt-2 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={saveMutation.isPending}>
                  {editing ? 'Save Changes' : 'Save Attendance'}
                </Button>
              </div>
            </form>
          </Modal>

          {/* Bulk Roll Call Modal */}
          <Modal
            open={bulkOpen}
            onClose={() => setBulkOpen(false)}
            title="Classroom Bulk Roll Call"
            description="Mark attendance for an entire class cohort in one submission."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Class Cohort"
                  value={bulkClassroomId}
                  onChange={(e) => {
                    setBulkClassroomId(e.target.value);
                    setBulkStatuses({});
                  }}
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Grade {c.grade})
                    </option>
                  ))}
                </Select>
                <Input
                  label="Roll Call Date"
                  type="date"
                  value={bulkDate}
                  onChange={(e) => setBulkDate(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  {bulkStudents.length} student{bulkStudents.length === 1 ? '' : 's'} in cohort
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<number, AttendanceStatus> = {};
                    bulkStudents.forEach((s) => {
                      next[s.id] = 'PRESENT';
                    });
                    setBulkStatuses(next);
                  }}
                  className="font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  Mark All Present
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {bulkStudents.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No students assigned to this class yet.
                  </div>
                ) : (
                  bulkStudents.map((s) => {
                    const current = bulkStatuses[s.id] || 'PRESENT';
                    return (
                      <div
                        key={s.id}
                        className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-white"
                      >
                        <div>
                          <div className="text-xs font-medium text-slate-900">{s.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-400">{s.studentCode}</div>
                        </div>
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                          {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as AttendanceStatus[]).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  setBulkStatuses((prev) => ({...prev, [s.id]: st}))
                                }
                                className={cn(
                                  'px-2 py-1 text-[10px] font-semibold rounded-md transition-colors cursor-pointer',
                                  current === st
                                    ? 'bg-slate-900 text-white'
                                    : 'text-slate-600 hover:text-slate-900',
                                )}
                              >
                                {st}
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <Button variant="secondary" onClick={() => setBulkOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleBulkSave}
                  isLoading={bulkSaving}
                  disabled={bulkStudents.length === 0}
                >
                  Save Roll Call
                </Button>
              </div>
            </div>
          </Modal>

          <ConfirmDialog
            open={Boolean(deleting)}
            onClose={() => setDeleting(null)}
            onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
            title="Delete Attendance Record"
            message={`Delete attendance entry for ${deleting?.studentName || 'this student'} on ${formatIsoDate(deleting?.date)}?`}
            isLoading={deleteMutation.isPending}
          />
        </>
      ) : (
        /* ============ TEACHER ATTENDANCE SUMMARY ============ */
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
                Teacher Attendance
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Track daily teacher presence and leave status across all staff.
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
              <Button onClick={handleSaveTeacherAttendance} size="md">
                <Save className="w-4 h-4" />
                Save Teacher Attendance
              </Button>
            </div>
          </div>

          {/* Teacher Cards */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search teacher name or code..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  Date:
                </span>
                <Input
                  label=""
                  type="date"
                  value={teacherDateFilter}
                  onChange={(e) => setTeacherDateFilter(e.target.value)}
                  className="w-48 px-2 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <Button
                onClick={() => {
                  initializeTeacherStatuses();
                  toast.success('Teacher statuses reset to current records');
                }}
                variant="secondary"
                size="sm"
              >
                <Clock className="w-3.5 h-3.5" />
                Reset
              </Button>
            </div>

            {teachersLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100/50"></div>
                ))}
              </div>
            ) : allTeachers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No teachers found"
                description="No teacher records available to track attendance."
              />
            ) : (
              <div className="px-4 space-y-2">
                {teacherSummary.map((t) => {
                  const current = teacherStatuses[t.teacherId] || 'PRESENT';
                  return (
                    <div
                      key={t.teacherId}
                      className="flex items-center justify-between px-4 py-3 rounded-lg border border-slate-100 bg-white hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={t.fullName} indexOrRole={t.teacherId} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <div className="font-medium text-slate-900 text-sm">
                              {t.fullName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 truncate">
                              {t.teacherCode}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
                            <span className="font-medium">{t.subject}</span>
                            <span>·</span>
                            <span>{t.department}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs tabular-nums">
                        <span className="text-emerald-600 font-medium">{t.present}</span>
                        <span className="text-amber-600 font-medium">{t.absent}</span>
                        <span className="text-slate-600 font-medium">{t.onLeave}</span>
                        <span className="text-slate-500">{t.total}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const currentStatus = teacherStatuses[t.teacherId] || 'PRESENT';
                            const next =
                              currentStatus === 'PRESENT'
                                ? 'ABSENT'
                                : currentStatus === 'ABSENT'
                                  ? 'ON_LEAVE'
                                  : 'PRESENT';
                            setTeacherStatuses((prev) => ({...prev, [t.teacherId]: next}));
                          }}
                          className={cn(
                            'p-1.5 rounded-lg transition-colors',
                            current === 'PRESENT'
                              ? 'bg-emerald-100 text-emerald-600'
                              : current === 'ABSENT'
                                ? 'bg-red-100 text-red-600'
                                : 'bg-amber-100 text-amber-600',
                          )}
                          title="Toggle status"
                        >
                          <UserX className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
