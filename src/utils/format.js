export function money(n, currency = 'USD') {
  if (n == null || Number.isNaN(n)) return '—';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${Math.round(n)}`;
  }
}

export function compact(n) {
  if (n == null || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function roas(revenue, spend) {
  if (!spend) return null;
  return revenue / spend;
}

export function fmtRoas(v) {
  return v == null ? '—' : `${v.toFixed(2)}x`;
}

export function pct(a, b) {
  if (!b) return 0;
  return Math.round((a / b) * 100);
}

export function titleCase(s) {
  return String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
