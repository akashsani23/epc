import { addDays, diffDays } from './dates';

// Spec §8.
//   planned_start  = site_plan_start + offset
//   planned_finish = planned_start + duration - 1   (inclusive calendar days)
//   duration 0 = milestone: start and finish on the same day.

export function plannedStartDay(a) {
  return Number(a.offset) || 0;
}

export function plannedFinishDay(a) {
  const d = Number(a.duration) || 0;
  return plannedStartDay(a) + Math.max(d - 1, 0);
}

export function plannedDates(site, a) {
  if (!site?.planStart) return { start: '', finish: '' };
  return {
    start: addDays(site.planStart, plannedStartDay(a)),
    finish: addDays(site.planStart, plannedFinishDay(a)),
  };
}

/** Planned % on a date: linear over the activity's calendar days, 0–100. */
export function plannedPctOn(site, a, asOnISO) {
  const elapsed = diffDays(site.planStart, asOnISO);
  if (elapsed == null) return 0;
  const s = plannedStartDay(a);
  const dur = Number(a.duration) || 0;
  if (dur === 0) return elapsed >= s ? 100 : 0;
  const done = elapsed - s + 1;
  return Math.min(100, Math.max(0, (done / dur) * 100));
}

export const DEP_TYPES = [
  { key: 'FS', label: 'Finish to start' },
  { key: 'SS', label: 'Start to start' },
  { key: 'FF', label: 'Finish to finish' },
  { key: 'SF', label: 'Start to finish' },
];

/**
 * The earliest start day (relative to site day 0) that the successor may have
 * so that this one dependency holds. Negative lag is a lead.
 */
export function requiredStartDay(pred, succ, dep) {
  const lag = Number(dep.lag) || 0;
  const pS = plannedStartDay(pred);
  const pF = plannedFinishDay(pred);
  const sDurSpan = Math.max((Number(succ.duration) || 0) - 1, 0);
  switch (dep.type) {
    case 'SS':
      return pS + lag;
    case 'FF':
      return pF + lag - sDurSpan;
    case 'SF':
      return pS + lag - sDurSpan;
    case 'FS':
    default: {
      // A milestone predecessor (duration 0) finishes on its start day; the
      // successor may start that same day.
      const gap = (Number(pred.duration) || 0) === 0 ? 0 : 1;
      return pF + gap + lag;
    }
  }
}

/** Every dependency whose successor now starts too early. Nothing moves silently. */
export function findConflicts(activities, deps) {
  const byId = new Map(activities.map((a) => [a.id, a]));
  const out = [];
  for (const d of deps) {
    const pred = byId.get(d.predId);
    const succ = byId.get(d.succId);
    if (!pred || !succ) continue;
    const need = requiredStartDay(pred, succ, d);
    const have = plannedStartDay(succ);
    if (have < need) out.push({ dep: d, pred, succ, need, have, short: need - have });
  }
  return out;
}

/** Returns the path of names if adding pred→succ would close a loop, else null. */
export function cyclePath(activities, deps, predId, succId) {
  const next = new Map();
  for (const d of deps) {
    if (!next.has(d.predId)) next.set(d.predId, []);
    next.get(d.predId).push(d.succId);
  }
  // Is there a path succ → … → pred already?
  const prev = new Map([[succId, null]]);
  const queue = [succId];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === predId) {
      const names = [];
      let n = cur;
      while (n != null) {
        names.unshift(n);
        n = prev.get(n);
      }
      const byId = new Map(activities.map((a) => [a.id, a]));
      return [byId.get(predId), ...names.map((id) => byId.get(id))].map((a) => a?.name ?? '?');
    }
    for (const nx of next.get(cur) ?? []) {
      if (!prev.has(nx)) {
        prev.set(nx, cur);
        queue.push(nx);
      }
    }
  }
  return null;
}

/** Any loop anywhere in the set (used by baseline validation). */
export function hasCycle(deps) {
  const next = new Map();
  for (const d of deps) {
    if (!next.has(d.predId)) next.set(d.predId, []);
    next.get(d.predId).push(d.succId);
  }
  const state = new Map();
  const visit = (n) => {
    state.set(n, 1);
    for (const m of next.get(n) ?? []) {
      const s = state.get(m);
      if (s === 1) return true;
      if (!s && visit(m)) return true;
    }
    state.set(n, 2);
    return false;
  };
  for (const n of next.keys()) if (!state.get(n) && visit(n)) return true;
  return false;
}

/**
 * Auto-schedule preview: push successors later until every dependency holds.
 * Mode "both": the offset acts as start-no-earlier-than, so a dependency can
 * only push a start later. Returns the moves; nothing is applied here.
 */
export function autoSchedulePreview(activities, deps) {
  const offsets = new Map(activities.map((a) => [a.id, Number(a.offset) || 0]));
  const byId = new Map(activities.map((a) => [a.id, a]));
  const view = (id) => ({ ...byId.get(id), offset: offsets.get(id) });
  for (let pass = 0; pass < activities.length + 1; pass += 1) {
    let changed = false;
    for (const d of deps) {
      if (!byId.has(d.predId) || !byId.has(d.succId)) continue;
      const need = requiredStartDay(view(d.predId), view(d.succId), d);
      if (offsets.get(d.succId) < need) {
        offsets.set(d.succId, need);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const moves = [];
  for (const a of activities) {
    const to = offsets.get(a.id);
    if (to !== (Number(a.offset) || 0)) moves.push({ id: a.id, name: a.name, code: a.code, from: Number(a.offset) || 0, to });
  }
  const finishBefore = Math.max(0, ...activities.map(plannedFinishDay));
  const finishAfter = Math.max(0, ...activities.map((a) => plannedFinishDay({ ...a, offset: offsets.get(a.id) })));
  return { moves, finishBefore, finishAfter };
}

export function siteFinishDay(activities) {
  if (!activities.length) return 0;
  return Math.max(...activities.map(plannedFinishDay));
}
