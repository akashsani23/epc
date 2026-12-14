import { SECTIONS } from '../config/ladders';
import { activityPct, deriveProcStage, currentQty, siteWeights, weighted, projectProgress } from './progress';
import { plannedDates, plannedPctOn } from './schedule';
import { addDays, diffDays } from './dates';
import { weekStart } from './snapshots';

// Everything the dashboard shows is derived here from the live store, scoped
// by the same filter (sites + section), so every figure on the page agrees.

const KEYS = SECTIONS.map((s) => s.key);

/** Blend per-site section values into one figure for the current filter. */
function blend(sites, weights, valuesOf, section) {
  let num = 0;
  let den = 0;
  for (const s of sites) {
    const w = weights[s.id] ?? 0;
    const v = valuesOf(s);
    if (!v) continue;
    const val = section === 'all' ? KEYS.reduce((t, k) => t + ((Number(s.sectionWeights?.[k]) || 0) * (v[k] ?? 0)) / 100, 0) : v[section] ?? 0;
    num += w * val;
    den += w;
  }
  return den ? num / den : 0;
}

function plannedBySection(site, acts, date) {
  const out = {};
  for (const k of KEYS) {
    const list = weighted(acts.filter((a) => a.section === k));
    const base = list.reduce((t, a) => t + Number(a.weight), 0);
    out[k] = base ? list.reduce((t, a) => t + Number(a.weight) * plannedPctOn(site, a, date), 0) / base : 0;
  }
  return out;
}

/** Planned and actual curves, one point per week (week end) plus today. */
export function sCurve({ sites, weights, activitiesBySite, snapshots, section, today, live }) {
  if (!sites.length) return [];
  const starts = sites.map((s) => s.planStart).filter(Boolean).sort();
  const ends = sites
    .flatMap((s) => [s.targetCod, ...(activitiesBySite.get(s.id) ?? []).map((a) => plannedDates(s, a).finish)])
    .filter(Boolean)
    .sort();
  if (!starts.length) return [];
  const first = addDays(weekStart(starts[0]), -1);
  const last = ends.at(-1) > today ? ends.at(-1) : today;
  const dates = [];
  for (let d = first; d <= addDays(last, 6); d = addDays(d, 7)) dates.push(d);
  if (!dates.includes(today)) dates.push(today);
  dates.sort();

  const snapByDate = new Map(snapshots.map((x) => [x.date, x]));
  const actualOn = (d) => {
    if (d === today) return blend(sites, weights, (s) => live[s.id], section);
    if (d > today) return null;
    const snap = snapByDate.get(d) ?? snapshots.find((x) => x.week === weekStart(d) && x.date <= d);
    if (!snap) return d < starts[0] ? 0 : null;
    return blend(sites, weights, (s) => snap.sites[s.id], section);
  };

  return dates.map((d) => ({
    date: d,
    planned: blend(sites, weights, (s) => plannedBySection(s, activitiesBySite.get(s.id) ?? [], d), section),
    actual: actualOn(d),
  }));
}

