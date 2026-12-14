let counter = 0;

/** Short, sortable, collision-safe enough for a client-side store. */
export function uid(prefix = 'id') {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}

/** Round to one decimal without float noise (0.1 + 0.2 => 0.3). */
export function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

export function sum(list, pick = (x) => x) {
  return list.reduce((acc, x) => acc + (Number(pick(x)) || 0), 0);
}

export function fmtNum(n, digits = 0) {
  if (n == null || n === '' || Number.isNaN(Number(n))) return '—';
  return Number(n).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtPct(n, digits = 1) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return `${Number(n).toFixed(digits)}%`;
}

export function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

/** Fractional index between two neighbours, so a reorder is one write. */
export function orderBetween(before, after) {
  if (before == null && after == null) return 1000;
  if (before == null) return after - 1000;
  if (after == null) return before + 1000;
  return (before + after) / 2;
}

/**
 * Spread a total (in %) across relative factors with one-decimal precision so
 * the pieces add up exactly to the total. Every piece gets at least 0.1.
 */
export function spread(total, factors) {
  const tenths = Math.round(total * 10);
  if (!factors.length) return [];
  const safe = factors.some((x) => x > 0) ? factors.map((x) => Math.max(0, x)) : factors.map(() => 1);
  const f = safe.reduce((a, b) => a + b, 0);
  const raw = safe.map((x) => (x / f) * tenths);
  const out = raw.map((x) => Math.max(1, Math.floor(x)));
  let diff = tenths - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
  let k = 0;
  let guard = 0;
  while (diff !== 0 && guard < 100000) {
    const i = order[k % order.length][1];
    if (diff > 0) {
      out[i] += 1;
      diff -= 1;
    } else if (out[i] > 1) {
      out[i] -= 1;
      diff += 1;
    }
    k += 1;
    guard += 1;
  }
  return out.map((t) => t / 10);
}

export function groupBy(list, key) {
  const out = new Map();
  for (const item of list) {
    const k = typeof key === 'function' ? key(item) : item[key];
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(item);
  }
  return out;
}
