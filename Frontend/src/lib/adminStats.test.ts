import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateTotalCapacity,
  availableSeats,
  buildWeeklyAttendanceSeries,
  calculateOccupancyRate,
  hasAvailableSeats,
  summarizeAttendanceRate,
} from './adminStats';

test('calculateOccupancyRate computes rounded percentages and clamps edges', () => {
  assert.equal(calculateOccupancyRate(15, 30), 50);
  assert.equal(calculateOccupancyRate(22, 30), 73.3);
  assert.equal(calculateOccupancyRate(0, 30), 0);
  assert.equal(calculateOccupancyRate(10, 0), 0);
  assert.equal(calculateOccupancyRate(35, 30), 100);
});

test('availableSeats and hasAvailableSeats enforce classroom capacity boundaries', () => {
  assert.equal(availableSeats(18, 25), 7);
  assert.equal(availableSeats(25, 25), 0);
  assert.equal(availableSeats(28, 25), 0);
  assert.equal(hasAvailableSeats(24, 25), true);
  assert.equal(hasAvailableSeats(25, 25), false);
});

test('summarizeAttendanceRate treats present and late as attended', () => {
  assert.equal(summarizeAttendanceRate(0, 0, 0), 100);
  assert.equal(summarizeAttendanceRate(8, 1, 10), 90);
  assert.equal(summarizeAttendanceRate(7, 1, 12), 66.7);
});

test('aggregateTotalCapacity sums classroom totals accurately', () => {
  const result = aggregateTotalCapacity([
    {enrolled: 24, capacity: 30},
    {enrolled: 18, capacity: 30},
  ]);
  assert.deepEqual(result, {
    totalEnrolled: 42,
    totalCapacity: 60,
    occupancyRate: 70,
  });
});

test('buildWeeklyAttendanceSeries groups by ISO date in ascending order', () => {
  const series = buildWeeklyAttendanceSeries([
    {date: '2026-10-12', status: 'PRESENT'},
    {date: '2026-10-10', status: 'ABSENT'},
    {date: '2026-10-12', status: 'LATE'},
    {date: '2026-10-11', status: 'PRESENT'},
  ]);
  assert.equal(series.length, 3);
  assert.equal(series[0].rawDate, '2026-10-10');
  assert.equal(series[0].Absent, 1);
  assert.equal(series[2].rawDate, '2026-10-12');
  assert.equal(series[2].Present, 1);
  assert.equal(series[2].Late, 1);
});
