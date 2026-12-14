import { spread } from '../lib/util';

// Default curated library: solar ground mount (spec §7 and Appendix).
// Seed data for a 2 MW site. Every figure is indicative and must be
// validated by domain experts before release (open item #7).
//
// Row format: [name, discipline, unit, qty@2MW, offset, duration, weightFactor, scales?, approval?]
// weightFactor is a relative share inside its phase; it is turned into an
// absolute % of the section below so that each section sums to exactly 100.
// scales = quantity grows with site AC capacity.

export const LIBRARY_META = {
  id: 'lib_solar_gm',
  name: 'Solar ground mount',
  tier: 'Curated',
  basisMW: 2,
  note: 'Built from the project tracker workbook (2 MW site). Indicative; validate before release.',
};

export const EXECUTION_PHASES = [
  { code: 'A', name: 'Pre-construction and enabling', weight: 5 },
  { code: 'B', name: 'Piling and civil foundations', weight: 17 },
  { code: 'C', name: 'MMS and PV modules', weight: 30 },
  { code: 'D', name: 'Equipment erection', weight: 9 },
  { code: 'E', name: 'Cable trench and cable laying', weight: 16 },
  { code: 'F', name: 'Earthing and LA', weight: 8 },
  { code: 'G', name: 'Terminations', weight: 7 },
  { code: 'H', name: 'Balance of plant', weight: 4 },
  { code: 'I', name: 'Testing and commissioning', weight: 3 },
  { code: 'J', name: 'Statutory approvals and liaison', weight: 1, isApprovals: true },
];


