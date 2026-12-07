import test from 'node:test';
import assert from 'node:assert/strict';
import { ratio, reportRange, sectionAccess } from '../dist/reporting-rules.js';

test('Vietnam day boundaries use an exclusive UTC end and clamp future cutoffs to now', () => {
  const now = new Date('2026-12-03T17:00:00Z');
  const past = reportRange('2026-12-03', '2026-12-03', now);
  assert.equal(past.start.toISOString(), '2026-12-02T17:00:00.000Z');
  assert.equal(past.end.toISOString(), now.toISOString());
  assert.equal(past.asOfEnd.toISOString(), now.toISOString());
  assert.equal(reportRange(undefined, undefined, now).asOfEnd.toISOString(), '2026-12-03T17:00:00.001Z');
  assert.equal(reportRange('2026-12-04', '2026-12-05', now).cutoff.toISOString(), now.toISOString());
  assert.equal(reportRange(undefined, undefined, now).to, '2026-12-04');
  assert.throws(() => reportRange('2026-01-02'));
  assert.throws(() => reportRange('2025-01-01', '2026-02-01'));
  assert.throws(() => reportRange('2026-01-02', '2026-01-01'));
});

test('rates handle an empty denominator and finance reports are available to Admin, Finance and Manager', () => {
  assert.equal(ratio(0, 0), null);
  assert.equal(ratio(2, 3), 66.7);
  assert.deepEqual(Object.keys(sectionAccess).filter(role => sectionAccess[role].includes('finance')), ['ceo', 'finance', 'admin']);
});
