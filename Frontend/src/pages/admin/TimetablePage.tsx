import {useState, useMemo, useCallback, useEffect} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  Plus,
  Trash2,
  Download,
  Printer,
  Wand2,
  LayoutGrid,
} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {subjectsApi} from '@/src/api/subjects';
import {teachersApi} from '@/src/api/teachers';
import {timetableApi} from '@/src/api/timetable';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {parseApiError} from '@/src/lib/errorParser';
import type {DayOfWeek, TimetableSlot, Subject, Teacher, Classroom} from '@/src/types';

const DAYS: Array<{key: DayOfWeek; label: string}> = [
  {key: 'MON', label: 'Monday'},
  {key: 'TUE', label: 'Tuesday'},
  {key: 'WED', label: 'Wednesday'},
  {key: 'THU', label: 'Thursday'},
  {key: 'FRI', label: 'Friday'},
  {key: 'SAT', label: 'Saturday'},
];

const PERIODS = [1, 2, 3, 4, 5, 6, 7];

const BREAKS: Array<{key: string; label: string}> = [
  {key: 'break', label: 'Morning Break'},
  {key: 'lunch', label: 'Lunch'},
];

const ROWS: Array<{key: string; label: string; value: number | string}> = [
  ...PERIODS.map((p) => ({key: `p${p}`, label: `Period ${p}`, value: p})),
  ...BREAKS.map((b) => ({key: b.key, label: b.label, value: b.key})),
];

