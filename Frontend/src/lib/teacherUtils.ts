import type {Attendance, AttendanceStatus, GradingScaleThreshold} from '@/src/types';

export const TEACHER_EXAM_TYPES = ['Monthly', 'Midterm', 'Final'] as const;

export function validateGradeScore(
  raw: string | number,
  maxScore = 100,
): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  if (raw === '' || raw === null || raw === undefined) {
    return {valid: false, value: null, error: 'Score is required'};
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    return {valid: false, value: null, error: 'Enter a valid number'};
  }
  if (num < 0 || num > maxScore) {
    return {valid: false, value: null, error: `Score must be between 0 and ${maxScore}`};
  }
  return {valid: true, value: Math.round(num * 10) / 10};
}

export function computeLetterFromPercent(
  score: number,
  maxScore = 100,
  scale?: GradingScaleThreshold[],
): string {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (scale && scale.length > 0) {
    const sorted = [...scale].sort((a, b) => b.minPercent - a.minPercent);
    for (const band of sorted) {
      if (pct >= band.minPercent) return band.letter;
    }
    return sorted[sorted.length - 1]?.letter ?? 'F';
  }
  if (pct >= 90) return 'A';
  if (pct >= 80) return 'B';
  if (pct >= 70) return 'C';
  if (pct >= 60) return 'D';
  if (pct >= 50) return 'E';
  return 'F';
}

export function calculateStudentAverage(scores: number[]): number | null {
  const valid = scores.filter((s) => Number.isFinite(s));
  if (valid.length === 0) return null;
  const total = valid.reduce((sum, s) => sum + s, 0);
  return Math.round((total / valid.length) * 10) / 10;
}

export function summarizeRollCall(statuses: Record<number, AttendanceStatus>, studentIds: number[]) {
  let present = 0;
  let late = 0;
  let absent = 0;
  let excused = 0;
  let unmarked = 0;

  for (const id of studentIds) {
    const st = statuses[id];
    if (st === 'PRESENT') present += 1;
    else if (st === 'LATE') late += 1;
    else if (st === 'ABSENT') absent += 1;
    else if (st === 'EXCUSED') excused += 1;
    else unmarked += 1;
  }

  return {present, late, absent, excused, unmarked, total: studentIds.length};
}

export interface AttendanceDateSummary {
  date: string;
  classroomId: number;
  classroomName: string;
  total: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
}

export function groupAttendanceHistoryByDate(records: Attendance[]): AttendanceDateSummary[] {
  const map = new Map<string, AttendanceDateSummary>();
  for (const r of records) {
    const key = `${r.date}::${r.classroomId}`;
    if (!map.has(key)) {
      map.set(key, {
        date: r.date,
        classroomId: r.classroomId,
        classroomName: r.classroomName || `Classroom #${r.classroomId}`,
        total: 0,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
      });
    }
    const summary = map.get(key)!;
    summary.total += 1;
    if (r.status === 'PRESENT') summary.present += 1;
    else if (r.status === 'LATE') summary.late += 1;
    else if (r.status === 'ABSENT') summary.absent += 1;
    else if (r.status === 'EXCUSED') summary.excused += 1;
  }

  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
}
