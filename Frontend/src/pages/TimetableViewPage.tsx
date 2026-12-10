import {useMemo} from 'react';
import {useQuery} from '@tanstack/react-query';
import {CalendarClock} from 'lucide-react';
import {timetableApi} from '@/src/api/timetable';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {useAuth} from '@/src/hooks/useAuth';
import type {DayOfWeek, TimetableSlot} from '@/src/types';

const DAYS: Array<{key: DayOfWeek; label: string}> = [
  {key: 'MON', label: 'Monday'},
  {key: 'TUE', label: 'Tuesday'},
  {key: 'WED', label: 'Wednesday'},
  {key: 'THU', label: 'Thursday'},
  {key: 'FRI', label: 'Friday'},
  {key: 'SAT', label: 'Saturday'},
];

export function TimetableViewPage() {
  const {user} = useAuth();
  const isTeacher = user?.role === 'TEACHER';

  const {
    data: slots = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['timetable', isTeacher ? 'teacher' : 'student'],
    queryFn: () =>
      isTeacher ? timetableApi.getTeacherTimetable() : timetableApi.getStudentTimetable(),
  });

  const periods = useMemo(() => {
    const maxP = slots.reduce((max, s) => Math.max(max, s.periodNumber), 6);
    return Array.from({length: Math.max(6, maxP)}, (_, i) => i + 1);
  }, [slots]);

  const slotMap = useMemo(() => {
    const map = new Map<string, TimetableSlot[]>();
    for (const s of slots) {
      const key = `${s.dayOfWeek}:${s.periodNumber}`;
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [slots]);

  return (
    <div className="space-y-6">
      {isError ? (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
          Unable to load your weekly timetable right now.
        </div>
      ) : null}

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                {isTeacher ? 'My Teaching Schedule' : 'My Class Timetable'}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {slots.length} scheduled {slots.length === 1 ? 'session' : 'sessions'} across Monday–Saturday
              </p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : slots.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No timetable slots published"
            description={
              isTeacher
                ? 'Periods scheduled for your teaching assignments will appear in this weekly grid.'
                : 'Your classroom weekly timetable will appear here once published by administration.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 w-28">Period</th>
                  {DAYS.map((d) => (
                    <th key={d.key} className="py-3 px-3">
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {periods.map((periodNum) => (
                  <tr key={periodNum} className="align-top">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap bg-[#FAFBFC]">
                      Period {periodNum}
                    </td>
                    {DAYS.map((d) => {
                      const entries = slotMap.get(`${d.key}:${periodNum}`) || [];
                      return (
                        <td key={d.key} className="py-3 px-3 border-l border-slate-100 min-w-[130px]">
                          {entries.length === 0 ? (
                            <span className="text-slate-300">-</span>
                          ) : (
                            <div className="space-y-2">
                              {entries.map((slot) => (
                                <div key={slot.id} className="space-y-0.5">
                                  <div className="font-medium text-slate-900">
                                    {slot.subjectName}
                                  </div>
                                  <div className="text-[11px] text-[#4F5DF5] font-medium">
                                    {isTeacher ? slot.classroomName : slot.teacherName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                    {slot.startTime}–{slot.endTime} · {slot.roomNumber}
                                  </div>
                                </div>
                              ))}
                            </div>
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
    </div>
  );
}
