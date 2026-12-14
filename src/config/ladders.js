// Configurable ladders and enums. Each step carries the % that feeds progress.

export const SECTIONS = [
  { key: 'documentation', label: 'Documentation', short: 'Docs', defaultWeight: 5 },
  { key: 'procurement', label: 'Procurement', short: 'Procurement', defaultWeight: 30 },
  { key: 'execution', label: 'Execution', short: 'Execution', defaultWeight: 65 },
];
export const SECTION_LABEL = Object.fromEntries(SECTIONS.map((s) => [s.key, s.label]));

export const DISCIPLINES = ['Civil', 'Mechanical', 'Electrical', 'T&C', 'General'];

export const SCOPE_OWNERS = [
  { key: 'our', label: 'Our scope' },
  { key: 'client', label: 'Client scope' },
  { key: 'third', label: 'Third-party scope' },
];
export const SCOPE_LABEL = Object.fromEntries(SCOPE_OWNERS.map((s) => [s.key, s.label]));

export const UNITS = ['Nos', 'm', 'km', 'Acre', 'MT', 'Cum', 'Sqm', 'Set', 'Lot', 'Doc', 'Job', 'MW'];

export const PROGRESS_METHODS = [
  { key: 'quantity', label: 'Quantity' },
  { key: 'status', label: 'Status' },
  { key: 'manual', label: 'Manual %' },
];

// Execution status ladder. "Binary becomes a two-state status" (spec §2, #11)
export const EXECUTION_STATUS = [
  { key: 'not_started', label: 'Not started', pct: 0 },
  { key: 'in_progress', label: 'In progress', pct: 50 },
  { key: 'done', label: 'Done', pct: 100 },
];

// Documentation status ladder (spec §12)
export const DOC_STATUS = [
  { key: 'not_started', label: 'Not Started', pct: 0 },
  { key: 'in_progress', label: 'In Progress', pct: 40 },
  { key: 'submitted', label: 'Submitted', pct: 70 },
  { key: 'under_review', label: 'Under Review', pct: 80 },
  { key: 'resubmit', label: 'Resubmit', pct: 60 },
  { key: 'approved_comments', label: 'Approved with Comments', pct: 90 },
  { key: 'approved', label: 'Approved', pct: 100 },
  { key: 'na', label: 'Not Applicable', pct: null },
];

// Procurement stage ladder (spec §11). % per stage is open item #1 – these
// are indicative defaults until the product owner sets them.
export const PROC_STAGES = [
  { n: 1, key: 'rfq_awaited', label: 'RFQ awaited from Design', owner: 'kam_design', pct: 0 },
  { n: 2, key: 'rfq_approval', label: 'RFQ approval pending', owner: 'kam_design', pct: 5 },
  { n: 3, key: 'rfq_forward', label: 'RFQ to be forwarded to Procurement', owner: 'kam_design', pct: 10 },
  { n: 4, key: 'evaluation', label: 'Evaluation and vendor finalisation', owner: 'procurement_eval', pct: 20 },
  { n: 5, key: 'po_issue', label: 'PO / WO to be issued', owner: 'procurement_po', pct: 30 },
  { n: 6, key: 'po_placed', label: 'PO placed, awaiting delivery', owner: 'project_manager', pct: 40 },
  { n: 7, key: 'grn_pending', label: 'Delivered, inspection / GRN pending', owner: 'qaqc_engineer', pct: 80 },
  { n: 8, key: 'payment_pending', label: 'GRN done, payment pending', owner: 'accounts', pct: 90 },
  { n: 9, key: 'closed', label: 'Closed', owner: null, pct: 100 },
];

export const PO_TYPES = ['Supply', 'Service', 'SITC', 'Logistics'];

// Statutory approvals (spec §6)
export const APPROVAL_STATUS = [
  { key: 'not_applied', label: 'Not applied', pct: 0 },
  { key: 'applied', label: 'Applied', pct: 40 },
  { key: 'under_query', label: 'Under query', pct: 60 },
  { key: 'approved', label: 'Approved', pct: 100 },
];

export function ladderPct(ladder, key) {
  return ladder.find((s) => s.key === key)?.pct ?? 0;
}
