import type {Attendance, Grade} from '@/src/types';

export const STUDENT_EXAM_TYPE_FILTERS = ['Monthly', 'Midterm', 'Final'] as const;

export function currentMonthIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export interface StudentAttendanceStats {
  total: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  attended: number;
  attendanceRate: number;
}

export function summarizeStudentAttendance(
  records: Pick<Attendance, 'status'>[],
): StudentAttendanceStats {
  let present = 0;
  let late = 0;
  let absent = 0;
  let excused = 0;

  for (const r of records) {
    if (r.status === 'PRESENT') present += 1;
    else if (r.status === 'LATE') late += 1;
    else if (r.status === 'ABSENT') absent += 1;
    else if (r.status === 'EXCUSED') excused += 1;
  }

  const total = records.length;
  const attended = present + late;
  const attendanceRate = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

  return {total, present, late, absent, excused, attended, attendanceRate};
}

export function matchesExamTypeFilter(assessmentName: string, filter: string): boolean {
  const cleanFilter = filter.trim().toLowerCase();
  if (!cleanFilter) return true;
  const cleanName = assessmentName.trim().toLowerCase();
  if (cleanName === cleanFilter) return true;
  if (cleanFilter === 'monthly' || cleanFilter === 'midterm' || cleanFilter === 'final') {
    return cleanName.includes(cleanFilter);
  }
  return false;
}

export interface SubjectAverageInfo {
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  average: number;
  count: number;
}

export function computeSubjectAverages(grades: Grade[]): Map<number, SubjectAverageInfo> {
  const grouped = new Map<
    number,
    {subjectId: number; subjectCode: string; subjectName: string; percents: number[]}
  >();

  for (const g of grades) {
    const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : g.score;
    if (!Number.isFinite(pct)) continue;
    if (!grouped.has(g.subjectId)) {
      grouped.set(g.subjectId, {
        subjectId: g.subjectId,
        subjectCode: g.subjectCode || '',
        subjectName: g.subjectName || `Subject #${g.subjectId}`,
        percents: [],
      });
    }
    grouped.get(g.subjectId)!.percents.push(pct);
  }

  const result = new Map<number, SubjectAverageInfo>();
  for (const [subjectId, info] of grouped.entries()) {
    const avg =
      info.percents.length > 0
        ? Math.round((info.percents.reduce((sum, v) => sum + v, 0) / info.percents.length) * 10) /
          10
        : 0;
    result.set(subjectId, {
      subjectId,
      subjectCode: info.subjectCode,
      subjectName: info.subjectName,
      average: avg,
      count: info.percents.length,
    });
  }

  return result;
}

export function computeOverallAverageAcrossSubjects(grades: Grade[]): {
  overallAverage: number | null;
  subjectCount: number;
  assessmentCount: number;
} {
  const subjectMap = computeSubjectAverages(grades);
  const subjects = Array.from(subjectMap.values());
  if (subjects.length === 0) {
    return {overallAverage: null, subjectCount: 0, assessmentCount: 0};
  }
  const sum = subjects.reduce((acc, s) => acc + s.average, 0);
  return {
    overallAverage: Math.round((sum / subjects.length) * 10) / 10,
    subjectCount: subjects.length,
    assessmentCount: grades.length,
  };
}

export function filterStudentGrades(
  grades: Grade[],
  filters: {subjectId?: string | number; examType?: string},
): Grade[] {
  const targetSubject =
    filters.subjectId !== undefined && filters.subjectId !== ''
      ? Number(filters.subjectId)
      : null;
  const targetExam = filters.examType?.trim() || '';

  return grades.filter((g) => {
    if (targetSubject !== null && Number.isFinite(targetSubject) && g.subjectId !== targetSubject) {
      return false;
    }
    if (targetExam && !matchesExamTypeFilter(g.assessmentName || '', targetExam)) {
      return false;
    }
    return true;
  });
}

export function buildCalendarDaysForMonth(monthIso: string): Array<{
  date: string;
  dayNumber: number;
  inMonth: boolean;
}> {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso.trim());
  if (!match) return [];
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return [];

  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: Array<{date: string; dayNumber: number; inMonth: boolean}> = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push({date: `pad-start-${i}`, dayNumber: 0, inMonth: false});
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dd = String(day).padStart(2, '0');
    cells.push({
      date: `${match[1]}-${match[2]}-${dd}`,
      dayNumber: day,
      inMonth: true,
    });
  }
  return cells;
}
