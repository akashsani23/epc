// All dates are stored as ISO strings (YYYY-MM-DD) and handled in UTC so a
// day never shifts with the user's time zone.

const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseISO(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

export function toISO(ms) {
  if (ms == null || Number.isNaN(ms)) return '';
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(iso, days) {
  const ms = parseISO(iso);
  if (ms == null) return '';
  return toISO(ms + days * DAY);
}

/** Whole days from a to b (b - a). */
export function diffDays(a, b) {
  const x = parseISO(a);
  const y = parseISO(b);
  if (x == null || y == null) return null;
  return Math.round((y - x) / DAY);
}

export function todayISO() {
  const n = new Date();
  return toISO(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()));
}

/** 05 Oct 2026 */
export function fmtDate(iso, { year = true } = {}) {
  const ms = parseISO(iso);
  if (ms == null) return '—';
  const d = new Date(ms);
  const s = `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]}`;
  return year ? `${s} ${d.getUTCFullYear()}` : s;
}

export function fmtDateTime(ts) {
  const d = new Date(ts);
  const date = fmtDate(toISO(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

export function monthLabel(iso) {
  const ms = parseISO(iso);
  if (ms == null) return '';
  const d = new Date(ms);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
