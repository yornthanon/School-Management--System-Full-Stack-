export interface OccupancyItem {
  enrolled: number;
  capacity: number;
}

export interface AttendanceLogInput {
  date: string;
  status: string;
}

export interface WeeklyAttendancePoint {
  rawDate: string;
  date: string;
  Present: number;
  Late: number;
  Absent: number;
}

export function calculateOccupancyRate(enrolled: number, capacity: number): number {
  if (!Number.isFinite(capacity) || capacity <= 0) return 0;
  if (!Number.isFinite(enrolled) || enrolled <= 0) return 0;
  return Math.min(100, Math.round((enrolled / capacity) * 1000) / 10);
}

export function availableSeats(enrolled: number, capacity: number): number {
  if (!Number.isFinite(capacity) || capacity <= 0) return 0;
  const safeEnrolled = Number.isFinite(enrolled) && enrolled > 0 ? enrolled : 0;
  return Math.max(0, capacity - safeEnrolled);
}

export function hasAvailableSeats(enrolled: number, capacity: number): boolean {
  return availableSeats(enrolled, capacity) > 0;
}

export function summarizeAttendanceRate(present: number, late: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 100;
  const attended = Math.max(0, present) + Math.max(0, late);
  return Math.min(100, Math.round((attended / total) * 1000) / 10);
}

export function aggregateTotalCapacity(items: OccupancyItem[]): {
  totalEnrolled: number;
  totalCapacity: number;
  occupancyRate: number;
} {
  let totalEnrolled = 0;
  let totalCapacity = 0;
  for (const item of items) {
    totalEnrolled += Math.max(0, item.enrolled || 0);
    totalCapacity += Math.max(0, item.capacity || 0);
  }
  return {
    totalEnrolled,
    totalCapacity,
    occupancyRate: calculateOccupancyRate(totalEnrolled, totalCapacity),
  };
}

function shortDateLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
}

export function buildWeeklyAttendanceSeries(
  records: AttendanceLogInput[],
  maxDays = 7,
): WeeklyAttendancePoint[] {
  const byDate = new Map<string, WeeklyAttendancePoint>();
  for (const rec of records) {
    if (!rec.date) continue;
    if (!byDate.has(rec.date)) {
      byDate.set(rec.date, {
        rawDate: rec.date,
        date: shortDateLabel(rec.date),
        Present: 0,
        Late: 0,
        Absent: 0,
      });
    }
    const bucket = byDate.get(rec.date)!;
    if (rec.status === 'PRESENT') bucket.Present += 1;
    else if (rec.status === 'LATE') bucket.Late += 1;
    else if (rec.status === 'ABSENT') bucket.Absent += 1;
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.rawDate.localeCompare(b.rawDate))
    .slice(-maxDays);
}
