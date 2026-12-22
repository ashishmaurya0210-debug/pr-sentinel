const formatters = new Map<string, Intl.NumberFormat>();

/** Formats an amount in minor units (paise, cents) as a currency string. */
export function formatMoney(cents: number, currency = 'INR', locale = 'en-IN'): string {
  const key = `${locale}|${currency}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
    formatters.set(key, formatter);
  }
  return formatter.format(cents / 100);
}