const EXEC_ROWS = {
  A: [
    ['Topographical survey', 'Civil', 'Acre', 8, 0, 4, 2, true],
    ['Geotechnical investigation', 'Civil', 'Nos', 6, 0, 10, 3, true],
    ['Site clearing and grubbing', 'Civil', 'Acre', 8, 3, 8, 3, true],
    ['Site levelling and grading', 'Civil', 'Acre', 8, 6, 12, 4, true],
    ['Site office, store and labour camp', 'General', 'Lot', 1, 2, 10, 2, false],
    ['Approach road', 'Civil', 'm', 400, 5, 14, 3, false],
    ['Boundary fencing', 'Civil', 'm', 1200, 10, 30, 3, true],
  ],
  B: [
    ['Pile marking', 'Civil', 'Nos', 950, 15, 25, 1, true],
    ['Pile augering', 'Civil', 'Nos', 950, 17, 30, 5.5, true],
    ['Pile / column casting', 'Civil', 'Nos', 950, 19, 32, 7, true],
    ['Pile capping', 'Civil', 'Nos', 950, 22, 32, 2, true],
    ['Pile load test', 'Civil', 'Nos', 3, 24, 6, 0.5, false],
    ['Inverter stand augering', 'Civil', 'Nos', 7, 30, 8, 0.3, true],
    ['Inverter stand casting', 'Civil', 'Nos', 7, 33, 8, 0.4, true],
    ['Transformer foundation', 'Civil', 'Nos', 1, 30, 14, 0.6, false],
    ['HT panel foundation', 'Civil', 'Nos', 1, 32, 10, 0.3, false],
    ['Control room foundation', 'Civil', 'Job', 1, 25, 15, 0.6, false],
    ['Control room superstructure', 'Civil', 'Job', 1, 40, 30, 1.2, false],
    ['LA foundation', 'Civil', 'Nos', 6, 45, 6, 0.2, true],
  ],
  C: [
    ['Column post erection', 'Mechanical', 'Nos', 950, 33, 25, 3, true],
    ['Rafter installation', 'Mechanical', 'Nos', 420, 35, 25, 3.5, true],
    ['Purlin installation', 'Mechanical', 'Nos', 840, 37, 25, 3.5, true],
    ['MMS alignment and torque check', 'Mechanical', 'Nos', 140, 45, 20, 1, true],
    ['Module mounting', 'Mechanical', 'Nos', 3740, 45, 30, 10, true],
    ['Module clamping', 'Mechanical', 'Nos', 3740, 47, 30, 3, true],
    ['String interconnection (MC4)', 'Electrical', 'Nos', 136, 55, 25, 3, true],
    ['String numbering and labelling', 'Electrical', 'Nos', 136, 65, 15, 0.5, true],
    ['Module cleaning system', 'Mechanical', 'Lot', 1, 75, 10, 1, false],
    ['Walkway installation', 'Mechanical', 'm', 600, 70, 15, 1.5, true],
  ],
  D: [
    ['String inverter mounting', 'Electrical', 'Nos', 7, 60, 10, 2, true],
    ['Inverter duty transformer placement', 'Electrical', 'Nos', 1, 62, 5, 2, false],
    ['HT panel erection', 'Electrical', 'Nos', 1, 64, 6, 1.2, false],
    ['ACDB / LT panel erection', 'Electrical', 'Nos', 2, 64, 6, 0.8, true],
    ['Auxiliary transformer erection', 'Electrical', 'Nos', 1, 66, 4, 0.5, false],
    ['SCADA panel erection', 'Electrical', 'Nos', 1, 72, 5, 0.6, false],
    ['Weather monitoring station', 'Electrical', 'Set', 1, 75, 5, 0.4, false],
    ['UPS and battery bank', 'Electrical', 'Set', 1, 74, 4, 0.4, false],
    ['Fire fighting system', 'Mechanical', 'Lot', 1, 78, 8, 0.4, false],
    ['CCTV system', 'Electrical', 'Lot', 1, 80, 8, 0.4, false],
    ['Street lighting', 'Electrical', 'Nos', 20, 82, 8, 0.3, true],
  ],
  E: [
    ['DC cable trench excavation', 'Civil', 'm', 1800, 55, 15, 0.8, true],
    ['AC cable trench excavation', 'Civil', 'm', 600, 58, 10, 0.5, true],
    ['HT cable trench excavation', 'Civil', 'm', 300, 60, 8, 0.3, true],
    ['Sand bedding, DC trench', 'Civil', 'm', 1800, 60, 15, 0.3, true],
    ['Sand bedding, AC trench', 'Civil', 'm', 600, 62, 10, 0.2, true],
    ['DC cable laying, string to inverter', 'Electrical', 'm', 28000, 62, 25, 3, true],
    ['DC cable laying, module interconnect', 'Electrical', 'm', 14000, 60, 25, 2, true],
    ['AC cable laying, inverter to ACDB', 'Electrical', 'm', 1500, 70, 12, 1.2, true],
    ['AC cable laying, ACDB to IDT', 'Electrical', 'm', 400, 74, 8, 0.8, true],
    ['HT cable laying, IDT to HT panel', 'Electrical', 'm', 150, 76, 6, 0.6, false],
    ['HT cable laying, to switchyard', 'Electrical', 'm', 300, 78, 8, 0.6, false],
    ['Communication cable laying', 'Electrical', 'm', 2500, 72, 15, 0.4, true],
    ['Optical fibre laying', 'Electrical', 'm', 1200, 75, 10, 0.3, true],
    ['Cable tray installation', 'Mechanical', 'm', 300, 66, 10, 0.4, true],
    ['HDPE conduit laying', 'Civil', 'm', 800, 64, 12, 0.3, true],
    ['Cable route markers', 'Civil', 'Nos', 120, 90, 6, 0.1, true],
    ['Trench backfilling, DC', 'Civil', 'm', 1800, 80, 15, 0.4, true],
    ['Trench backfilling, AC', 'Civil', 'm', 600, 84, 10, 0.2, true],
    ['Trench backfilling, HT', 'Civil', 'm', 300, 86, 8, 0.1, true],
    ['Brick protection over cables', 'Civil', 'm', 900, 82, 12, 0.2, true],
    ['Road crossing with hume pipe', 'Civil', 'Nos', 6, 68, 8, 0.1, false],
    ['Cable IR test before termination', 'T&C', 'Nos', 140, 88, 8, 0.3, true],
  ],
  F: [
    ['Earth pit excavation', 'Civil', 'Nos', 24, 50, 10, 0.4, true],
    ['Earth electrode installation, DC', 'Electrical', 'Nos', 14, 55, 10, 0.6, true],
    ['Earth electrode installation, AC', 'Electrical', 'Nos', 10, 58, 8, 0.5, true],
    ['Earth pit chamber construction', 'Civil', 'Nos', 24, 62, 10, 0.3, true],
    ['Earth strip laying, MMS', 'Electrical', 'm', 3500, 60, 25, 1, true],
    ['Earth strip laying, inverters', 'Electrical', 'm', 300, 68, 8, 0.3, true],
    ['Earth strip laying, transformer', 'Electrical', 'm', 120, 70, 6, 0.3, false],
    ['Earth strip laying, HT panel', 'Electrical', 'm', 80, 70, 5, 0.2, false],
    ['Earth strip laying, control room', 'Electrical', 'm', 100, 72, 5, 0.2, false],
    ['Earth grid interconnection', 'Electrical', 'Nos', 40, 80, 10, 0.5, true],
    ['Module frame earthing', 'Electrical', 'Nos', 3740, 70, 25, 1.2, true],
    ['Fence earthing', 'Electrical', 'Nos', 30, 85, 8, 0.2, true],
    ['Lightning arrester installation', 'Electrical', 'Nos', 6, 75, 8, 0.6, true],
    ['LA down conductor', 'Electrical', 'm', 180, 78, 6, 0.3, true],
    ['LA earthing', 'Electrical', 'Nos', 6, 80, 6, 0.3, true],
    ['Earth resistance test', 'T&C', 'Nos', 24, 95, 5, 0.2, true],
    ['Earth pit marking and numbering', 'Civil', 'Nos', 24, 98, 3, 0.1, true],
  ],
  G: [
    ['DC termination at module end', 'Electrical', 'Nos', 272, 88, 12, 0.6, true],
    ['DC termination at inverter', 'Electrical', 'Nos', 136, 90, 10, 0.8, true],
    ['AC termination at inverter', 'Electrical', 'Nos', 7, 92, 5, 0.4, true],
    ['ACDB incomer termination', 'Electrical', 'Nos', 7, 93, 5, 0.4, true],
    ['ACDB outgoing termination', 'Electrical', 'Nos', 2, 95, 3, 0.3, true],
    ['IDT LV termination', 'Electrical', 'Nos', 2, 96, 3, 0.4, false],
    ['IDT HV termination', 'Electrical', 'Nos', 1, 97, 3, 0.4, false],
    ['HT panel incomer termination', 'Electrical', 'Nos', 1, 98, 3, 0.3, false],
    ['HT panel outgoing termination', 'Electrical', 'Nos', 1, 99, 3, 0.3, false],
    ['Auxiliary transformer termination', 'Electrical', 'Nos', 1, 98, 2, 0.2, false],
    ['SCADA panel termination', 'Electrical', 'Nos', 1, 100, 5, 0.3, false],
    ['Communication cable termination', 'Electrical', 'Nos', 30, 100, 6, 0.2, true],
    ['OFC splicing and termination', 'Electrical', 'Nos', 12, 101, 5, 0.2, true],
    ['Weather station termination', 'Electrical', 'Nos', 1, 102, 2, 0.1, false],
    ['UPS termination', 'Electrical', 'Nos', 1, 102, 2, 0.1, false],
    ['Lighting termination', 'Electrical', 'Nos', 20, 103, 4, 0.1, true],
    ['CCTV termination', 'Electrical', 'Nos', 8, 103, 3, 0.1, false],
    ['Fire alarm termination', 'Electrical', 'Nos', 1, 104, 2, 0.1, false],
    ['Equipment earthing termination', 'Electrical', 'Nos', 60, 100, 6, 0.3, true],
    ['Control cable termination', 'Electrical', 'Nos', 40, 101, 6, 0.3, true],
    ['Ferruling and cable dressing', 'Electrical', 'Lot', 1, 104, 5, 0.2, false],
    ['Termination IR test', 'T&C', 'Nos', 140, 106, 4, 0.2, true],
  ],
  H: [
    ['Internal roads', 'Civil', 'm', 900, 40, 30, 1, true],
    ['Storm water drainage', 'Civil', 'm', 1100, 50, 30, 0.8, true],
    ['Module cleaning water line', 'Mechanical', 'm', 1500, 80, 15, 0.5, true],
    ['Water storage tank', 'Civil', 'Nos', 1, 70, 15, 0.4, false],
    ['Security cabin', 'Civil', 'Nos', 1, 60, 15, 0.3, false],
    ['Main gate', 'Civil', 'Nos', 1, 60, 10, 0.2, false],
    ['Signage and safety boards', 'General', 'Lot', 1, 105, 5, 0.1, false],
    ['Peripheral lighting poles', 'Electrical', 'Nos', 20, 90, 10, 0.3, true],
    ['Greenbelt plantation', 'Civil', 'Nos', 200, 100, 10, 0.2, true],
    ['Site restoration and cleaning', 'General', 'Lot', 1, 110, 7, 0.2, false],
  ],
  I: [
    ['String Voc and Isc test', 'T&C', 'Nos', 136, 106, 6, 0.7, true],
    ['Insulation resistance test, DC', 'T&C', 'Nos', 136, 106, 5, 0.5, true],
    ['Inverter pre-commissioning', 'T&C', 'Nos', 7, 108, 5, 0.6, true],
    ['IDT testing', 'T&C', 'Nos', 1, 108, 3, 0.4, false],
    ['HT panel testing and relay settings', 'T&C', 'Nos', 1, 109, 3, 0.4, false],
    ['Protection relay coordination', 'T&C', 'Nos', 1, 110, 3, 0.3, false],
    ['SCADA point-to-point test', 'T&C', 'Nos', 1, 110, 5, 0.3, false],
    ['CEIG inspection', 'T&C', 'Job', 1, 113, 2, 0.4, false],
    ['Transformer charging', 'T&C', 'Job', 1, 116, 0, 0.2, false],
    ['Grid synchronisation', 'T&C', 'Job', 1, 118, 1, 0.3, false],
    ['Performance ratio test', 'T&C', 'Job', 1, 119, 7, 0.2, false],
    ['COD declaration', 'T&C', 'Job', 1, 126, 0, 0.1, false],
  ],
  J: [
    ['CEIG drawing approval', 'General', 'Doc', 1, 30, 30, 1, false, { authority: 'Chief Electrical Inspector (CEIG)', validityDays: 365 }],
    ['Connectivity approval', 'General', 'Doc', 1, 0, 60, 1, false, { authority: 'State transmission utility', validityDays: 730 }],
    ['Fire NOC', 'General', 'Doc', 1, 70, 30, 1, false, { authority: 'Fire department', validityDays: 365 }],
    ['Consent to establish', 'General', 'Doc', 1, 0, 45, 1, false, { authority: 'State pollution control board', validityDays: 1825 }],
    ['Synchronisation approval', 'General', 'Doc', 1, 105, 12, 1, false, { authority: 'DISCOM', validityDays: 365 }],
  ],
};

