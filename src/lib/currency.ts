import Decimal from 'decimal.js';

// Configure Decimal for high-precision financial calculations
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export function toDecimal(value: string | number | Decimal | null | undefined): Decimal {
  if (value === null || value === undefined || value === '') {
    return new Decimal(0);
  }
  try {
    return new Decimal(value);
  } catch {
    return new Decimal(0);
  }
}

export function isValidNonNegativeNumber(value: string | number | null | undefined): boolean {
  if (value === null || value === undefined) return false;
  const trimmed = String(value).trim();
  if (trimmed === '') return false;
  try {
    const d = new Decimal(trimmed);
    return d.isFinite() && d.gte(0);
  } catch {
    return false;
  }
}

/**
 * Formats a numeric value or Decimal in Indian Rupee format, e.g. ₹1,25,450.00
 */
export function formatINR(value: string | number | Decimal | null | undefined): string {
  const d = toDecimal(value);
  const isNegative = d.isNegative();
  const abs = d.abs().toFixed(2);
  const [intPart, decPart] = abs.split('.');

  // Indian numbering system: last 3 digits, then groups of 2
  const lastThree = intPart.slice(-3);
  const otherDigits = intPart.slice(0, -3);
  const formattedInt =
    otherDigits.length > 0
      ? otherDigits.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree
      : lastThree;

  return `${isNegative ? '-' : ''}₹${formattedInt}.${decPart}`;
}

export function formatQuantity(value: string | number | Decimal | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const d = toDecimal(value);
  if (d.isInteger()) {
    return d.toFixed(0);
  }
  return d.toDecimalPlaces(3).toString();
}
