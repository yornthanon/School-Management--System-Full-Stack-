import {computeLetterGrade, store} from './store.ts';
import type {AuthenticatedRequest} from './auth.ts';
import type {GradingPeriodRecord, Role} from './types.ts';

export function recordAudit(
  actor: {id: number; fullName: string; role: Role} | undefined,
  action: string,
  entityType: string,
  entityId: string | number,
  details: string,
): void {
  const db = store.getState();
  db.auditLogs.unshift({
    id: store.nextId(),
    timestamp: new Date().toISOString(),
    actorId: actor?.id ?? 0,
    actorName: actor?.fullName ?? 'System',
    actorRole: actor?.role ?? 'ADMIN',
    action,
    entityType,
    entityId: String(entityId),
    details,
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
}

export function findMatchingGradingPeriod(params: {
  date?: string;
  term?: string;
  periodId?: number;
}): GradingPeriodRecord | undefined {
  const db = store.getState();
  if (params.periodId) {
    const exact = db.gradingPeriods.find((p) => p.id === params.periodId);
    if (exact) return exact;
  }
  if (params.date) {
    const monthPrefix = params.date.slice(0, 7);
    const monthly = db.gradingPeriods.find(
      (p) => p.type === 'MONTHLY' && (p.monthPrefix === monthPrefix || (params.date! >= p.startDate && params.date! <= p.endDate)),
    );
    if (monthly) return monthly;
    const termPeriod = db.gradingPeriods.find(
      (p) => p.type !== 'MONTHLY' && params.date! >= p.startDate && params.date! <= p.endDate,
    );
    if (termPeriod) return termPeriod;
  }
  if (params.term) {
    const clean = params.term.trim().toLowerCase();
    const byName = db.gradingPeriods.find((p) => p.name.toLowerCase() === clean);
    if (byName) return byName;
  }
  return undefined;
}

export function checkPeriodLock(
  req: AuthenticatedRequest,
  kind: 'attendance' | 'grades',
  params: {date?: string; term?: string; periodId?: number},
): {locked: boolean; period?: GradingPeriodRecord; message?: string} {
  const period = findMatchingGradingPeriod(params);
  if (!period) return {locked: false};
  const isLocked = kind === 'attendance' ? period.attendanceLocked : period.gradesLocked;
  if (!isLocked) return {locked: false, period};
  // Admin can override locked periods (logged as audit override), Teachers are blocked
  if (req.currentUser?.role === 'ADMIN') {
    return {locked: false, period};
  }
  return {
    locked: true,
    period,
    message: `Grading period "${period.name}" (${period.academicYear}) is locked by Admin for ${kind} edits.`,
  };
}

export function getActiveAcademicYearName(): string {
  const db = store.getState();
  const active = db.academicYears.find((y) => y.active);
  return active?.name || '2026-2027';
}

export function computeWeightedSummary(
  studentGrades: Array<{subjectId: number; score: number; maxScore: number}>,
): {
  totalScore: number;
  weightedAverage: number | null;
  letterGrade: string;
} {
  const db = store.getState();
  if (studentGrades.length === 0) {
    return {totalScore: 0, weightedAverage: null, letterGrade: '-'};
  }

  // Group per subject first
  const bySub = new Map<number, number[]>();
  for (const g of studentGrades) {
    const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : g.score;
    if (!Number.isFinite(pct)) continue;
    const arr = bySub.get(g.subjectId) || [];
    arr.push(pct);
    bySub.set(g.subjectId, arr);
  }

  let weightedSum = 0;
  let totalWeight = 0;
  let rawTotal = 0;

  for (const [subjectId, scores] of bySub.entries()) {
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const subj = db.subjects.find((s) => s.id === subjectId);
    const weight = subj?.weight && subj.weight > 0 ? subj.weight : 1;
    weightedSum += avg * weight;
    totalWeight += weight;
    rawTotal += avg;
  }

  const weightedAverage =
    totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
  const totalScore = Math.round(rawTotal * 10) / 10;
  const letterGrade =
    weightedAverage !== null ? computeLetterGrade(weightedAverage, 100) : '-';

  return {totalScore, weightedAverage, letterGrade};
}
