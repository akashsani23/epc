import { addDays, diffDays } from '../lib/dates';
import { plannedFinishDay, plannedPctOn } from '../lib/schedule';
import { uid } from '../lib/util';
import { weekStart } from '../lib/snapshots';
import { buildProgressCtx, siteProgress } from '../lib/progress';
import { instantiateSite, newCommonUnit, newSite, snapshotSite } from './factory';

// Sample data so every screen has something real to show. All names are
// fictional.
export const SEED_AS_ON = '2026-12-10';

const PEOPLE = [
  'Ritika Sharma',
  'Arjun Mehta',
  'Neha Kulkarni',
  'Vikram Rao',
  'Sameer Joshi',
  'Kavya Iyer',
  'Rahul Verma',
  'Anita Desai',
  'Imran Khan',
  'Pooja Nair',
  'Suresh Patil',
  'Deepak Yadav',
  'Manoj Singh',
  'Farhan Ali',
  'Lakshmi Menon',
  'Gaurav Thakur',
  'Sunita Rawat',
  'Ajay Pawar',
];

const VENDORS = ['Shakti Structures', 'Suryodaya Cables', 'Prakash Electricals', 'Vindhya Infra', 'Nirmal Steel', 'Orbit Power Systems'];

function phone(i) {
  return `98${String(20000000 + i * 734521).slice(0, 8)}`;
}

