export const CURRENCY_CODE = 'INR';
export const CURRENCY_SYMBOL = '₹';

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: CURRENCY_CODE,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: CURRENCY_CODE,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats a numeric value in Indian Rupees (INR) using en-IN grouping.
 * Whole amounts omit trailing ".00" (e.g., 170000 -> "₹1,70,000");
 * fractional amounts keep two decimal places (e.g., 49.99 -> "₹49.99").
 */
export const formatCurrency = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return inrWholeFormatter.format(0);
  }
  return Number.isInteger(num)
    ? inrWholeFormatter.format(num)
    : inrDecimalFormatter.format(num);
};