// Procurement library. [code, name, category, unit, qty@2MW, offset, duration, factor, scales, poType]
const PROC_ROWS = [
  ['PRC-01', 'Cement and reinforcement steel', 'Civil', 'MT', 140, 5, 25, 3, true, 'Supply'],
  ['PRC-02', 'Aggregates and sand', 'Civil', 'Cum', 900, 5, 20, 1, true, 'Supply'],
  ['PRC-03', 'Fencing material', 'Civil', 'm', 1200, 5, 20, 1.5, true, 'Supply'],
  ['PRC-04', 'MMS columns', 'Mechanical', 'MT', 38, 10, 35, 5, true, 'Supply'],
  ['PRC-05', 'MMS rafters and purlins', 'Mechanical', 'MT', 70, 10, 35, 6, true, 'Supply'],
  ['PRC-06', 'Fasteners and module clamps', 'Mechanical', 'Lot', 1, 15, 25, 1, false, 'Supply'],
  ['PRC-07', 'Solar PV modules', 'Electrical', 'Nos', 3740, 0, 50, 30, true, 'Supply'],
  ['PRC-08', 'String inverters', 'Electrical', 'Nos', 7, 10, 45, 10, true, 'Supply'],
  ['PRC-09', 'Inverter duty transformer', 'Electrical', 'Nos', 1, 5, 60, 8, false, 'Supply'],
  ['PRC-10', 'HT panel', 'Electrical', 'Nos', 1, 10, 50, 4, false, 'Supply'],
  ['PRC-11', 'ACDB / LT panels', 'Electrical', 'Nos', 2, 15, 40, 2, true, 'Supply'],
  ['PRC-12', 'DC cable', 'Electrical', 'm', 42000, 15, 40, 6, true, 'Supply'],
  ['PRC-13', 'AC LT cable', 'Electrical', 'm', 1900, 20, 40, 3, true, 'Supply'],
  ['PRC-14', 'HT cable and joints', 'Electrical', 'm', 450, 20, 45, 2.5, false, 'Supply'],
  ['PRC-15', 'Earthing material', 'Electrical', 'Lot', 1, 20, 30, 1.5, false, 'Supply'],
  ['PRC-16', 'Lightning arresters', 'Electrical', 'Nos', 6, 25, 30, 0.5, true, 'Supply'],
  ['PRC-17', 'SCADA and communication', 'Electrical', 'Set', 1, 30, 40, 2, false, 'SITC'],
  ['PRC-18', 'Weather monitoring station', 'Electrical', 'Set', 1, 30, 40, 1, false, 'Supply'],
  ['PRC-19', 'Auxiliary transformer and UPS', 'Electrical', 'Set', 1, 25, 45, 1.5, false, 'Supply'],
  ['PRC-20', 'Cable trays and HDPE conduits', 'Electrical', 'Lot', 1, 20, 30, 1, false, 'Supply'],
  ['PRC-21', 'Module cleaning system', 'Mechanical', 'Lot', 1, 40, 30, 1, false, 'SITC'],
  ['PRC-22', 'Fire fighting and CCTV', 'General', 'Lot', 1, 45, 30, 1, false, 'SITC'],
  ['PRC-23', 'Piling and civil works contract', 'Civil', 'Job', 1, 0, 15, 4, false, 'Service'],
  ['PRC-24', 'Electrical works contract', 'Electrical', 'Job', 1, 20, 20, 3, false, 'Service'],
  ['PRC-25', 'Transportation and unloading', 'General', 'Lot', 1, 10, 80, 1.5, false, 'Logistics'],
];

