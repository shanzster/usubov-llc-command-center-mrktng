export const DAY_MS = 86400000;

export function toDateKey(d) {
  const x = new Date(d);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey() {
  return toDateKey(new Date());
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfWeek(d) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function startOfMonth(d) {
  const x = new Date(d);
  x.setDate(1);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function sameDay(a, b) {
  return toDateKey(a) === toDateKey(b);
}

export function isPast(iso) {
  return new Date(iso).getTime() < Date.now();
}

export function hoursAgo(iso) {
  return (Date.now() - new Date(iso).getTime()) / 3600000;
}

export function combineDateTime(dateKey, time) {
  const [h, m] = (time || '09:00').split(':').map(Number);
  const d = fromDateKey(dateKey);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function timeOf(iso) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fmtDate(iso, opts = {}) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...opts });
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${timeOf(iso)}`;
}

export function relTime(iso) {
  if (!iso) return 'never';
  const h = hoursAgo(iso);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 48) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function daysInRange(start, count) {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

export function monthGrid(d) {
  const first = startOfMonth(d);
  const gridStart = startOfWeek(first);
  return daysInRange(gridStart, 42);
}

export function weekLabel(d) {
  const s = startOfWeek(d);
  const e = addDays(s, 6);
  return `${fmtDate(s)} – ${fmtDate(e)}`;
}
