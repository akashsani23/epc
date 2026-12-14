import { SECTIONS } from '../config/ladders';
import { hasCycle, siteFinishDay } from './schedule';
import { addDays, diffDays, fmtDate } from './dates';
import { round1 } from './util';

/** Spec §5 step 4: site AC and DC must each add up to the project totals. */
export function capacityCheck(project, sites) {
  const real = sites.filter((s) => s.kind !== 'common');
  const ac = round1(real.reduce((t, s) => t + (Number(s.acMW) || 0), 0) * 1000) / 1000;
  const dc = Math.round(real.reduce((t, s) => t + (Number(s.dcMWp) || 0), 0) * 1000) / 1000;
  const pac = Number(project.acMW) || 0;
  const pdc = Number(project.dcMWp) || 0;
  const acOk = Math.abs(ac - pac) < 0.0005;
  const dcOk = Math.abs(dc - pdc) < 0.0005;
  return { ac, dc, pac, pdc, acOk, dcOk, ok: acOk && dcOk };
}

/**
 * Sum of planned weights for a section. A document marked Not Applicable still
 * counts here: its weight is redistributed over the remaining documents when
 * progress is computed (see progress.js), so the plan itself stays at 100%.
 */
export function sectionWeightTotal(activities) {
  return round1(activities.reduce((t, a) => t + (Number(a.weight) || 0), 0));
}

export function weightState(total) {
  if (total > 100.05) return 'over';
  if (total < 99.95) return 'under';
  return 'ok';
}

export function sectionWeightsTotal(site) {
  return round1(SECTIONS.reduce((t, s) => t + (Number(site.sectionWeights?.[s.key]) || 0), 0));
}

/**
 * Validation before a baseline can be set (spec §10). Returns a list of
 * checks; errors block, warnings do not.
 */
export function baselineChecks(site, activities, deps) {
  const checks = [];
  const push = (ok, level, label, detail) => checks.push({ ok, level, label, detail });

  const swt = sectionWeightsTotal(site);
  push(Math.abs(swt - 100) < 0.05, 'error', 'Section weights total 100%', `Now ${swt}%`);

  for (const s of SECTIONS) {
    const list = activities.filter((a) => a.section === s.key);
    const t = sectionWeightTotal(list);
    push(list.length === 0 || Math.abs(t - 100) < 0.05, 'error', `${s.label} activity weights total 100%`, `Now ${t}%`);
  }

  const missing = activities.filter((a) => {
    if (a.scopeOwner !== 'our') return false;
    if (a.section === 'documentation' && a.doc?.status === 'na') return false;
    const noQty = a.section !== 'documentation' && !(Number(a.quantity) > 0);
    return noQty || !a.unit || a.duration === '' || a.duration == null || !(Number(a.weight) > 0);
  });
  push(
    missing.length === 0,
    'error',
    'Every in-scope activity has quantity, unit, duration and weight',
    missing.length ? `${missing.length} incomplete: ${missing.slice(0, 3).map((a) => a.code).join(', ')}${missing.length > 3 ? '…' : ''}` : 'All complete',
  );

  push(!hasCycle(deps), 'error', 'No dependency cycles', hasCycle(deps) ? 'A loop exists in the dependencies' : 'None found');

  const capOk = site.kind === 'common' || (Number(site.acMW) > 0 && Number(site.dcMWp) > 0);
  push(capOk, 'error', 'Site capacity filled', site.kind === 'common' ? 'Common unit carries no capacity' : `${site.acMW || 0} MW AC, ${site.dcMWp || 0} MWp DC`);

  const datesOk = !!site.planStart && !!site.targetCod && diffDays(site.planStart, site.targetCod) > 0;
  push(datesOk, 'error', 'Plan start and target COD filled, COD after start', datesOk ? `${fmtDate(site.planStart)} → ${fmtDate(site.targetCod)}` : 'Check the site dates');

  if (datesOk && activities.length) {
    const finish = addDays(site.planStart, siteFinishDay(activities));
    const late = diffDays(site.targetCod, finish);
    push(late <= 0, 'warning', 'Planned finish on or before target COD', late > 0 ? `Plan finishes ${fmtDate(finish)}, ${late} days after COD` : `Plan finishes ${fmtDate(finish)}`);
  }

  const errors = checks.filter((c) => !c.ok && c.level === 'error').length;
  const warnings = checks.filter((c) => !c.ok && c.level === 'warning').length;
  return { checks, errors, warnings, canBaseline: errors === 0 };
}