// Documentation register library. [code, name, docGroup, discipline, priority, offset, duration, factor]
const DOC_ROWS = [
  ['DOC-01', 'Topographical survey report', 'Basic inputs', 'Civil', 'High', 0, 7, 3],
  ['DOC-02', 'Geotechnical investigation report', 'Basic inputs', 'Civil', 'High', 0, 15, 4],
  ['DOC-03', 'Energy yield assessment (PVsyst)', 'Basic inputs', 'Electrical', 'Medium', 0, 10, 3],
  ['DOC-04', 'Plant layout', 'Engineering – General', 'General', 'High', 5, 10, 8],
  ['DOC-05', 'Pile layout and foundation design', 'Engineering – Civil', 'Civil', 'High', 8, 10, 8],
  ['DOC-06', 'MMS design calculation and drawings', 'Engineering – Mechanical', 'Mechanical', 'High', 8, 15, 8],
  ['DOC-07', 'Control room drawings', 'Engineering – Civil', 'Civil', 'Medium', 15, 12, 4],
  ['DOC-08', 'Drainage and road layout', 'Engineering – Civil', 'Civil', 'Medium', 20, 10, 3],
  ['DOC-09', 'Single line diagram (SLD)', 'Engineering – Electrical', 'Electrical', 'High', 5, 12, 9],
  ['DOC-10', 'DC string and cable schedule', 'Engineering – Electrical', 'Electrical', 'High', 15, 12, 6],
  ['DOC-11', 'Earthing and LA layout', 'Engineering – Electrical', 'Electrical', 'Medium', 18, 10, 5],
  ['DOC-12', 'Cable trench layout', 'Engineering – Electrical', 'Electrical', 'Medium', 18, 10, 4],
  ['DOC-13', 'Equipment layout and GA drawings', 'Engineering – Electrical', 'Electrical', 'Medium', 20, 12, 5],
  ['DOC-14', 'SCADA architecture', 'Engineering – Electrical', 'Electrical', 'Low', 30, 10, 3],
  ['DOC-15', 'CEIG drawing set', 'Approvals', 'Electrical', 'High', 25, 10, 6],
  ['DOC-16', 'Quality assurance plan (QAP)', 'Quality', 'General', 'High', 5, 10, 5],
  ['DOC-17', 'Method statements', 'Quality', 'General', 'Medium', 10, 15, 4],
  ['DOC-18', 'Inspection and test plan (ITP)', 'Quality', 'General', 'Medium', 15, 10, 3],
  ['DOC-19', 'As-built drawings', 'Handover', 'General', 'Medium', 110, 15, 5],
  ['DOC-20', 'O&M manual and handover dossier', 'Handover', 'General', 'Low', 115, 12, 4],
];