const subjectColor = (subjectName: string) => {
  const hash = subjectName.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) & 0xffffffff, 0);
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 70%, 60%)`;
};

export function TimetablePage() {
  const queryClient = useQueryClient();

  const [viewBy, setViewBy] = useState<'class' | 'room'>('class');
  const [selectedId, setSelectedId] = useState<string>('');
  const [draggedSlotId, setDraggedSlotId] = useState<number | null>(null);
  const [draggedSlotData, setDraggedSlotData] = useState<TimetableSlot | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSlot, setDrawerSlot] = useState<TimetableSlot | null>(null);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [autoGenLoading, setAutoGenLoading] = useState(false);

  // Drawer form state (separate from drawerSlot to avoid Partial<TimetableSlot> issues)
  const [formDay, setFormDay] = useState<DayOfWeek>('MON');
  const [formPeriod, setFormPeriod] = useState<number>(1);
  const [formSubjectId, setFormSubjectId] = useState<string>('');
  const [formTeacherId, setFormTeacherId] = useState<string>('');
  const [formRoomNumber, setFormRoomNumber] = useState<string>('');
  const [formStartTime, setFormStartTime] = useState<string>('08:00');
  const [formEndTime, setFormEndTime] = useState<string>('08:50');

  const classroomsPage = useQuery({
    queryKey: ['classrooms', 'timetable-filter'],
    queryFn: () => classroomsApi.list({size: 100, sort: 'name,asc'}),
  });
  const classrooms = classroomsPage.data?.content || [];

  const subjectsPage = useQuery({
    queryKey: ['subjects', 'timetable-dropdown'],
    queryFn: () => subjectsApi.list({size: 100, sort: 'name,asc'}),
  });
  const subjects = subjectsPage.data?.content || [];

  const teachersPage = useQuery({
    queryKey: ['teachers', 'timetable-dropdown'],
    queryFn: () => teachersApi.list({size: 100, sort: 'fullName,asc'}),
  });
  const teachers = teachersPage.data?.content || [];

  const {data: slots = [], isLoading} = useQuery({
    queryKey: ['timetable', 'admin', viewBy, selectedId],
    queryFn: () =>
      timetableApi.list({
        classroomId: viewBy === 'class' && selectedId ? Number(selectedId) : undefined,
      }),
    enabled: Boolean(selectedId),
  });

  const selectedClassroom = classrooms.find((c) => String(c.id) === selectedId);
  const selectedTeacher = teachers.find((t) => String(t.id) === selectedId);

  const slotMap = useMemo(() => {
    const map = new Map<string, TimetableSlot>();
    for (const s of slots) {
      map.set(`${s.dayOfWeek}-${s.periodNumber}`, s);
    }
    return map;
  }, [slots]);

  const periodCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const s of slots) {
      map.set(s.classroomId, (map.get(s.classroomId) || 0) + 1);
    }
    return map;
  }, [slots]);

  const createMutation = useMutation({
    mutationFn: (payload: {
      classroomId: number;
      dayOfWeek: DayOfWeek;
      periodNumber: number;
      subjectId: number;
      teacherId: number;
      roomNumber: string;
      startTime: string;
      endTime: string;
    }) => timetableApi.create(payload),
    onSuccess: () => {
      toast.success('Slot scheduled');
      setConflictError(null);
      queryClient.invalidateQueries({queryKey: ['timetable']});
      setDrawerOpen(false);
    },
    onError: (err) => {
      const msg = parseApiError(err, 'Failed to schedule slot').message;
      setConflictError(msg);
      toast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: number;
      dayOfWeek: DayOfWeek;
      periodNumber: number;
      subjectId: number;
      teacherId: number;
      roomNumber: string;
      startTime: string;
      endTime: string;
    }) => {
      await timetableApi.remove(payload.id);
      return timetableApi.create({
        academicYear: drawerSlot?.academicYear || '',
        classroomId: drawerSlot?.classroomId || 0,
        dayOfWeek: payload.dayOfWeek,
        periodNumber: payload.periodNumber,
        subjectId: payload.subjectId,
        teacherId: payload.teacherId,
        roomNumber: payload.roomNumber,
        startTime: payload.startTime,
        endTime: payload.endTime,
      });
    },
    onSuccess: () => {
      toast.success('Slot updated');
      setConflictError(null);
      queryClient.invalidateQueries({queryKey: ['timetable']});
      setDrawerOpen(false);
      setDrawerSlot(null);
    },
    onError: (err) => {
      const msg = parseApiError(err, 'Failed to update slot').message;
      setConflictError(msg);
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => timetableApi.remove(id),
    onSuccess: () => {
      toast.success('Slot removed');
      queryClient.invalidateQueries({queryKey: ['timetable']});
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to remove slot').message),
  });

  const clearMutation = useMutation({
    mutationFn: () => Promise.all(slots.map((s) => timetableApi.remove(s.id))),
    onSuccess: () => {
      toast.success('Timetable cleared');
      queryClient.invalidateQueries({queryKey: ['timetable']});
    },
    onError: (err) => toast.error(parseApiError(err, 'Failed to clear timetable').message),
  });

  const exportMutation = useMutation({
    mutationFn: () =>
      timetableApi.list({
        classroomId: viewBy === 'class' && selectedId ? Number(selectedId) : undefined,
      }),
    onSuccess: (data) => {
      const csv = [
        ['Day', 'Period', 'Subject', 'Teacher', 'Room', 'Start', 'End'],
        ...data.map((s) => [s.dayOfWeek, s.periodNumber, s.subjectName, s.teacherName, s.roomNumber, s.startTime, s.endTime]),
      ]
        .map((r) => r.join(','))
        .join('\n');
      const blob = new Blob([csv], {type: 'text/csv'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'timetable.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Timetable exported');
    },
    onError: (err) => toast.error(parseApiError(err, 'Export failed').message),
  });

  useEffect(() => {
    if (!selectedId && (viewBy === 'class' ? classrooms.length : teachers.length) > 0) {
      if (viewBy === 'class') setSelectedId(String(classrooms[0].id));
      else setSelectedId(String(teachers[0].id));
    }
  }, [classrooms, teachers, viewBy, selectedId]);

  const totalPeriods = slots.length;

  const handleDragStart = (slot: TimetableSlot) => {
    setDraggedSlotId(slot.id);
    setDraggedSlotData(slot);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, day: DayOfWeek, period: number) => {
    e.preventDefault();
    if (!draggedSlotData) return;
    if (draggedSlotData.dayOfWeek === day && draggedSlotData.periodNumber === period) {
      setDraggedSlotId(null);
      setDraggedSlotData(null);
      return;
    }
    updateMutation.mutate({
      id: draggedSlotData.id,
      dayOfWeek: day,
      periodNumber: period,
      subjectId: draggedSlotData.subjectId,
      teacherId: draggedSlotData.teacherId,
      roomNumber: draggedSlotData.roomNumber,
      startTime: draggedSlotData.startTime,
      endTime: draggedSlotData.endTime,
    });
    setDraggedSlotId(null);
    setDraggedSlotData(null);
  };

  const openSlotInspector = (slot: TimetableSlot | null) => {
    setDrawerSlot(slot);
    setConflictError(null);
    setDrawerOpen(true);
    if (slot) {
      setFormDay(slot.dayOfWeek);
      setFormPeriod(slot.periodNumber);
      setFormSubjectId(String(slot.subjectId));
      setFormTeacherId(String(slot.teacherId));
      setFormRoomNumber(slot.roomNumber);
      setFormStartTime(slot.startTime);
      setFormEndTime(slot.endTime);
    } else {
      setFormDay('MON');
      setFormPeriod(1);
      setFormSubjectId('');
      setFormTeacherId('');
      setFormRoomNumber(selectedClassroom?.roomNumber || '');
      setFormStartTime('08:00');
      setFormEndTime('08:50');
    }
  };

  const saveDrawerSlot = () => {
    const classroomId = drawerSlot?.classroomId || (viewBy === 'class' && selectedClassroom ? selectedClassroom.id : 0);
    if (!classroomId) return;
    const subjectId = Number(formSubjectId);
    const teacherId = Number(formTeacherId);
    if (!subjectId || !teacherId) {
      toast.error('Please select subject and teacher.');
      return;
    }
    const payload = {
      classroomId,
      dayOfWeek: formDay,
      periodNumber: formPeriod,
      subjectId,
      teacherId,
      roomNumber: formRoomNumber,
      startTime: formStartTime,
      endTime: formEndTime,
    };
    if (drawerSlot?.id) {
      updateMutation.mutate({id: drawerSlot.id, ...payload});
    } else {
      createMutation.mutate(payload);
    }
  };

  const autoGenerate = async () => {
    if (viewBy !== 'class' || !selectedClassroom) {
      toast.error('Auto-generate works per classroom. Select a class first.');
      return;
    }
    setAutoGenLoading(true);
    try {
      const classroom = selectedClassroom;
      const subjList = subjects.filter(
        (s) => s.educationLevel === selectedClassroom.educationLevel || s.educationLevel === 'ALL',
      );
      if (subjList.length === 0) {
        toast.error('No subjects available for this grade level.');
        return;
      }
      await Promise.all(slots.filter((s) => s.classroomId === classroom.id).map((s) => timetableApi.remove(s.id)));
      const usedTeacherSlot = new Set<string>();
      const usedRoomSlot = new Set<string>();
      let subjIdx = 0;
      for (const d of DAYS) {
        for (const p of PERIODS) {
          const subj = subjList[subjIdx % subjList.length];
          const teacher = teachers.find((t) => t.subject === subj.name) || teachers[0];
          if (!teacher) continue;
          const tKey = `${d.key}-${p}-${teacher.id}`;
          const rKey = `${d.key}-${p}-${classroom.roomNumber}`;
          if (usedTeacherSlot.has(tKey) || usedRoomSlot.has(rKey)) continue;
          usedTeacherSlot.add(tKey);
          usedRoomSlot.add(rKey);
          const startHour = 7 + p;
          await timetableApi.create({
            academicYear: classroom.academicYear,
            classroomId: classroom.id,
            dayOfWeek: d.key,
            periodNumber: p,
            startTime: `${String(startHour).padStart(2, '0')}:00`,
            endTime: `${String(startHour).padStart(2, '0')}:50`,
            subjectId: subj.id,
            teacherId: teacher.id,
            roomNumber: classroom.roomNumber,
          });
          subjIdx++;
        }
      }
      toast.success('Auto-generated timetable');
      queryClient.invalidateQueries({queryKey: ['timetable']});
    } catch (err: any) {
      toast.error(parseApiError(err, 'Auto-generate failed').message);
    } finally {
      setAutoGenLoading(false);
    }
  };

  const clearTimetable = () => {
    if (!selectedId) return;
    if (!window.confirm('Clear all timetable slots for this selection?')) return;
    clearMutation.mutate();
  };

  const renderSlotBlock = (slot: TimetableSlot, isDragged: boolean) => {
    const color = subjectColor(slot.subjectName || 'Subject');
    return (
      <div
        key={slot.id}
        draggable
        onDragStart={() => handleDragStart(slot)}
        onDragEnd={() => setDraggedSlotId(null)}
        className={`p-2 rounded-lg border text-slate-900 shadow-sm transition-all duration-200 ${
          isDragged ? 'opacity-50 scale-95' : ''
        } bg-[${color}]/20 border border-[${color}]/40`}
      >
        <div className="flex items-start justify-between gap-1.5 mb-0.5">
          <span className="font-semibold text-slate-900 leading-tight">{slot.subjectName}</span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openSlotInspector(slot);
            }}
            className="text-slate-400 hover:text-red-600 shrink-0"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
        <div className="text-[10px] text-slate-600 truncate">{slot.teacherName}</div>
        <div className="text-[10px] font-mono text-slate-400 tabular-nums">
          {slot.roomNumber} · {slot.startTime}–{slot.endTime}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-pulse rounded-lg bg-slate-200 h-32 w-full" />
        <p className="mt-2 text-xs text-slate-500">Loading timetable...</p>
      </div>
    );
  }

  if (!selectedId) {
    return (
      <div className="p-8 text-center">
        <EmptyState
          icon={CalendarClock}
          title="Select a class or room"
          description="Use the left selector to choose a class (Grades 1–12) or a room to view and build its timetable."
        />
      </div>
    );
  }

  const entityLabel = viewBy === 'class' ? `${selectedClassroom!.name} · Grade ${selectedClassroom!.grade} · ${selectedClassroom!.roomNumber}` : `${selectedTeacher!.fullName} · ${selectedTeacher!.subject}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-sm text-slate-900">
              Master Class Timetable
            </h2>
            <p className="text-xs text-slate-500 leading-none mt-1">
              Monday–Saturday · Periods 1–7 · Conflict-aware scheduling
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={autoGenerate} isLoading={autoGenLoading} disabled={!selectedId}>
              <Wand2 className="w-3.5 h-3.5" />
              Auto-Generate
            </Button>
            <Button variant="secondary" onClick={clearTimetable} disabled={!selectedId || slots.length === 0}>
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </Button>
            <Button variant="secondary" onClick={() => exportMutation.mutate()} disabled={slots.length === 0}>
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              Print
            </Button>
          </div>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="flex gap-4">
        {/* Left Selector Rail */}
        <div className="w-80 bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
          <div className="p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
              <LayoutGrid className="w-3 h-3" />
              View by
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 mb-4">
              <button
                type="button"
                onClick={() => setViewBy('class')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  viewBy === 'class' ? 'bg-[#4F5DF5] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                By Class (1–12)
              </button>
              <button
                type="button"
                onClick={() => setViewBy('room')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  viewBy === 'room' ? 'bg-[#4F5DF5] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                By Room
              </button>
            </div>

            <div className="mb-4">
              <Select
                label={`Select ${viewBy === 'class' ? 'Class' : 'Room'}`}
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {viewBy === 'class'
                  ? classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Grade {c.grade})
                      </option>
                    ))
                  : teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({t.subject})
                      </option>
                    ))}
              </Select>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider">Periods this week</span>
                <span className="text-sm font-semibold text-slate-900 tabular-nums">{totalPeriods}</span>
              </div>
              <div className="text-[10px] text-slate-500">
                {viewBy === 'class'
                  ? `${selectedClassroom!.name} · Grade ${selectedClassroom!.grade}`
                  : `${selectedTeacher!.fullName}`}
              </div>
            </div>
          </div>
        </div>

        {/* Right Grid */}
        <div className="flex-1 bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">{entityLabel}</h3>
              <p className="text-[10px] text-slate-500">
                {viewBy === 'class'
                  ? `${selectedClassroom!.academicYear ?? ''} · ${selectedClassroom!.roomNumber ?? ''}`
                  : `Teacher timetable · ${selectedTeacher!.subject ?? ''}`}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-slate-500">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Scheduled
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-200" />
                Empty
              </span>
            </div>
          </div>

          <div className="overflow-x-auto p-4">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead className="border-b border-slate-200 text-[10px] font-semibold uppercase text-slate-400 sticky top-0 bg-white z-10">
                <tr>
                  <th className="px-3 py-2.5 w-24 text-left">Period</th>
                  {DAYS.map((d) => (
                    <th key={d.key} className="px-2 py-2.5 text-center">
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {ROWS.map((row) => (
                  <tr key={row.key} className="align-top hover:bg-slate-50/40">
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap bg-[#FAFBFC] border-r border-slate-100">
                      {row.label}
                    </td>
                    {DAYS.map((d) => {
                      const slot = slotMap.get(`${d.key}-${row.value}`);
                      return (
                        <td
                          key={d.key}
                          className="px-2 py-2.5 align-top border-l border-slate-100 min-w-[150px] relative"
                          onDrop={(e) => {
                            if (typeof row.value !== 'number') return;
                            handleDrop(e, d.key, row.value);
                          }}
                          onDragOver={(e) => handleDragOver(e)}
                          onDragLeave={(e) => e.preventDefault()}
                        >
                          {slot ? (
                            <div
                              onClick={() => openSlotInspector(slot)}
                              className="cursor-pointer"
                            >
                              {renderSlotBlock(slot, draggedSlotId === slot.id)}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openSlotInspector(null)}
                              className="w-full h-16 rounded-lg border border-dashed border-slate-200 text-slate-400 hover:text-[#4F5DF5] hover:border-[#4F5DF5]/50 hover:bg-[#EEF1FF]/30 transition-colors flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Slot Inspector Drawer */}
      <Modal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={drawerSlot ? `Edit Slot — ${drawerSlot.subjectName}` : 'Add Slot'}
        description="Edit class, subject, teacher, and room. Clash warnings appear automatically."
      >
        <form onSubmit={(e) => { e.preventDefault(); saveDrawerSlot(); }} className="space-y-4">
          {conflictError ? (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflictError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Class"
              value={drawerSlot?.classroomId ? String(drawerSlot.classroomId) : selectedId || ''}
              onChange={(e) => {
                const id = Number(e.target.value);
                setDrawerSlot((prev) => (prev ? {...prev, classroomId: id} : prev));
              }}
              disabled={!!drawerSlot}
            >
              <option value="">Select class</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Grade {c.grade})
                </option>
              ))}
            </Select>
            <Select
              label="Subject"
              value={formSubjectId}
              onChange={(e) => setFormSubjectId(e.target.value)}
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Teacher"
              value={formTeacherId}
              onChange={(e) => setFormTeacherId(e.target.value)}
            >
              <option value="">Select teacher</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} ({t.subject})
                </option>
              ))}
            </Select>
            <Input
              label="Room"
              value={formRoomNumber}
              onChange={(e) => setFormRoomNumber(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Day"
              value={formDay}
              onChange={(e) => setFormDay(e.target.value as DayOfWeek)}
            >
              {DAYS.map((d) => (
                <option key={d.key} value={String(d.key)}>
                  {d.label}
                </option>
              ))}
            </Select>
            <Select
              label="Period"
              value={String(formPeriod)}
              onChange={(e) => setFormPeriod(Number(e.target.value))}
            >
              {PERIODS.map((p) => (
                <option key={p} value={String(p)}>
                  Period {p}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Time"
              type="time"
              value={formStartTime}
              onChange={(e) => setFormStartTime(e.target.value)}
            />
            <Input
              label="End Time"
              type="time"
              value={formEndTime}
              onChange={(e) => setFormEndTime(e.target.value)}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending || updateMutation.isPending}>
              {drawerSlot ? 'Save Slot' : 'Add Slot'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function cn(...classes: (string | undefined | null | boolean)[]): string {
  return classes.filter(Boolean).join(' ');
}
