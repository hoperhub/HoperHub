const integer = new Intl.NumberFormat('vi-VN');
const decimal = new Intl.NumberFormat('vi-VN').formatToParts(1.1).find(part => part.type === 'decimal')?.value ?? ',';

export function formatMoney(amount: string, currency: string) {
  if (!/^-?\d+(\.\d+)?$/.test(amount)) return amount + ' ' + currency;
  const [whole, fraction] = amount.split('.');
  const grouped = integer.format(BigInt(whole));
  const sign = whole === '-0' ? '−' : '';
  return sign + grouped + (fraction ? decimal + fraction : '') + ' ' + currency;
}