function buildExecution() {
  const items = [];
  for (const phase of EXECUTION_PHASES) {
    const rows = EXEC_ROWS[phase.code];
    const weights = spread(phase.weight, rows.map((r) => r[6]));
    rows.forEach((r, i) => {
      const [name, discipline, unit, qty, offset, duration, , scales, approval] = r;
      items.push({
        code: `EXE-${phase.code}${String(i + 1).padStart(2, '0')}`,
        section: 'execution',
        phase: phase.code,
        name,
        discipline,
        unit,
        quantity: qty,
        offset,
        duration,
        weight: weights[i],
        scales,
        progressMethod: phase.isApprovals ? 'status' : unit === 'Job' || unit === 'Lot' || unit === 'Set' ? 'status' : 'quantity',
        approval: approval ?? null,
      });
    });
  }
  return items;
}

function buildProcurement() {
  const weights = spread(100, PROC_ROWS.map((r) => r[7]));
  return PROC_ROWS.map((r, i) => {
    const [code, name, group, unit, qty, offset, duration, , scales, poType] = r;
    return {
      code,
      section: 'procurement',
      group,
      name,
      discipline: group === 'General' ? 'General' : group,
      unit,
      quantity: qty,
      offset,
      duration,
      weight: weights[i],
      scales,
      progressMethod: 'status',
      poType,
    };
  });
}