export function buildSeed() {
  const projectId = 'prj_kumhari';
  const people = PEOPLE.map((name, i) => ({
    id: `per_${i + 1}`,
    name,
    email: `${name.split(' ')[0].toLowerCase()}@example.com`,
    phone: phone(i + 1),
  }));
  const pid = (name) => people.find((p) => p.name === name).id;

  const project = {
    id: projectId,
    code: 'KUM',
    name: 'Kumhari Solar Park',
    client: 'Aravali Green Energy',
    type: 'Solar ground mount',
    acMW: 10,
    dcMWp: 12.04,
    siteMode: 'multi',
    commonWeight: 10,
    createdAt: '2026-09-22',
  };

  const s1 = newSite(projectId, { id: 'site_s1', code: 'S1', name: 'Kumhari North', location: 'Kumhari, Durg district', acMW: 6, dcMWp: 7.224, planStart: '2026-10-05', targetCod: '2027-02-08' });
  const s2 = newSite(projectId, { id: 'site_s2', code: 'S2', name: 'Kumhari South', location: 'Kumhari, Durg district', acMW: 4, dcMWp: 4.816, planStart: '2026-10-05', targetCod: '2027-02-08' });
  const com = newCommonUnit(projectId, { id: 'site_com', planStart: '2026-10-12', targetCod: '2027-01-25' });
  s1.seasonalWindows = [{ id: uid('win'), label: 'Late monsoon', from: '2026-10-05', to: '2026-10-18' }];

  let activities = [...instantiateSite(s1), ...instantiateSite(s2), ...instantiateSite(com)];
  const find = (site, code) => activities.find((a) => a.siteId === site.id && a.code === code);

  // Items outside our scope (spec §9): weight locked at 0, still tracked.
  const landHandover = {
    ...find(s1, 'EXE-A01'),
    id: 'act_s1_cus001',
    code: 'CUS-001',
    libraryCode: null,
    name: 'Site land handover and access',
    discipline: 'General',
    scopeOwner: 'client',
    externalParty: 'Aravali Green Energy',
    unit: 'Lot',
    quantity: 1,
    offset: 0,
    duration: 7,
    weight: 0,
    progressMethod: 'status',
    status: 'done',
    order: 1500,
  };
  const moduleDelivery = {
    ...find(s1, 'PRC-07'),
    id: 'act_s1_cusp01',
    code: 'CUS-P01',
    libraryCode: null,
    name: 'Module delivery, lot 2 (client supplied)',
    scopeOwner: 'client',
    externalParty: 'Aravali Green Energy',
    unit: 'Nos',
    quantity: 5600,
    offset: 35,
    duration: 15,
    weight: 0,
    order: 7500,
  };
  moduleDelivery.proc = { ...moduleDelivery.proc, currentQty: 5600, vendor: '', poNumber: '' };
  activities.push(landHandover, moduleDelivery);

  // Seeded progress: approved daily entries up to the as-on date.
  const factor = { A: 1, B: 0.93, C: 0.72, D: 0.55, E: 0.8, F: 0.85, G: 0.5, H: 0.8, I: 0.4, J: 1 };
  const siteFactor = { site_s1: 1, site_s2: 0.86, site_com: 0.8 };
  const siteById = { site_s1: s1, site_s2: s2, site_com: com };
  const progressEntries = [];
  const materialTxns = [];

  activities = activities.map((a, idx) => {
    const site = siteById[a.siteId];
    const p = plannedPctOn(site, a, SEED_AS_ON);
    const f = (factor[a.phase] ?? 0.8) * siteFactor[a.siteId];
    const done = p * f;
    const next = { ...a };

    if (a.section === 'execution' && !a.approval) {
      if (a.scopeOwner !== 'our') return next;
      if (a.progressMethod === 'quantity' && done > 0) {
        const qty = Math.round((Number(a.quantity) * done) / 100);
        if (qty > 0) {
          progressEntries.push({
            id: uid('pe'),
            siteId: a.siteId,
            activityId: a.id,
            date: addDays(SEED_AS_ON, -1),
            qty,
            manpower: 0,
            hindrance: '',
            reportedBy: pid('Deepak Yadav'),
            approvedBy: pid('Suresh Patil'),
            state: 'approved',
            note: 'Opening balance',
          });
        }
      } else if (a.progressMethod === 'status') {
        next.status = done >= 95 ? 'done' : done > 0 ? 'in_progress' : 'not_started';
      }
    }

    if (a.approval) {
      const st = { 'EXE-J01': 'approved', 'EXE-J02': 'approved', 'EXE-J03': 'applied', 'EXE-J04': 'approved', 'EXE-J05': 'not_applied' }[a.code];
      const start = addDays(site.planStart, a.offset);
      next.approval = {
        ...a.approval,
        status: st,
        applicationDate: st !== 'not_applied' ? addDays(start, 2) : '',
        queryStatus: a.code === 'EXE-J03' ? 'Site layout clarification asked' : '',
        approvalDate: st === 'approved' ? addDays(start, 25) : '',
        // Connectivity approval expires soon so the expiry alert has something to show.
        validUntil: st !== 'approved' ? '' : a.code === 'EXE-J02' ? addDays(SEED_AS_ON, 18) : addDays(start, 25 + a.approval.validityDays),
      };
    }

    if (a.section === 'documentation') {
      const finishDay = plannedFinishDay(a);
      const elapsed = diffDays(site.planStart, SEED_AS_ON);
      let status = 'not_started';
      if (elapsed > finishDay + 10) status = 'approved';
      else if (elapsed > finishDay) status = 'under_review';
      else if (elapsed >= a.offset) status = 'in_progress';
      if (a.code === 'DOC-10' && a.siteId === 'site_s1') status = 'resubmit';
      if (a.code === 'DOC-14' && a.siteId === 'site_s2') status = 'na';
      next.doc = {
        ...a.doc,
        status,
        number: `${site.code}-${a.code}`,
        revision: status === 'resubmit' ? 'R1' : 'R0',
        submittedDate: ['approved', 'under_review', 'resubmit'].includes(status) ? addDays(site.planStart, finishDay) : '',
        approvedDate: status === 'approved' ? addDays(site.planStart, finishDay + 8) : '',
      };
    }

    if (a.section === 'procurement' && a.scopeOwner === 'our') {
      const vendor = VENDORS[idx % VENDORS.length];
      const start = addDays(site.planStart, a.offset);
      const qty = Number(a.proc.currentQty) || 0;
      const proc = { ...a.proc };
      if (p > 0) {
        proc.rfqNumber = `RFQ-${site.code}-${a.code.slice(-2)}`;
        proc.rfqReceivedDate = start;
        proc.rfqApprovedDate = addDays(start, 2);
        proc.rfqForwardedDate = addDays(start, 3);
      }
      if (p > 25) {
        proc.vendor = vendor;
      }
      if (p > 40) {
        proc.poNumber = `PO/${site.code}/${a.code.slice(-2)}/26`;
        proc.poDate = addDays(start, 10);
        proc.poValue = Math.round(qty * (a.unit === 'Nos' ? 950 : a.unit === 'm' ? 120 : 250000) * (a.unit === 'MT' ? 0.32 : 1));
        proc.requiredDelivery = addDays(site.planStart, plannedFinishDay(a));
        proc.advance = Math.round(proc.poValue * 0.1);
      }
      const recvShare = p >= 100 ? 1 : p > 60 ? 0.55 * f : 0;
      const received = Math.round(qty * Math.min(1, recvShare));
      if (received > 0) {
        materialTxns.push({
          id: uid('mt'),
          siteId: a.siteId,
          activityId: a.id,
          date: addDays(start, Math.min(40, (Number(a.duration) || 10) - 2)),
          type: 'Receipt',
          qty: received,
          store: 'Main store',
          reference: `GRN-${site.code}-${a.code.slice(-2)}`,
          party: vendor,
          reportedBy: pid('Ajay Pawar'),
          approvedBy: pid('Imran Khan'),
          state: 'approved',
        });
        proc.actualDelivery = received >= qty ? addDays(start, Math.min(40, (Number(a.duration) || 10) - 2)) : '';
      }
      if (received >= qty && qty > 0) {
        proc.grnDone = idx % 3 !== 0;
        proc.pdiStatus = 'Passed';
        proc.invoiceValue = proc.poValue;
        proc.paymentDone = proc.grnDone && idx % 2 === 0;
        proc.paidAmount = proc.paymentDone ? proc.poValue : proc.advance;
      }
      next.proc = proc;
    }
    return next;
  });

  // A responsible person for every seeded activity.
  const ownerName = (a) => {
    if (a.scopeOwner !== 'our') return a.siteId === s2.id ? 'Sameer Joshi' : 'Vikram Rao';
    if (a.section === 'documentation') return a.group === 'Quality' ? 'Gaurav Thakur' : 'Kavya Iyer';
    if (a.section === 'procurement') return ['PRC-07', 'PRC-08', 'PRC-09', 'PRC-10', 'COM-P01', 'COM-P02'].includes(a.code) ? 'Kavya Iyer' : 'Anita Desai';
    if (a.approval || a.discipline === 'T&C') return 'Suresh Patil';
    if (a.discipline === 'Civil') return a.siteId === s2.id ? 'Manoj Singh' : 'Deepak Yadav';
    if (a.discipline === 'Mechanical') return 'Farhan Ali';
    if (a.discipline === 'Electrical') return 'Lakshmi Menon';
    return 'Suresh Patil';
  };
  activities = activities.map((a) => ({ ...a, ownerId: pid(ownerName(a)) }));

  // Weekly progress history up to last week. Sample data, shaped like the
  // opening balances above: each site runs a little behind its plan.
  // The smooth estimate is scaled so it meets the real figure on the as-on
  // date, so the history joins today's live point without a step.
  const progressSnapshots = [];
  const pace = (a) => (factor[a.phase] ?? 0.8) * siteFactor[a.siteId];
  const SECTION_KEYS = ['documentation', 'procurement', 'execution'];
  const estimate = (site, key, asOn) => {
    const list = activities.filter((a) => a.siteId === site.id && a.section === key && a.scopeOwner === 'our' && Number(a.weight) > 0);
    const base = list.reduce((t, a) => t + Number(a.weight), 0);
    return base ? list.reduce((t, a) => t + Number(a.weight) * plannedPctOn(site, a, asOn) * pace(a), 0) / base : 0;
  };
  const seedCtx = buildProgressCtx({ progressEntries, materialTxns });
  const scale = {};
  for (const site of [s1, s2, com]) {
    const real = siteProgress(site, activities.filter((a) => a.siteId === site.id), seedCtx, SEED_AS_ON);
    scale[site.id] = Object.fromEntries(SECTION_KEYS.map((k) => {
      const est = estimate(site, k, SEED_AS_ON);
      return [k, est > 0 ? real.sections[k].actual / est : 1];
    }));
  }
  for (let wk = weekStart('2026-10-05'); wk < weekStart(SEED_AS_ON); wk = addDays(wk, 7)) {
    const asOn = addDays(wk, 6);
    const sitesOut = {};
    for (const site of [s1, s2, com]) {
      sitesOut[site.id] = Object.fromEntries(SECTION_KEYS.map((k) => [k, Math.round(Math.min(100, estimate(site, k, asOn) * scale[site.id][k]) * 10) / 10]));
    }
    progressSnapshots.push({ week: wk, date: asOn, sites: sitesOut });
  }

  // Dependencies on Site 1 (added in the Plan view after setup).
  const s1a = (code) => activities.find((a) => a.siteId === s1.id && a.code === code).id;
  const dependencies = [
    { id: uid('dep'), siteId: s1.id, predId: s1a('EXE-B02'), succId: s1a('EXE-B03'), type: 'SS', lag: 2 },
    { id: uid('dep'), siteId: s1.id, predId: s1a('EXE-B03'), succId: s1a('EXE-B04'), type: 'SS', lag: 3 },
    { id: uid('dep'), siteId: s1.id, predId: s1a('EXE-B04'), succId: s1a('EXE-C02'), type: 'SS', lag: 13 },
    { id: uid('dep'), siteId: s1.id, predId: 'act_s1_cusp01', succId: s1a('EXE-C05'), type: 'FS', lag: 0 },
    { id: uid('dep'), siteId: s1.id, predId: s1a('EXE-J01'), succId: s1a('EXE-I08'), type: 'FS', lag: 0 },
  ];

  // Site 1 is baselined (R0); Site 2 and Common are still Draft.
  const s1Acts = activities.filter((a) => a.siteId === s1.id);
  s1.baselineState = 'baseline';
  s1.revision = 0;
  const baselines = [
    {
      id: uid('bl'),
      siteId: s1.id,
      revision: 0,
      label: 'R0',
      at: '2026-10-02T11:30:00.000Z',
      by: pid('Neha Kulkarni'),
      note: 'Original baseline',
      snapshot: snapshotSite(s1, s1Acts, dependencies.filter((d) => d.siteId === s1.id)),
    },
  ];

  const changeRequests = [
    {
      id: uid('cr'),
      siteId: s1.id,
      activityId: s1a('PRC-07'),
      kind: 'field',
      field: 'currentQty',
      oldValue: activities.find((a) => a.id === s1a('PRC-07')).proc.currentQty,
      newValue: activities.find((a) => a.id === s1a('PRC-07')).proc.currentQty + 280,
      note: 'Revised layout adds two string rows on the east block.',
      linkedDrawing: 'S1-DOC-04 R1',
      requestedBy: pid('Kavya Iyer'),
      status: 'pending',
      at: '2026-12-08T09:10:00.000Z',
    },
  ];

  return {
    schema: 6,
    session: { personId: pid('Ritika Sharma') },
    projects: [project],
    sites: [s1, s2, com],
    activities,
    dependencies,
    baselines,
    changeRequests,
    people,
    progressEntries,
    materialTxns,
    progressSnapshots,
    audit: [
      { id: uid('au'), at: '2026-09-22T10:00:00.000Z', by: pid('Ritika Sharma'), projectId, action: 'Project created', detail: 'Kumhari Solar Park, 2 sites and a common unit' },
      { id: uid('au'), at: '2026-10-02T11:30:00.000Z', by: pid('Neha Kulkarni'), projectId, siteId: s1.id, action: 'Baseline set', detail: 'Kumhari North moved from Draft to Baseline R0' },
      { id: uid('au'), at: '2026-12-08T09:10:00.000Z', by: pid('Kavya Iyer'), projectId, siteId: s1.id, action: 'Change requested', detail: 'PRC-07 Solar PV modules quantity +280' },
    ],
  };
}
