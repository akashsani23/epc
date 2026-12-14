import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CalendarRange, ChevronsDownUp, ChevronsUpDown, History, Lock, Plus, Scale, Search, ShieldCheck, Wand2 } from 'lucide-react';
import { useStore } from '../../store/store';
import { useProject } from '../../store/selectors';
import { DISCIPLINES, SECTIONS } from '../../config/ladders';
import { baselineChecks, sectionWeightTotal, sectionWeightsTotal, weightState } from '../../lib/validation';
import { fmtDate } from '../../lib/dates';
import { cx, round1, spread } from '../../lib/util';
import { PageHeader } from '../../components/PageHeader';
import { BaselineChip, Button, Card, Input, Modal, Segmented, Select, Tabs } from '../../components/ui';
import NotFound from '../NotFound';
import ActivityGrid from './ActivityGrid';
import ActivityDrawer from './ActivityDrawer';
import ApprovalsTab, { approvalAlert } from './ApprovalsTab';
import ChangeRequestModal from './ChangeRequestModal';
import SectionWeightsModal from './SectionWeightsModal';
import { AddFromLibraryModal, CustomActivityModal } from './AddActivityModals';
import { BaselineModal, HistoryDrawer } from './BaselinePanels';

const DOC_GROUP_ORDER = ['Basic inputs', 'Engineering – General', 'Engineering – Civil', 'Engineering – Mechanical', 'Engineering – Electrical', 'Approvals', 'Quality', 'Handover'];
const PROC_GROUP_ORDER = ['Civil', 'Mechanical', 'Electrical', 'General'];

function groupsFor(site, section, acts) {
  if (section === 'execution') {
    return site.phases.map((p) => ({ key: p.code, label: `${p.code}. ${p.name}`, isApprovals: p.isApprovals }));
  }
  const order = section === 'documentation' ? DOC_GROUP_ORDER : PROC_GROUP_ORDER;
  const present = [...new Set(acts.map((a) => a.group).filter(Boolean))];
  const keys = [...order, ...present.filter((g) => !order.includes(g))];
  return keys.map((k) => ({ key: k, label: k }));
}

function TotalChip({ total }) {
  const st = weightState(total);
  return (
    <span
      role="status"
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums',
        st === 'ok' ? 'bg-good-soft text-good' : st === 'over' ? 'bg-bad-soft text-bad' : 'bg-warn-soft text-warn',
      )}
    >
      Total {total.toFixed(1)}%{st === 'under' && <span className="font-medium">· {round1(100 - total)}% unallocated</span>}
      {st === 'over' && <span className="font-medium">· over by {round1(total - 100)}%</span>}
    </span>
  );
}

