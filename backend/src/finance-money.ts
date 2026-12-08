import { BadRequestException } from '@nestjs/common';

export const moneyPattern = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/;

export function minor(value: string, currency: string) {
  if (!moneyPattern.test(value) || (currency === 'VND' && value.includes('.'))) {
    throw new BadRequestException({ code: 'INVALID_MONEY' });
  }
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function positive(value: string, currency: string) {
  const amount = minor(value, currency);
  if (amount <= 0n) throw new BadRequestException({ code: 'INVALID_MONEY' });
  return amount;
}

// MySQL returns DECIMAL as a string, including trailing zeros for VND.
export const decimalMinor = (value: string) => minor(value, 'USD');

export function money(amount: bigint, currency: string) {
  const sign = amount < 0n ? '-' : '';
  const magnitude = amount < 0n ? -amount : amount;
  return sign + (magnitude / 100n) +
    (currency === 'VND' ? '' : '.' + (magnitude % 100n).toString().padStart(2, '0'));
}

export function balanceState(total: bigint, allocated: bigint, due: string, today: string) {
  if (allocated === total) return 'PAID';
  if (due < today) return 'OVERDUE';
  return allocated > 0n ? 'PARTIALLY_PAID' : 'UNPAID';
}
