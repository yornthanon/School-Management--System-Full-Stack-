import assert from 'node:assert/strict';
import test from 'node:test';
import {formatIsoDate} from './utils';

test('formatIsoDate formats YYYY-MM-DD as DD/MM/YYYY without timezone drift', () => {
  assert.equal(formatIsoDate('2026-11-28'), '28/11/2026');
  assert.equal(formatIsoDate('2026-01-05'), '05/01/2026');
});

test('formatIsoDate formats ISO datetime timestamps as DD/MM/YYYY', () => {
  assert.equal(formatIsoDate('2026-03-09T14:30:00Z'), '09/03/2026');
});

test('formatIsoDate returns fallback dash when empty or nullish', () => {
  assert.equal(formatIsoDate(undefined), '-');
  assert.equal(formatIsoDate(null), '-');
  assert.equal(formatIsoDate('   '), '-');
});
