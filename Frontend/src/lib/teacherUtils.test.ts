import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStudentAverage,
  computeLetterFromPercent,
  groupAttendanceHistoryByDate,
  summarizeRollCall,
  validateGradeScore,
} from './teacherUtils';
import type {Attendance} from '@/src/types';

test('validateGradeScore enforces 0 to 100 inclusive bounds', () => {
  assert.deepEqual(validateGradeScore('0'), {valid: true, value: 0});
  assert.deepEqual(validateGradeScore('100'), {valid: true, value: 100});
  assert.deepEqual(validateGradeScore('87.55'), {valid: true, value: 87.6});
  assert.equal(validateGradeScore('-1').valid, false);
  assert.equal(validateGradeScore('100.5').valid, false);
  assert.equal(validateGradeScore('').valid, false);
  assert.equal(validateGradeScore('abc').valid, false);
});

test('calculateStudentAverage computes rounded averages and handles empty input', () => {
  assert.equal(calculateStudentAverage([]), null);
  assert.equal(calculateStudentAverage([80, 90]), 85);
  assert.equal(calculateStudentAverage([85, 92, 78]), 85);
  assert.equal(calculateStudentAverage([81, 82]), 81.5);
});

test('computeLetterFromPercent maps scores to letter grades accurately', () => {
  assert.equal(computeLetterFromPercent(96), 'A');
  assert.equal(computeLetterFromPercent(90), 'A');
  assert.equal(computeLetterFromPercent(82), 'B');
  assert.equal(computeLetterFromPercent(76), 'C');
  assert.equal(computeLetterFromPercent(65), 'D');
  assert.equal(computeLetterFromPercent(55), 'E');
  assert.equal(computeLetterFromPercent(49), 'F');
  assert.equal(computeLetterFromPercent(45, 50), 'A');
});

test('summarizeRollCall tallies attendance statuses across student ids', () => {
  const counts = summarizeRollCall(
    {1: 'PRESENT', 2: 'LATE', 3: 'ABSENT'},
    [1, 2, 3, 4],
  );
  assert.deepEqual(counts, {
    present: 1,
    late: 1,
    absent: 1,
    excused: 0,
    unmarked: 1,
    total: 4,
  });
});

test('groupAttendanceHistoryByDate groups records by date and sorts newest first', () => {
  const sample: Attendance[] = [
    {
      id: 1,
      studentId: 1,
      classroomId: 1,
      classroomName: 'Grade 10-A',
      date: '2026-11-28',
      checkInTime: '08:15 AM',
      checkOutTime: '03:15 PM',
      status: 'PRESENT',
      notes: '',
    },
    {
      id: 2,
      studentId: 2,
      classroomId: 1,
      classroomName: 'Grade 10-A',
      date: '2026-11-29',
      checkInTime: '08:40 AM',
      checkOutTime: '03:15 PM',
      status: 'LATE',
      notes: '',
    },
    {
      id: 3,
      studentId: 3,
      classroomId: 1,
      classroomName: 'Grade 10-A',
      date: '2026-11-29',
      checkInTime: '-',
      checkOutTime: '-',
      status: 'ABSENT',
      notes: '',
    },
  ];

  const grouped = groupAttendanceHistoryByDate(sample);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].date, '2026-11-29');
  assert.equal(grouped[0].late, 1);
  assert.equal(grouped[0].absent, 1);
  assert.equal(grouped[1].date, '2026-11-28');
  assert.equal(grouped[1].present, 1);
});
