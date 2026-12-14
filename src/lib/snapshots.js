import { siteProgress } from './progress';
import { addDays, parseISO } from './dates';
import { groupBy } from './util';

// Weekly progress snapshots: the actual line of the S-curve. One record per
// week holds each site's section actuals. The current week is kept live by
// the store, so history builds up on its own as work is reported.

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

/** Monday of the week that holds the date. */
export function weekStart(iso) {
  const ms = parseISO(iso);
  if (ms == null) return '';
  const dow = (new Date(ms).getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}

export function siteSectionActuals(site, activities, ctx, asOn) {
  const sp = siteProgress(site, activities, ctx, asOn);
  return {
    documentation: r1(sp.sections.documentation.actual),
    procurement: r1(sp.sections.procurement.actual),
    execution: r1(sp.sections.execution.actual),
  };
}

export function liveSnapshot(state, ctx, today) {
  const bySite = groupBy(state.activities, 'siteId');
  const sites = {};
  for (const s of state.sites) sites[s.id] = siteSectionActuals(s, bySite.get(s.id) ?? [], ctx, today);
  return { week: weekStart(today), date: today, sites };
}

export function sameSnapshot(a, b) {
  return !!a && !!b && a.week === b.week && a.date === b.date && JSON.stringify(a.sites) === JSON.stringify(b.sites);
}
