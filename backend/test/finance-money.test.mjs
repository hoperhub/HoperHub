import assert from 'node:assert/strict';
import test from 'node:test';
import { balanceState, decimalMinor, minor, money, positive } from '../dist/finance-money.js';

test('Decimal strings round-trip exactly without floating-point arithmetic', () => {
  assert.equal(money(minor('0.10', 'USD') + minor('0.20', 'USD'), 'USD'), '0.30');
  assert.equal(money(minor('9999999999999999.99', 'USD'), 'USD'), '9999999999999999.99');
  assert.equal(money(decimalMinor('1200000.00'), 'VND'), '1200000');
  assert.equal(money(-minor('1.25', 'USD'), 'USD'), '-1.25');
  for (const value of ['1e3', '1,000', '0', '-1', '0.001', '10000000000000000']) {
    assert.throws(() => positive(value, 'USD'));
  }
  assert.throws(() => minor('1.00', 'VND'));
});

test('Balance status is calculated from confirmed allocations and local due date', () => {
  const now = '2026-12-03';
  assert.equal(balanceState(100n, 0n, now, now), 'UNPAID');
  assert.equal(balanceState(100n, 25n, now, now), 'PARTIALLY_PAID');
  assert.equal(balanceState(100n, 25n, '2026-12-02', now), 'OVERDUE');
  assert.equal(balanceState(100n, 100n, '2026-12-02', now), 'PAID');
  assert.equal(balanceState(0n, 0n, now, now), 'PAID');
});
