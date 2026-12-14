import { COMMON_LIBRARY, EXECUTION_PHASES, LIBRARY, LIBRARY_META } from '../data/library';
import { SECTIONS } from '../config/ladders';
import { uid } from '../lib/util';

// Builders for new records. Kept apart from the reducer so the seed and the
// "create project" flow use exactly the same code.

export function defaultSectionWeights() {
  return Object.fromEntries(SECTIONS.map((s) => [s.key, s.defaultWeight]));
}

export function newSite(projectId, fields = {}) {
  return {
    id: uid('site'),
    projectId,
    kind: 'site',
    code: '',
    name: '',
    location: '',
    acMW: '',
    dcMWp: '',
    planStart: '',
    targetCod: '',
    baselineState: 'draft',
    revision: null,
    sectionWeights: defaultSectionWeights(),
    phases: EXECUTION_PHASES.map(({ code, name, isApprovals }) => ({ code, name, isApprovals: !!isApprovals })),
    seasonalWindows: [],
    ...fields,
  };
}

export function newCommonUnit(projectId, fields = {}) {
  return newSite(projectId, {
    kind: 'common',
    code: 'COM',
    name: 'Common unit',
    location: 'PSS, GSS, transmission line',
    acMW: null,
    dcMWp: null,
    phases: COMMON_LIBRARY.phases.map((p) => ({ ...p, isApprovals: false })),
    ...fields,
  });
}

/** One site activity from a library row. Quantities scale with AC capacity. */
export function activityFromLibrary(site, lib, order) {
  const scale = site.kind !== 'common' && lib.scales && Number(site.acMW) > 0 ? Number(site.acMW) / LIBRARY_META.basisMW : 1;
  const qty = lib.unit === 'Doc' ? 1 : Math.max(1, Math.round((Number(lib.quantity) || 0) * scale));
  const a = {
    id: uid('act'),
    siteId: site.id,
    section: lib.section,
    phase: lib.phase ?? null,
    group: lib.group ?? null,
    libraryCode: lib.code,
    code: lib.code,
    name: lib.name,
    discipline: lib.discipline,
    scopeOwner: 'our',
    externalParty: '',
    unit: lib.unit,
    quantity: qty,
    offset: lib.offset,
    duration: lib.duration,
    ownerId: null,
    weight: lib.weight,
    progressMethod: lib.progressMethod,
    order,
    remarks: '',
    status: 'not_started',
    manualPct: 0,
  };
  if (lib.approval) {
    a.approval = { ...lib.approval, status: 'not_applied', applicationDate: '', queryStatus: '', approvalDate: '', validUntil: '' };
  }
  if (lib.section === 'documentation') {
    a.doc = { status: 'not_started', number: '', link: '', revision: 'R0', priority: lib.priority ?? 'Medium', submittedDate: '', approvedDate: '', history: [] };
  }
  if (lib.section === 'procurement') {
    a.proc = {
      poType: lib.poType ?? 'Supply',
      currentQty: qty,
      qtyRevision: 0,
      rfqNumber: '',
      rfqReceivedDate: '',
      rfqApprovedDate: '',
      rfqForwardedDate: '',
      vendor: '',
      poNumber: '',
      poDate: '',
      poValue: '',
      requiredDelivery: '',
      actualDelivery: '',
      pdiStatus: 'Pending',
      grnDone: false,
      advance: '',
      invoiceValue: '',
      paidAmount: '',
      paymentDone: false,
    };
  }
  return a;
}

/** Pre-fill a site's three sections from the default (or common) library. */
export function instantiateSite(site) {
  const lib = site.kind === 'common'
    ? {
        execution: COMMON_LIBRARY.execution.map((x) => ({ ...x, section: 'execution' })),
        procurement: COMMON_LIBRARY.procurement.map((x) => ({ ...x, section: 'procurement' })),
        documentation: COMMON_LIBRARY.documentation.map((x) => ({ ...x, section: 'documentation' })),
      }
    : LIBRARY;
  const out = [];
  for (const key of ['documentation', 'procurement', 'execution']) {
    lib[key].forEach((row, i) => out.push(activityFromLibrary(site, row, (i + 1) * 1000)));
  }
  return out;
}

/** Planning fields captured in a baseline snapshot and locked after it. */
export const LOCKED_FIELDS = ['quantity', 'unit', 'offset', 'duration', 'weight', 'scopeOwner'];

export function snapshotSite(site, activities, deps) {
  return {
    sectionWeights: { ...site.sectionWeights },
    activities: activities.map((a) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      section: a.section,
      phase: a.phase,
      quantity: a.quantity,
      currentQty: a.proc?.currentQty,
      unit: a.unit,
      offset: a.offset,
      duration: a.duration,
      weight: a.weight,
      scopeOwner: a.scopeOwner,
      ownerId: a.ownerId ?? null,
    })),
    deps: deps.map((d) => ({ ...d })),
  };
}
