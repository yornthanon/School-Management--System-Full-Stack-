import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarDaysForMonth,
  computeOverallAverageAcrossSubjects,
  computeSubjectAverages,
  currentMonthIso,
  filterStudentGrades,
  matchesExamTypeFilter,
  summarizeStudentAttendance,
} from './studentUtils';
import type {Grade} from '@/src/types';

const sampleGrades: Grade[] = [
  {
    id: 1,
    studentId: 1,
    classroomId: 1,
    subjectId: 1,
    subjectName: 'Mathematics',
    subjectCode: 'MATH-301',
    term: 'Fall 2026',
    assessmentName: 'Midterm Exam',
    score: 90,
    maxScore: 100,
    letterGrade: 'A',
    remarks: '',
    gradedDate: '2026-11-12',
  },
  {
    id: 2,
    studentId: 1,
    classroomId: 1,
    subjectId: 1,
    subjectName: 'Mathematics',
    subjectCode: 'MATH-301',
    term: 'Fall 2026',
    assessmentName: 'Monthly Quiz',
    score: 80,
    maxScore: 100,
    letterGrade: 'B+',
    remarks: '',
    gradedDate: '2026-11-05',
  },
  {
    id: 3,
    studentId: 1,
    classroomId: 1,
    subjectId: 4,
    subjectName: 'Computer Science',
    subjectCode: 'CS-201',
    term: 'Fall 2026',
    assessmentName: 'Final',
    score: 95,
    maxScore: 100,
    letterGrade: 'A+',
    remarks: '',
    gradedDate: '2026-11-20',
  },
];

test('currentMonthIso formats year and two-digit month', () => {
  assert.equal(currentMonthIso(new Date('2026-11-15T12:00:00Z')), '2026-11');
  assert.equal(currentMonthIso(new Date('2026-03-05T12:00:00Z')), '2026-03');
});

test('summarizeStudentAttendance counts statuses and calculates attendance rate', () => {
  const empty = summarizeStudentAttendance([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.attendanceRate, 0);

  const summary = summarizeStudentAttendance([
    {status: 'PRESENT'},
    {status: 'PRESENT'},
    {status: 'LATE'},
    {status: 'ABSENT'},
  ]);
  assert.equal(summary.total, 4);
  assert.equal(summary.present, 2);
  assert.equal(summary.late, 1);
  assert.equal(summary.absent, 1);
  assert.equal(summary.attended, 3);
  assert.equal(summary.attendanceRate, 75);
});

test('computeSubjectAverages and computeOverallAverageAcrossSubjects average per subject cleanly', () => {
  const subjectMap = computeSubjectAverages(sampleGrades);
  assert.equal(subjectMap.get(1)?.average, 85);
  assert.equal(subjectMap.get(1)?.count, 2);
  assert.equal(subjectMap.get(4)?.average, 95);

  const overall = computeOverallAverageAcrossSubjects(sampleGrades);
  assert.equal(overall.subjectCount, 2);
  assert.equal(overall.assessmentCount, 3);
  assert.equal(overall.overallAverage, 90);
});

test('matchesExamTypeFilter and filterStudentGrades filter by subject and exam category', () => {
  assert.equal(matchesExamTypeFilter('Midterm Exam', 'Midterm'), true);
  assert.equal(matchesExamTypeFilter('Monthly Quiz', 'Monthly'), true);
  assert.equal(matchesExamTypeFilter('Final', 'Final'), true);
  assert.equal(matchesExamTypeFilter('Algorithms Lab 2', 'Midterm'), false);

  const mathMidterm = filterStudentGrades(sampleGrades, {subjectId: 1, examType: 'Midterm'});
  assert.equal(mathMidterm.length, 1);
  assert.equal(mathMidterm[0].id, 1);

  const allCs = filterStudentGrades(sampleGrades, {subjectId: 4});
  assert.equal(allCs.length, 1);
  assert.equal(allCs[0].subjectName, 'Computer Science');
});

test('buildCalendarDaysForMonth produces valid days for 2026-11', () => {
  const cells = buildCalendarDaysForMonth('2026-11');
  const monthDays = cells.filter((c) => c.inMonth);
  assert.equal(monthDays.length, 30);
  assert.equal(monthDays[0].date, '2026-11-01');
  assert.equal(monthDays[29].date, '2026-11-30');
});
