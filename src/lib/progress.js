import { APPROVAL_STATUS, DOC_STATUS, EXECUTION_STATUS, PROC_STAGES, ladderPct } from '../config/ladders';
import { plannedPctOn } from './schedule';
import { clamp } from './util';

/** Approved quantities and receipts that drive progress (one shared record). */
export function buildProgressCtx(state) {
  const qtyDone = new Map();
  for (const e of state.progressEntries) {
    if (e.state !== 'approved') continue;
    qtyDone.set(e.activityId, (qtyDone.get(e.activityId) ?? 0) + (Number(e.qty) || 0));
  }
  const received = new Map();
  for (const t of state.materialTxns) {
    if (t.state !== 'approved' || !t.activityId) continue;
    const sign = t.type === 'Receipt' ? 1 : t.type === 'Return' ? -1 : 0;
    if (sign) received.set(t.activityId, (received.get(t.activityId) ?? 0) + sign * (Number(t.qty) || 0));
  }
  return { qtyDone, received };
}

// ---------------------------------------------------------------------------
// Procurement: the stage is derived from dates and statuses, never picked.
// ---------------------------------------------------------------------------
export function currentQty(a) {
  return a.proc?.currentQty ?? a.quantity;
}

export function deriveProcStage(a, received = 0) {
  const p = a.proc ?? {};
  const qty = Number(currentQty(a)) || 0;
  let n;
  if (!p.rfqReceivedDate) n = 1;
  else if (!p.rfqApprovedDate) n = 2;
  else if (!p.rfqForwardedDate) n = 3;
  else if (!p.vendor) n = 4;
  else if (!p.poNumber) n = 5;
  else if (qty > 0 && received < qty) n = 6;
  else if (!p.grnDone) n = 7;
  else if (!p.paymentDone) n = 8;
  else n = 9;
  const stage = PROC_STAGES[n - 1];
  let pct = stage.pct;
  // Partial delivery: from dispatch onwards progress is quantity-weighted.
  if (n === 6 && qty > 0) {
    const next = PROC_STAGES[6].pct;
    pct = stage.pct + (next - stage.pct) * clamp(received / qty, 0, 1);
  }
  return { ...stage, pct };
}

// ---------------------------------------------------------------------------
// Activity progress (spec §9). ctx = { qtyDone: Map<activityId, qty>, received: Map<code, qty> }
// ---------------------------------------------------------------------------
export function isApproval(a) {
  return a.section === 'execution' && !!a.approval;
}

export function activityPct(a, ctx = {}) {
  if (a.section === 'documentation') {
    return a.doc?.status === 'na' ? null : ladderPct(DOC_STATUS, a.doc?.status ?? 'not_started');
  }
  if (a.section === 'procurement') {
    return deriveProcStage(a, ctx.received?.get(a.id) ?? 0).pct;
  }
  if (isApproval(a)) return ladderPct(APPROVAL_STATUS, a.approval?.status ?? 'not_applied');
  switch (a.progressMethod) {
    case 'quantity': {
      const q = Number(a.quantity) || 0;
      if (!q) return 0;
      return clamp(((ctx.qtyDone?.get(a.id) ?? 0) / q) * 100, 0, 100);
    }
    case 'manual':
      return clamp(Number(a.manualPct) || 0, 0, 100);
    case 'status':
    default:
      return ladderPct(EXECUTION_STATUS, a.status ?? 'not_started');
  }
}

/** Activities that count toward our progress: weight above 0 and not N/A. */
export function weighted(list) {
  return list.filter((a) => a.scopeOwner === 'our' && Number(a.weight) > 0 && !(a.section === 'documentation' && a.doc?.status === 'na'));
}

export function sectionProgress(activities, ctx, site, asOn) {
  const list = weighted(activities);
  const base = list.reduce((s, a) => s + Number(a.weight), 0);
  if (!base) return { actual: 0, planned: 0 };
  let actual = 0;
  let planned = 0;
  for (const a of list) {
    const w = Number(a.weight);
    actual += w * (activityPct(a, ctx) ?? 0);
    if (site && asOn) planned += w * plannedPctOn(site, a, asOn);
  }
  return { actual: actual / base, planned: planned / base };
}

export function siteProgress(site, activities, ctx, asOn) {
  const out = { sections: {}, actual: 0, planned: 0 };
  for (const key of ['documentation', 'procurement', 'execution']) {
    const sp = sectionProgress(activities.filter((a) => a.section === key), ctx, site, asOn);
    const w = Number(site.sectionWeights?.[key]) || 0;
    out.sections[key] = sp;
    out.actual += (w * sp.actual) / 100;
    out.planned += (w * sp.planned) / 100;
  }
  return out;
}

/** Site weights ∝ AC capacity, with the Common unit carrying its own weight. */
export function siteWeights(project, sites) {
  const common = sites.find((s) => s.kind === 'common');
  const real = sites.filter((s) => s.kind !== 'common');
  const commonW = common ? Number(project.commonWeight) || 0 : 0;
  const totalAC = real.reduce((s, x) => s + (Number(x.acMW) || 0), 0) || 1;
  const map = {};
  for (const s of real) map[s.id] = ((100 - commonW) * (Number(s.acMW) || 0)) / totalAC;
  if (common) map[common.id] = commonW;
  return map;
}

export function projectProgress(project, sites, activitiesBySite, ctx, asOn) {
  const w = siteWeights(project, sites);
  let actual = 0;
  let planned = 0;
  const perSite = {};
  for (const s of sites) {
    const sp = siteProgress(s, activitiesBySite.get(s.id) ?? [], ctx, asOn);
    perSite[s.id] = sp;
    actual += (w[s.id] * sp.actual) / 100;
    planned += (w[s.id] * sp.planned) / 100;
  }
  return { actual, planned, perSite, weights: w };
}
