import {useEffect, useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {AlertTriangle, CalendarClock, Plus, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {subjectsApi} from '@/src/api/subjects';
import {teachersApi} from '@/src/api/teachers';
import {timetableApi} from '@/src/api/timetable';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {parseApiError} from '@/src/lib/errorParser';
import type {DayOfWeek} from '@/src/types';

const DAYS: Array<{key: DayOfWeek; label: string}> = [
  {key: 'MON', label: 'Monday'},
  {key: 'TUE', label: 'Tuesday'},
  {key: 'WED', label: 'Wednesday'},
  {key: 'THU', label: 'Thursday'},
  {key: 'FRI', label: 'Friday'},
  {key: 'SAT', label: 'Saturday'},
];

const PERIODS = [1, 2, 3, 4, 5, 6];

export function TimetablePage() {
  const queryClient = useQueryClient();
  const [classroomId, setClassroomId] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);

  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('MON');
  const [periodNumber, setPeriodNumber] = useState<number>(1);
  const [subjectId, setSubjectId] = useState<string>('');
  const [teacherId, setTeacherId] = useState<string>('');
  const [roomNumber, setRoomNumber] = useState<string>('Room 101');
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('08:50');

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'timetable-filter'],
    queryFn: () => classroomsApi.list({size: 100, sort: 'name,asc'}),
  });
  const classrooms = classroomsPage?.content || [];

  useEffect(() => {
    if (!classroomId && classrooms.length > 0) {
      setClassroomId(String(classrooms[0].id));
      setRoomNumber(classrooms[0].roomNumber);
    }
  }, [classrooms, classroomId]);

  const {data: subjectsPage} = useQuery({
    queryKey: ['subjects', 'timetable-dropdown'],
    queryFn: () => subjectsApi.list({size: 100, sort: 'name,asc'}),
  });
  const subjects = subjectsPage?.content || [];

  const {data: teachersPage} = useQuery({
    queryKey: ['teachers', 'timetable-dropdown'],
    queryFn: () => teachersApi.list({size: 100, sort: 'fullName,asc'}),
  });
  const teachers = teachersPage?.content || [];

  useEffect(() => {
    if (!subjectId && subjects.length > 0) setSubjectId(String(subjects[0].id));
  }, [subjects, subjectId]);

  useEffect(() => {
    if (!teacherId && teachers.length > 0) setTeacherId(String(teachers[0].id));
  }, [teachers, teacherId]);

  const selectedClassroom = classrooms.find((c) => String(c.id) === classroomId);

  const {data: slots = [], isLoading} = useQuery({
    queryKey: ['timetable', 'admin', classroomId],
    queryFn: () =>
      timetableApi.list({
        classroomId: classroomId ? Number(classroomId) : undefined,
      }),
    enabled: Boolean(classroomId),
  });

  const slotMap = useMemo(() => {
    const map = new Map<string, (typeof slots)[number]>();
    for (const s of slots) {
      map.set(`${s.dayOfWeek}-${s.periodNumber}`, s);
    }
    return map;
  }, [slots]);

  const createMutation = useMutation({
    mutationFn: () =>
      timetableApi.create({
        academicYear: selectedClassroom?.academicYear,
        classroomId: Number(classroomId),
        dayOfWeek,
        periodNumber,
        startTime,
        endTime,
        subjectId: Number(subjectId),
        teacherId: Number(teacherId),
        roomNumber,
      }),
    onSuccess: () => {
      toast.success('Timetable slot scheduled');
      setConflictError(null);
      queryClient.invalidateQueries({queryKey: ['timetable']});
      setModalOpen(false);
    },
    onError: (err) => {
      const msg = parseApiError(err, 'Failed to schedule slot').message;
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

  const openScheduleModal = (day: DayOfWeek = 'MON', period = 1) => {
    setConflictError(null);
    setDayOfWeek(day);
    setPeriodNumber(period);
    setStartTime(`${String(7 + period).padStart(2, '0')}:00`);
    setEndTime(`${String(7 + period).padStart(2, '0')}:50`);
    setRoomNumber(selectedClassroom?.roomNumber || 'Room 101');
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Master Class Timetable &amp; Conflict Prevention
              </h2>
              <p className="text-xs text-slate-500">
                Prevents double-booking teachers, physical rooms, or classrooms across periods.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select classroom"
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.academicYear})
                </option>
              ))}
            </select>

            <Button onClick={() => openScheduleModal()} disabled={!classroomId}>
              <Plus className="w-3.5 h-3.5" />
              Schedule Period
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading timetable grid...</div>
        ) : !classroomId ? (
          <EmptyState
            icon={CalendarClock}
            title="Select a classroom"
            description="Choose a classroom to inspect or build its weekly schedule."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3 w-24">Period</th>
                  {DAYS.map((d) => (
                    <th key={d.key} className="px-3 py-3">
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {PERIODS.map((pNum) => (
                  <tr key={pNum} className="hover:bg-slate-50/40">
                    <td className="px-4 py-3 font-mono font-medium text-slate-600 tabular-nums align-top">
                      <div>P{pNum}</div>
                      <div className="text-[11px] text-slate-400">
                        {String(7 + pNum).padStart(2, '0')}:00
                      </div>
                    </td>
                    {DAYS.map((d) => {
                      const slot = slotMap.get(`${d.key}-${pNum}`);
                      return (
                        <td key={d.key} className="px-2.5 py-2.5 align-top border-l border-slate-100">
                          {slot ? (
                            <div className="p-2 rounded-lg bg-[#F8F9FB] border border-slate-200/80 space-y-1">
                              <div className="flex items-start justify-between gap-1.5">
                                <span className="font-semibold text-slate-900 leading-tight">
                                  {slot.subjectName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => deleteMutation.mutate(slot.id)}
                                  aria-label={`Delete ${slot.subjectName} slot`}
                                  className="text-slate-400 hover:text-red-600 shrink-0"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {slot.teacherName}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                                {slot.roomNumber} · {slot.startTime}–{slot.endTime}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openScheduleModal(d.key, pNum)}
                              className="w-full h-14 rounded-lg border border-dashed border-slate-200 text-slate-400 hover:text-[#4F5DF5] hover:border-[#4F5DF5]/50 hover:bg-[#EEF1FF]/30 transition-colors flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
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
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Schedule Period — ${selectedClassroom?.name ?? ''}`}
        description="System checks teacher, classroom, and room availability automatically."
      >
        <div className="space-y-4">
          {conflictError ? (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflictError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Day of Week"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
            >
              {DAYS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </Select>
            <Select
              label="Period"
              value={String(periodNumber)}
              onChange={(e) => {
                const p = Number(e.target.value);
                setPeriodNumber(p);
                setStartTime(`${String(7 + p).padStart(2, '0')}:00`);
                setEndTime(`${String(7 + p).padStart(2, '0')}:50`);
              }}
            >
              {PERIODS.map((p) => (
                <option key={p} value={p}>
                  Period {p}
                </option>
              ))}
            </Select>
          </div>

          <Select label="Subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </Select>

          <Select label="Teacher" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} ({t.subject})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Physical Room"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
            />
            <Input
              label="Start Time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              label="End Time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => createMutation.mutate()} isLoading={createMutation.isPending}>
              Schedule Slot
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
