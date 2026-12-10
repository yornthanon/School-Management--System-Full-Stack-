import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  ArrowRightLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Plus,
  School,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {enrollmentsApi} from '@/src/api/enrollments';
import {studentsApi} from '@/src/api/students';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {StatusText} from '@/src/components/ui/StatusText';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {availableSeats, hasAvailableSeats} from '@/src/lib/adminStats';
import {parseApiError} from '@/src/lib/errorParser';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {cn, exportToCsv, formatIsoDate, todayIsoDate} from '@/src/lib/utils';
import type {StudentClassEnrollment} from '@/src/types';

export function EnrollmentPage() {
  const queryClient = useQueryClient();
  const {t} = useLanguage();
  const [page, setPage] = useState(0);
  const [classroomFilter, setClassroomFilter] = useState('');
  const [search, setSearch] = useState('');

  // Enroll modal state (multi-select + search)
  const [modalOpen, setModalOpen] = useState(false);
  const [targetClassroomId, setTargetClassroomId] = useState('');
  const [enrolledDate, setEnrolledDate] = useState(todayIsoDate());
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [enrollWarning, setEnrollWarning] = useState<string | null>(null);

  // Move modal state
  const [moving, setMoving] = useState<StudentClassEnrollment | null>(null);
  const [moveClassroomId, setMoveClassroomId] = useState('');
  const [moveError, setMoveError] = useState<string | null>(null);

  // Remove confirmation state
  const [removing, setRemoving] = useState<StudentClassEnrollment | null>(null);

  const {data: enrollmentsPage, isLoading} = useQuery({
    queryKey: ['enrollments', {page, classroomFilter, search}],
    queryFn: () =>
      enrollmentsApi.list({
        page,
        size: 15,
        classroomId: classroomFilter || undefined,
        search: search || undefined,
      }),
  });

  const {data: allEnrollmentsForRoom = []} = useQuery({
    queryKey: ['enrollments', 'by-classroom', targetClassroomId],
    queryFn: () => enrollmentsApi.byClassroom(Number(targetClassroomId)),
    enabled: Boolean(targetClassroomId) && modalOpen,
  });

  const {data: studentsPage} = useQuery({
    queryKey: ['students', 'dropdown'],
    queryFn: () => studentsApi.list({size: 200}),
  });

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 50}),
  });

  const rows = enrollmentsPage?.content || [];
  const students = studentsPage?.content || [];
  const classrooms = classroomsPage?.content || [];

  const enrolledInTargetSet = useMemo(() => {
    return new Set(
      allEnrollmentsForRoom.filter((e) => e.status === 'ENROLLED').map((e) => e.studentId),
    );
  }, [allEnrollmentsForRoom]);

  const filteredModalStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q),
    );
  }, [students, studentQuery]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({queryKey: ['enrollments']});
    queryClient.invalidateQueries({queryKey: ['students']});
    queryClient.invalidateQueries({queryKey: ['classrooms']});
    queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
  };

  const enrollMutation = useMutation({
    mutationFn: () =>
      enrollmentsApi.createBatch({
        studentIds: selectedStudentIds,
        classroomId: Number(targetClassroomId),
        enrolledDate,
      }),
    onSuccess: (created) => {
      toast.success(
        created.length === 1
          ? `${created[0].studentName} enrolled in ${created[0].classroomName}`
          : `${created.length} students enrolled`,
      );
      invalidateAll();
      setModalOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err, 'Failed to enroll student(s)');
      const detailMsg = Object.values(parsed.details)[0] || parsed.message;
      setEnrollWarning(detailMsg);
      toast.error(detailMsg);
    },
  });

  const moveMutation = useMutation({
    mutationFn: () => enrollmentsApi.move(moving!.id, Number(moveClassroomId)),
    onSuccess: (updated) => {
      toast.success(`Moved ${updated.studentName} to ${updated.classroomName}`);
      invalidateAll();
      setMoving(null);
      setMoveError(null);
    },
    onError: (err) => {
      const parsed = parseApiError(err, 'Failed to move student');
      const detailMsg = Object.values(parsed.details)[0] || parsed.message;
      setMoveError(detailMsg);
      toast.error(detailMsg);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => enrollmentsApi.remove(id),
    onSuccess: () => {
      toast.success('Enrollment removed');
      invalidateAll();
      setRemoving(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to remove enrollment').message);
    },
  });

  const openEnrollModal = () => {
    const defaultRoom =
      classroomFilter ||
      String(
        classrooms.find((c) => hasAvailableSeats(c.studentCount ?? 0, c.capacity))?.id ||
          classrooms[0]?.id ||
          '',
      );
    setTargetClassroomId(defaultRoom);
    setEnrolledDate(todayIsoDate());
    setStudentQuery('');
    setSelectedStudentIds([]);
    setEnrollWarning(null);
    setModalOpen(true);
  };

  const openMoveModal = (item: StudentClassEnrollment) => {
    const otherRoom = classrooms.find((c) => c.id !== item.classroomId);
    setMoving(item);
    setMoveClassroomId(otherRoom ? String(otherRoom.id) : String(item.classroomId));
    setMoveError(null);
  };

  const toggleStudentSelection = (studentId: number, fullName: string) => {
    if (enrolledInTargetSet.has(studentId)) {
      const targetName =
        classrooms.find((c) => String(c.id) === targetClassroomId)?.name || 'this classroom';
      const msg = `${fullName} is already enrolled in ${targetName}.`;
      setEnrollWarning(msg);
      toast.warning(msg);
      return;
    }
    setEnrollWarning(null);
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
  };

  const handleConfirmEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetClassroomId) {
      setEnrollWarning('Please select a classroom.');
      return;
    }
    if (selectedStudentIds.length === 0) {
      setEnrollWarning('Select at least one student to enroll.');
      return;
    }
    setEnrollWarning(null);
    enrollMutation.mutate();
  };

  const columns: TableColumn<StudentClassEnrollment>[] = [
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
      key: 'classroomName',
      header: 'Class & Grade',
      cellClassName: 'whitespace-nowrap',
      render: (item) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{item.classroomName}</div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {item.grade ? `Grade ${item.grade}` : 'K–12 Cohort'}
          </div>
        </div>
      ),
    },
    {
      key: 'academicYear',
      header: 'Academic Year',
      cellClassName: 'text-slate-600 font-mono text-xs tabular-nums',
      render: (item) => item.academicYear,
    },
    {
      key: 'enrolledDate',
      header: 'Start / Enrolled',
      cellClassName: 'text-slate-600 text-xs tabular-nums whitespace-nowrap',
      render: (item) => formatIsoDate(item.startDate || item.enrolledDate),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusText status={item.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openMoveModal(item)}
            aria-label={`Move ${item.studentName} to another classroom`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors whitespace-nowrap"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Move</span>
          </button>
          <button
            type="button"
            onClick={() => setRemoving(item)}
            aria-label={`Remove enrollment for ${item.studentName}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const kpi = useMemo(() => {
    const total = enrollmentsPage?.totalElements ?? rows.length;
    const enrolled = rows.filter((r) => r.status === 'ENROLLED').length;
    const completed = rows.filter((r) => r.status !== 'ENROLLED').length;
    const totalSeats = classrooms.reduce((sum, c) => sum + (c.capacity || 0), 0);
    const usedSeats = classrooms.reduce((sum, c) => sum + (c.studentCount ?? 0), 0);
    return {
      total,
      enrolled,
      completed,
      seatsLeft: Math.max(0, totalSeats - usedSeats),
    };
  }, [enrollmentsPage, rows, classrooms]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
            {t.admin.enrollment.title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t.admin.enrollment.subtitle}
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
          <Button onClick={openEnrollModal} size="md">
            <Plus className="w-4 h-4" />
            {t.admin.enrollment.enrollButton}
          </Button>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search enrollments"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search student or classroom..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by classroom"
              value={classroomFilter}
              onChange={(e) => {
                setClassroomFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All classrooms</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            disabled={rows.length === 0}
            onClick={() =>
              exportToCsv(
                `enrollments-${todayIsoDate()}.csv`,
                rows.map((r) => ({
                  StudentID: r.studentCode || r.studentId,
                  StudentName: r.studentName || '',
                  Classroom: r.classroomName || '',
                  Grade: r.grade || '',
                  AcademicYear: r.academicYear || '',
                  EnrolledDate: r.enrolledDate,
                  Status: r.status,
                })),
              )
            }
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No enrollments recorded"
            description="Assign students to classrooms to track attendance and academic grades."
            actionLabel="Enroll Student"
            onAction={openEnrollModal}
          />
        ) : (
          <>
            <Table data={rows} columns={columns} keyExtractor={(r) => r.id} />
            <Pagination
              page={enrollmentsPage?.number ?? 0}
              totalPages={enrollmentsPage?.totalPages ?? 1}
              totalElements={enrollmentsPage?.totalElements ?? 0}
              size={enrollmentsPage?.size ?? 15}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Enroll One or Multiple Students Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Enroll Students in Classroom"
        description="Search and select one or more students to assign to a classroom."
      >
        <form onSubmit={handleConfirmEnroll} className="space-y-4">
          {enrollWarning ? (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800"
            >
              {enrollWarning}
            </div>
          ) : null}

          <Select
            label="Target Classroom"
            value={targetClassroomId}
            onChange={(e) => {
              setTargetClassroomId(e.target.value);
              setSelectedStudentIds([]);
              setEnrollWarning(null);
            }}
          >
            <option value="">Select classroom</option>
            {classrooms.map((c) => {
              const seatsLeft = availableSeats(c.studentCount ?? 0, c.capacity);
              return (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.academicYear}) — {seatsLeft} seats available
                </option>
              );
            })}
          </Select>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-700">
                Select Students ({selectedStudentIds.length} selected)
              </label>
              {selectedStudentIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds([])}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Clear selection
                </button>
              ) : null}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search students to enroll"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Search student by name, code, or email..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>

            <div className="border border-slate-200 rounded-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
              {filteredModalStudents.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No students match your search.
                </p>
              ) : (
                filteredModalStudents.map((s) => {
                  const alreadyInRoom = enrolledInTargetSet.has(s.id);
                  const checked = selectedStudentIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleStudentSelection(s.id, s.fullName)}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left text-xs transition-colors',
                        alreadyInRoom
                          ? 'bg-slate-50 text-slate-400'
                          : checked
                            ? 'bg-[#EEF1FF] text-slate-900'
                            : 'hover:bg-slate-50 text-slate-700',
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={cn(
                            'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                            checked
                              ? 'bg-[#4F5DF5] border-[#4F5DF5] text-white'
                              : 'border-slate-300 bg-white',
                          )}
                        >
                          {checked ? <Check className="w-3 h-3" /> : null}
                        </span>
                        <div className="min-w-0">
                          <span className="font-medium truncate block">{s.fullName}</span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {s.studentCode} · {s.email}
                          </span>
                        </div>
                      </div>
                      {alreadyInRoom ? (
                        <span className="text-[11px] font-medium text-amber-700 shrink-0">
                          Already enrolled
                        </span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <Input
            label="Enrollment Date"
            type="date"
            value={enrolledDate}
            onChange={(e) => setEnrolledDate(e.target.value)}
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={enrollMutation.isPending}>
              {enrollMutation.isPending
                ? 'Enrolling...'
                : `Confirm Enrollment (${selectedStudentIds.length})`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Move Student to Another Classroom Modal */}
      <Modal
        open={Boolean(moving)}
        onClose={() => {
          setMoving(null);
          setMoveError(null);
        }}
        title="Move Student to Another Classroom"
        description={
          moving
            ? `Transfer ${moving.studentName} from ${moving.classroomName} to a new classroom.`
            : undefined
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!moveClassroomId) {
              setMoveError('Select a destination classroom.');
              return;
            }
            moveMutation.mutate();
          }}
          className="space-y-4"
        >
          {moveError ? (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {moveError}
            </div>
          ) : null}

          <Select
            label="Destination Classroom"
            value={moveClassroomId}
            onChange={(e) => {
              setMoveClassroomId(e.target.value);
              setMoveError(null);
            }}
          >
            {classrooms
              .filter((c) => c.id !== moving?.classroomId)
              .map((c) => {
                const seatsLeft = availableSeats(c.studentCount ?? 0, c.capacity);
                return (
                  <option key={c.id} value={c.id} disabled={seatsLeft <= 0}>
                    {c.name} ({c.academicYear}) — {seatsLeft} seats available
                  </option>
                );
              })}
          </Select>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setMoving(null);
                setMoveError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={moveMutation.isPending}>
              {moveMutation.isPending ? 'Moving...' : 'Move Student'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && removeMutation.mutate(removing.id)}
        title="Remove Enrollment"
        message={`Unenroll ${removing?.studentName} from ${removing?.classroomName}?`}
        confirmLabel="Remove"
        isLoading={removeMutation.isPending}
      />
    </div>
  );
}

