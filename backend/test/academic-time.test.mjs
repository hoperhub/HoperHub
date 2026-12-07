import assert from 'node:assert/strict';
import test from 'node:test';
import { expandWeekly, localDay, localTime, shiftDay, utc } from '../dist/academic-time.js';

test('Vietnam business dates and UTC round trip across midnight', () => {
  const midnight = utc('2026-12-04T00:00');
  assert.equal(midnight.toISOString(), '2026-12-03T17:00:00.000Z');
  assert.equal(localTime(midnight), '2026-12-04T00:00');
  assert.equal(localDay(midnight), '2026-12-04');
  assert.throws(() => utc('2026-02-30T09:00'));
  assert.throws(() => utc('2026-12-04T24:00'));
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
});

test('weekly defaults produce three hour-long slots per week and custom rules stay ordered', () => {
  const defaults = expandWeekly('2026-12-03', 2);
  assert.equal(defaults.length, 6);
  assert.equal(localTime(defaults[0].start), '2026-12-04T18:00');
  assert.ok(defaults.every(slot => +slot.end - +slot.start === 3600000));
  const custom = expandWeekly('2026-12-03', 1, [
    { weekday: 4, time: '20:00', duration_minutes: 30 }, { weekday: 4, time: '10:00' },
  ]);
  assert.deepEqual(custom.map(slot => localTime(slot.start)), ['2026-12-03T10:00', '2026-12-03T20:00']);
});