function buildDocumentation() {
  const weights = spread(100, DOC_ROWS.map((r) => r[7]));
  return DOC_ROWS.map((r, i) => {
    const [code, name, group, discipline, priority, offset, duration] = r;
    return {
      code,
      section: 'documentation',
      group,
      name,
      discipline,
      priority,
      unit: 'Doc',
      quantity: 1,
      offset,
      duration,
      weight: weights[i],
      scales: false,
      progressMethod: 'status',
    };
  });
}

export const LIBRARY = {
  execution: buildExecution(),
  procurement: buildProcurement(),
  documentation: buildDocumentation(),
};

export const LIBRARY_BY_CODE = Object.fromEntries(
  [...LIBRARY.execution, ...LIBRARY.procurement, ...LIBRARY.documentation].map((a) => [a.code, a]),
);

// Common infrastructure (PSS, GSS, transmission line) uses its own short list.
export const COMMON_LIBRARY = {
  execution: [
    { code: 'COM-E01', name: 'PSS civil works', phase: 'A', discipline: 'Civil', unit: 'Job', quantity: 1, offset: 0, duration: 45, weight: 20, progressMethod: 'status' },
    { code: 'COM-E02', name: 'PSS equipment erection', phase: 'B', discipline: 'Electrical', unit: 'Job', quantity: 1, offset: 40, duration: 30, weight: 25, progressMethod: 'status' },
    { code: 'COM-E03', name: 'Transmission line tower foundations', phase: 'A', discipline: 'Civil', unit: 'Nos', quantity: 24, offset: 10, duration: 40, weight: 15, progressMethod: 'quantity' },
    { code: 'COM-E04', name: 'Tower erection', phase: 'B', discipline: 'Mechanical', unit: 'Nos', quantity: 24, offset: 45, duration: 30, weight: 15, progressMethod: 'quantity' },
    { code: 'COM-E05', name: 'Conductor stringing', phase: 'B', discipline: 'Electrical', unit: 'km', quantity: 6, offset: 70, duration: 20, weight: 15, progressMethod: 'quantity' },
    { code: 'COM-E06', name: 'GSS bay extension and testing', phase: 'C', discipline: 'T&C', unit: 'Job', quantity: 1, offset: 90, duration: 20, weight: 10, progressMethod: 'status' },
  ],
  phases: [
    { code: 'A', name: 'Civil and foundations' },
    { code: 'B', name: 'Erection and stringing' },
    { code: 'C', name: 'Testing and charging' },
  ],
  procurement: [
    { code: 'COM-P01', name: 'Power transformer', group: 'Electrical', discipline: 'Electrical', unit: 'Nos', quantity: 1, offset: 0, duration: 75, weight: 40, progressMethod: 'status', poType: 'Supply' },
    { code: 'COM-P02', name: 'Switchyard equipment', group: 'Electrical', discipline: 'Electrical', unit: 'Set', quantity: 1, offset: 5, duration: 60, weight: 30, progressMethod: 'status', poType: 'Supply' },
    { code: 'COM-P03', name: 'Tower steel and conductor', group: 'Mechanical', discipline: 'Mechanical', unit: 'MT', quantity: 85, offset: 10, duration: 45, weight: 30, progressMethod: 'status', poType: 'Supply' },
  ],
  documentation: [
    { code: 'COM-D01', name: 'PSS layout and SLD', group: 'Engineering – Electrical', discipline: 'Electrical', priority: 'High', unit: 'Doc', quantity: 1, offset: 0, duration: 15, weight: 40, progressMethod: 'status' },
    { code: 'COM-D02', name: 'Transmission line route survey', group: 'Basic inputs', discipline: 'Civil', priority: 'High', unit: 'Doc', quantity: 1, offset: 0, duration: 20, weight: 35, progressMethod: 'status' },
    { code: 'COM-D03', name: 'Tower schedule and profile', group: 'Engineering – Civil', discipline: 'Civil', priority: 'Medium', unit: 'Doc', quantity: 1, offset: 15, duration: 15, weight: 25, progressMethod: 'status' },
  ],
};
