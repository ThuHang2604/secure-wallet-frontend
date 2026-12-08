const WHOLE_NUMBER_PATTERN = /^[0-9]+$/;

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

/**
 * Formats an integer VND string (e.g. "1500000") as Vietnamese Dong ("1.500.000 ₫")
 * using BigInt so large balances never lose precision through floating-point conversion.
 */
export function formatVndBalance(balance: string): string {
  const normalized = balance.trim();
  if (!WHOLE_NUMBER_PATTERN.test(normalized)) {
    return `${balance} VND`;
  }
  return vndFormatter.format(BigInt(normalized));
}