export default function SiteSetup() {
  const { projectId, siteId } = useParams();
  const [params, setParams] = useSearchParams();
  const { act, state } = useStore();
  const { project, sites, activitiesBySite } = useProject(projectId);
  const site = sites.find((s) => s.id === siteId);

  const tab = params.get('tab') ?? 'execution';
  const setTab = (t) => setParams({ tab: t }, { replace: true });

  const [filters, setFilters] = useState({ group: '', discipline: '', scope: '', q: '' });
  const [collapsedBy, setCollapsedBy] = useState({});
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState(null); // 'weights' | 'library' | 'custom' | 'baseline' | 'history' | 'helper'
  const [crQueue, setCrQueue] = useState([]);

  const all = useMemo(() => activitiesBySite.get(siteId) ?? [], [activitiesBySite, siteId]);
  const deps = useMemo(() => state.dependencies.filter((d) => d.siteId === siteId), [state.dependencies, siteId]);

  if (!project || !site) return <NotFound />;

  const locked = site.baselineState === 'baseline';
  // ?act=<id> opens that activity, so other pages can link straight to it.
  const linked = params.get('act');
  const openAct = open ?? (linked ? all.find((a) => a.id === linked) ?? null : null);
  const closeOpen = () => {
    setOpen(null);
    if (linked) setParams({ tab }, { replace: true });
  };
  const editable = true;
  const section = tab === 'approvals' ? 'execution' : tab;
  const inSection = all.filter((a) => a.section === section);
  const groups = groupsFor(site, section, inSection);
  const collapsed = collapsedBy[section] ?? new Set(section === 'execution' ? groups.slice(2).map((g) => g.key) : []);
  const toggle = (k) => {
    const n = new Set(collapsed);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    setCollapsedBy({ ...collapsedBy, [section]: n });
  };

  const needle = filters.q.trim().toLowerCase();
  const isFiltered = !!(filters.group || filters.discipline || filters.scope || needle);
  const rows = inSection.filter(
    (a) =>
      (!filters.group || (section === 'execution' ? a.phase : a.group) === filters.group) &&
      (!filters.discipline || a.discipline === filters.discipline) &&
      (!filters.scope || (filters.scope === 'our' ? a.scopeOwner === 'our' : a.scopeOwner !== 'our')) &&
      (!needle || `${a.code} ${a.name}`.toLowerCase().includes(needle)),
  );
  const total = sectionWeightTotal(inSection);
  const checks = baselineChecks(site, all, deps);
  const swTotal = sectionWeightsTotal(site);

  const nextOrder = (lib) => {
    const g = section === 'execution' ? lib.phase : lib.group;
    const same = inSection.filter((a) => (section === 'execution' ? a.phase : a.group) === g);
    return (same.length ? Math.max(...same.map((a) => a.order)) : inSection.length ? Math.max(...inSection.map((a) => a.order)) : 0) + 1000;
  };

  const addActivities = (list) => {
    if (locked) setCrQueue((q) => [...q, ...list.map((a) => ({ kind: 'add', payload: a }))]);
    else list.forEach((a) => act('activity/add', { activity: a }));
  };

  const distribute = (mode) => {
    const pool = inSection.filter((a) => a.scopeOwner === 'our');
    const w = spread(100, pool.map((a) => (mode === 'duration' ? Math.max(1, Number(a.duration) || 0) : 1)));
    act('activity/weights', { updates: pool.map((a, i) => ({ id: a.id, weight: w[i] })) });
    setModal(null);
  };

  const sectionTabs = SECTIONS.map((s) => {
    const t = sectionWeightTotal(all.filter((a) => a.section === s.key));
    const st = weightState(t);
    return { key: s.key, label: s.label, badge: `${t.toFixed(0)}%`, badgeTone: st === 'ok' ? 'good' : 'bad' };
  });
  const alerts = all.filter((a) => a.approval).map((a) => approvalAlert(site, a)).filter((x) => x.tone === 'bad' || x.tone === 'warn').length;
  const tabs = [...sectionTabs, { key: 'approvals', label: 'Statutory approvals', badge: alerts || null, badgeTone: 'bad' }];
  const crTarget = crQueue[0];

  return (
    <div>
      <PageHeader
        crumbs={[
          { label: 'Projects', to: '/projects' },
          { label: project.name, to: `/p/${projectId}` },
          { label: `${site.name} setup` },
        ]}
        title={`${site.name} setup`}
        meta={<BaselineChip site={site} />}
        actions={
          <>
            <Link to={`/p/${projectId}/plan?site=${site.id}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-2 bg-white px-3.5 text-sm font-medium hover:border-ink-3">
              <CalendarRange size={16} /> Plan view
            </Link>
            <Button icon={History} onClick={() => setModal('history')}>
              {locked ? `History · R${site.revision}` : 'History'}
            </Button>
            {!locked && (
              <Button variant="primary" onClick={() => setModal('baseline')} title={checks.canBaseline ? undefined : `${checks.errors} checks open`}>
                Set baseline
                {!checks.canBaseline && <span className="rounded-full bg-white/20 px-1.5 text-[11px]">{checks.errors}</span>}
              </Button>
            )}
          </>
        }
      >
        <span className="code">{site.code}</span> ·{' '}
        {site.kind === 'common' ? 'Common unit, no capacity' : `${site.acMW} MW AC, ${site.dcMWp} MWp DC`} · Day 0 is {fmtDate(site.planStart)} · Target COD {fmtDate(site.targetCod)}
      </PageHeader>

      {locked && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-brand/20 bg-brand-tint px-4 py-2.5 text-[13px] text-brand-700">
          <Lock size={15} />
          <span>
            Planning fields are locked by the baseline. Click a locked value to request a change; it goes to Change requests with your note. Names, responsible people and remarks stay editable.
          </span>
        </div>
      )}

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'approvals' ? (
        <Card className="mt-4 overflow-hidden">
          <ApprovalsTab site={site} activities={all} editable />
        </Card>
      ) : (
        <>
          <div className="my-4 flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-3" />
              <Input aria-label="Search activities" className="h-8 w-52 pl-8 text-[13px]" placeholder="Search code or name" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
            </div>
            <Select aria-label="Filter by group" className="h-8 w-auto text-[13px]" value={filters.group} onChange={(e) => setFilters({ ...filters, group: e.target.value })}>
              <option value="">{section === 'execution' ? 'Phase: all' : 'Group: all'}</option>
              {groups.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </Select>
            <Select aria-label="Filter by discipline" className="h-8 w-auto text-[13px]" value={filters.discipline} onChange={(e) => setFilters({ ...filters, discipline: e.target.value })}>
              <option value="">Discipline: all</option>
              {DISCIPLINES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
            <Select aria-label="Filter by scope" className="h-8 w-auto text-[13px]" value={filters.scope} onChange={(e) => setFilters({ ...filters, scope: e.target.value })}>
              <option value="">Scope: all</option>
              <option value="our">Our scope</option>
              <option value="ext">Client and third-party</option>
            </Select>
            {isFiltered && (
              <Button size="sm" variant="ghost" onClick={() => setFilters({ group: '', discipline: '', scope: '', q: '' })}>
                Clear
              </Button>
            )}
            <Button size="sm" variant="ghost" icon={collapsed.size ? ChevronsUpDown : ChevronsDownUp} onClick={() => setCollapsedBy({ ...collapsedBy, [section]: collapsed.size ? new Set() : new Set(groups.map((g) => g.key)) })}>
              {collapsed.size ? 'Expand all' : 'Collapse all'}
            </Button>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => editable && !locked && setModal('weights')}
                className={cx('flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-ink-2', editable && !locked && 'hover:bg-ink/5 hover:text-ink')}
                title={editable && !locked ? 'Edit section weights' : 'Section weights'}
              >
                <Scale size={13} />
                Sections: Docs {site.sectionWeights.documentation} · Proc {site.sectionWeights.procurement} · Exec {site.sectionWeights.execution}
                {Math.abs(swTotal - 100) > 0.05 && <span className="font-semibold text-bad">= {swTotal}%</span>}
              </button>
              <TotalChip total={total} />
              {editable && !locked && (
                <Button size="sm" icon={Wand2} onClick={() => setModal('helper')}>
                  Distribute
                </Button>
              )}
            </div>
          </div>

          <Card className="overflow-hidden">
            <ActivityGrid
              site={site}
              section={section}
              rows={rows}
              allInSection={inSection}
              groups={groups}
              editable={editable}
              locked={locked}
              collapsed={isFiltered ? new Set() : collapsed}
              onToggle={toggle}
              filtered={isFiltered}
              onOpen={setOpen}
              onRequest={(r) => setCrQueue((q) => [...q, r])}
            />
            {rows.length === 0 && <p className="px-4 py-10 text-center text-[13px] text-ink-3">No activities match these filters.</p>}
            <div className="flex items-center justify-between gap-3 border-t border-line bg-panel px-4 py-2.5 text-[13px]">
              {editable ? (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" icon={Plus} className="text-brand" onClick={() => setModal('library')}>
                    {locked ? 'Request from library' : 'Add from library'}
                  </Button>
                  <Button size="sm" variant="ghost" icon={Plus} onClick={() => setModal('custom')}>
                    {locked ? 'Request custom activity' : 'Custom activity'}
                  </Button>
                </div>
              ) : (
                <span />
              )}
              <span className="text-ink-2">
                {inSection.length} {section === 'documentation' ? 'documents' : section === 'procurement' ? 'items' : 'activities'} · {inSection.filter((a) => a.scopeOwner !== 'our').length} outside our scope · section total{' '}
                <span className={cx('font-semibold tabular-nums', weightState(total) === 'ok' ? 'text-good' : 'text-bad')}>{total.toFixed(1)}%</span>
              </span>
            </div>
          </Card>

          <ul className="mt-4 grid grid-cols-3 gap-x-8 gap-y-2 text-xs text-ink-2">
            {[
              'Start = day 0 + offset. Finish = start + days − 1. Calendar days, counted inclusively; 0 days is a milestone.',
              'Weights are absolute % of the section. Above 100% is blocked; below 100% is warned. Phase subtotals are calculated.',
              'Client and third-party items carry weight 0 but keep dates, status and dependencies.',
              'Drag the handle to reorder inside a phase, or focus it and use the arrow keys.',
              'Pick the responsible person on each row. Add people from the People page.',
              'Edits here affect only this site. The library itself is unchanged.',
            ].map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-[5px] size-1 shrink-0 rounded-full bg-ink-3" />
                {t}
              </li>
            ))}
          </ul>
        </>
      )}

      {openAct && (
        <ActivityDrawer
          site={site}
          activity={all.find((a) => a.id === openAct.id) ?? openAct}
          groups={groups}
          editable={editable}
          locked={locked}
          onRequest={(r) => {
            closeOpen();
            setCrQueue((q) => [...q, r]);
          }}
          onClose={closeOpen}
        />
      )}

      {crTarget && (
        <ChangeRequestModal
          key={crQueue.length}
          site={site}
          activity={crTarget.activity}
          field={crTarget.field}
          kind={crTarget.kind}
          payload={crTarget.payload}
          onClose={() => setCrQueue((q) => q.slice(1))}
        />
      )}

      {modal === 'weights' && <SectionWeightsModal site={site} onClose={() => setModal(null)} />}
      {modal === 'library' && <AddFromLibraryModal site={site} section={section} activities={inSection} groups={groups} nextOrder={nextOrder} onAdd={addActivities} onClose={() => setModal(null)} />}
      {modal === 'custom' && <CustomActivityModal site={site} section={section} activities={inSection} groups={groups} nextOrder={nextOrder} onAdd={addActivities} onClose={() => setModal(null)} />}
      {modal === 'baseline' && <BaselineModal site={site} activities={all} deps={deps} onClose={() => setModal(null)} />}
      {modal === 'history' && <HistoryDrawer site={site} activities={all} deps={deps} onClose={() => setModal(null)} />}
      {modal === 'helper' && <DistributeModal onPick={distribute} onClose={() => setModal(null)} count={inSection.filter((a) => a.scopeOwner === 'our').length} />}
    </div>
  );
}

function DistributeModal({ onPick, onClose, count }) {
  const [mode, setMode] = useState('equal');
  return (
    <Modal
      open
      onClose={onClose}
      title="Distribute weights"
      sub={`A starting point for the ${count} in-scope activities in this section. It replaces their current weights.`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => onPick(mode)}>
            Apply
          </Button>
        </>
      }
    >
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { key: 'equal', label: 'Equally' },
          { key: 'duration', label: 'By duration' },
        ]}
      />
      <p className="mt-3 text-[13px] text-ink-2">
        {mode === 'equal'
          ? 'Every in-scope activity gets the same share; the total comes to exactly 100%.'
          : 'Longer activities get a bigger share, in proportion to their days. Milestones get the minimum 0.1%.'}
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
        <ShieldCheck size={13} /> Distribution by cost budget becomes available once PO values are entered in Procurement.
      </p>
    </Modal>
  );
}
