import assert from 'node:assert/strict';
import { test } from 'node:test';
import { momentAt, STEPS_PER_DAY, STEPS_PER_YEAR } from './clock.ts';

test('un día son 144 pasos y un año, 24 días', () => {
  assert.equal(STEPS_PER_DAY, 144);
  assert.equal(STEPS_PER_YEAR, 24 * 144);
});

test('convierte pasos en fecha y hora', () => {
  assert.deepEqual(momentAt(0), { year: 1, day: 1, hour: 0, minute: 0 });
  assert.deepEqual(momentAt(87), { year: 1, day: 1, hour: 14, minute: 30 });
  assert.deepEqual(momentAt(STEPS_PER_YEAR - 1), { year: 1, day: 24, hour: 23, minute: 50 });
  assert.deepEqual(momentAt(STEPS_PER_YEAR), { year: 2, day: 1, hour: 0, minute: 0 });
});