export function buildDashboard({ state, project, allSites, activitiesBySite, ctx, filter, today }) {
  const sites = filter.site === 'all' ? allSites : allSites.filter((s) => s.id === filter.site);
  const weights = siteWeights(project, allSites);
  const prog = projectProgress(project, allSites, activitiesBySite, ctx, today);
  const section = filter.section;
  const siteById = Object.fromEntries(allSites.map((s) => [s.id, s]));

  const live = {};
  for (const s of allSites) {
    const sp = prog.perSite[s.id];
    live[s.id] = Object.fromEntries(KEYS.map((k) => [k, sp.sections[k].actual]));
  }
  const plannedLive = {};
  for (const s of allSites) {
    const sp = prog.perSite[s.id];
    plannedLive[s.id] = Object.fromEntries(KEYS.map((k) => [k, sp.sections[k].planned]));
  }

  const actual = blend(sites, weights, (s) => live[s.id], section);
  const planned = blend(sites, weights, (s) => plannedLive[s.id], section);

  // Activities in scope of the filter, each with its own progress numbers.
  const acts = sites
    .flatMap((s) => (activitiesBySite.get(s.id) ?? []).map((a) => ({ a, site: s })))
    .filter(({ a }) => section === 'all' || a.section === section)
    .map(({ a, site }) => {
      const pct = activityPct(a, ctx);
      const plan = plannedPctOn(site, a, today);
      const dates = plannedDates(site, a);
      return { a, site, pct, plan, gap: pct == null ? 0 : plan - pct, start: dates.start, finish: dates.finish };
    });

  const ours = acts.filter((x) => x.a.scopeOwner === 'our' && Number(x.a.weight) > 0 && x.pct != null);
  const behind = ours
    .filter((x) => x.gap > 0.5)
    .map((x) => ({ ...x, impact: (x.gap * Number(x.a.weight) * (Number(x.site.sectionWeights?.[x.a.section]) || 0) * (weights[x.site.id] ?? 0)) / 1e6 }))
    .sort((p, q) => q.impact - p.impact || q.gap - p.gap);

  const horizon = addDays(today, 14);
  const due = acts
    .filter((x) => x.a.scopeOwner === 'our' && x.pct != null && x.pct < 100 && x.finish >= today && x.finish <= horizon)
    .sort((p, q) => p.finish.localeCompare(q.finish));
  const overdue = acts.filter((x) => x.a.scopeOwner === 'our' && x.pct != null && x.pct < 100 && x.finish && x.finish < today);

  const external = acts
    .filter((x) => x.a.scopeOwner !== 'our')
    .map((x) => ({ ...x, late: (x.pct ?? 0) < 100 && x.finish < today }))
    .sort((p, q) => q.late - p.late || p.finish.localeCompare(q.finish));

  // Procurement pipeline: stage is derived from the data, never picked.
  const proc = acts
    .filter((x) => x.a.section === 'procurement' && x.a.scopeOwner === 'our')
    .map((x) => {
      const received = ctx.received.get(x.a.id) ?? 0;
      const stage = deriveProcStage(x.a, received);
      const need = x.a.proc?.requiredDelivery;
      const qty = Number(currentQty(x.a)) || 0;
      return { ...x, stage, received, qty, lateDelivery: !!need && need < today && received < qty, need };
    });

  // Documentation status, grouped for a quick read.
  const docs = acts
    .filter((x) => x.a.section === 'documentation' && x.a.scopeOwner === 'our')
    .map((x) => {
      const st = x.a.doc?.status ?? 'not_started';
      const bucket = st === 'na' ? 'na' : st === 'approved' || st === 'approved_comments' ? 'approved' : st === 'resubmit' ? 'resubmit' : st === 'not_started' ? 'not_started' : 'under_way';
      return { ...x, status: st, bucket, late: bucket !== 'approved' && bucket !== 'na' && x.finish < today };
    });

  const approvals = acts.filter((x) => x.a.approval);

  // Execution by phase, weighted the same way the headline figure is.
  const phaseMap = new Map();
  ours
    .filter((x) => x.a.section === 'execution')
    .forEach((x) => {
      const idx = x.site.phases?.findIndex((p) => p.code === x.a.phase) ?? 0;
      const name = x.site.phases?.[idx]?.name ?? x.a.phase;
      const w = Number(x.a.weight) * (weights[x.site.id] ?? 0) * (Number(x.site.sectionWeights?.execution) || 0);
      if (!w) return;
      const order = (x.site.kind === 'common' ? 100 : 0) + idx;
      const m = phaseMap.get(name) ?? { name, w: 0, act: 0, plan: 0, order, count: 0 };
      m.w += w;
      m.act += w * x.pct;
      m.plan += w * x.plan;
      m.count += 1;
      m.order = Math.min(m.order, order);
      phaseMap.set(name, m);
    });
  const phases = [...phaseMap.values()].sort((p, q) => p.order - q.order).map((m) => ({ name: m.name, count: m.count, actual: m.act / m.w, planned: m.plan / m.w }));

  const siteRows = sites.map((s) => {
    const sp = prog.perSite[s.id];
    return {
      site: s,
      weight: weights[s.id] ?? 0,
      actual: sp.actual,
      planned: sp.planned,
      sections: Object.fromEntries(KEYS.map((k) => [k, sp.sections[k]])),
      daysToCod: s.targetCod ? diffDays(today, s.targetCod) : null,
    };
  });

  const siteIds = new Set(sites.map((s) => s.id));
  const pendingCrs = state.changeRequests.filter((c) => c.status === 'pending' && siteIds.has(c.siteId));
  const unassigned = acts.filter((x) => x.a.scopeOwner === 'our' && !x.a.ownerId);

  return {
    sites,
    weights,
    siteById,
    live,
    actual,
    planned,
    behind,
    due,
    overdue,
    external,
    proc,
    docs,
    approvals,
    phases,
    siteRows,
    pendingCrs,
    unassigned,
  };
}
