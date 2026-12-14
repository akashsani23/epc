import { useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileWarning,
  GitPullRequestArrow,
  Pencil,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Truck,
  UserX,
} from 'lucide-react';
import { useStore } from '../../store/store';
import { buildProgressCtx, personName, useProject } from '../../store/selectors';
import { baselineChecks, capacityCheck } from '../../lib/validation';
import { buildDashboard, sCurve } from '../../lib/dashboard';
import { PROC_STAGES, SECTIONS, SECTION_LABEL } from '../../config/ladders';
import { fmtDate, fmtDateTime, todayISO } from '../../lib/dates';
import { cx, fmtNum } from '../../lib/util';
import { PageHeader } from '../../components/PageHeader';
import { BaselineChip, Button, Card, CardHeader, Chip, Drawer, Segmented } from '../../components/ui';
import { ProjectForm, SiteForm } from '../project/ProjectForms';
import { approvalAlert } from '../site/ApprovalsTab';
import NotFound from '../NotFound';
import SCurve from './SCurve';

const pct = (v, d = 1) => (v == null ? '—' : `${Number(v).toFixed(d)}%`);

function actLink(projectId, a) {
  const tab = a.approval ? 'approvals' : a.section;
  return `/p/${projectId}/sites/${a.siteId}?tab=${tab}&act=${a.id}`;
}

function variance(actual, planned) {
  const gap = planned - actual;
  if (gap > 10) return { tone: 'bad', icon: TrendingDown, label: `${gap.toFixed(1)} pts behind plan` };
  if (gap > 2) return { tone: 'warn', icon: TrendingDown, label: `${gap.toFixed(1)} pts behind plan` };
  if (gap < -2) return { tone: 'good', icon: TrendingUp, label: `${Math.abs(gap).toFixed(1)} pts ahead of plan` };
  return { tone: 'good', icon: CheckCircle2, label: 'On plan' };
}

const TONE_TEXT = { bad: 'text-bad', warn: 'text-warn', good: 'text-good', neutral: 'text-ink-2' };
const TONE_BG = { bad: 'bg-bad-soft', warn: 'bg-warn-soft', good: 'bg-good-soft', neutral: 'bg-ink/[0.05]' };

/* ------------------------------------------------------------ small parts */

/** Thin bullet: actual fill on a track, plan as a tick. */
function Bullet({ actual, planned, className, thin }) {
  return (
    <div className={cx('relative rounded-full bg-viz-1/25', thin ? 'h-1' : 'h-2', className)}>
      <div className="h-full rounded-full bg-viz-actual transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, actual))}%` }} />
      {planned != null && <div className={cx('absolute w-[2px] rounded-full bg-viz-plan', thin ? '-top-[3px] h-[10px]' : '-top-[3px] h-[14px]')} style={{ left: `calc(${Math.min(100, Math.max(0, planned))}% - 1px)` }} aria-hidden />}
    </div>
  );
}

function LegendKey({ color, children, line }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
      <span className={cx(line ? 'h-0.5 w-3.5 rounded' : 'size-2.5 rounded-[3px]')} style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

function Tile({ icon: Icon, label, value, note, tone = 'neutral', onClick, to }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-2">{label}</span>
        <span className={cx('grid size-7 place-items-center rounded-lg', value ? TONE_BG[tone] : 'bg-ink/[0.04]', value ? TONE_TEXT[tone] : 'text-ink-3')}>
          <Icon size={15} aria-hidden />
        </span>
      </div>
      <div className={cx('mt-1 text-[26px] leading-tight font-semibold tracking-[-0.02em]', value ? 'text-ink' : 'text-ink-3')}>{value}</div>
      <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-3">
        <span className="truncate">{note}</span>
        <ArrowRight size={12} className="ml-auto shrink-0 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
      </div>
    </>
  );
  const cls = 'group block rounded-xl border border-line bg-white px-4 py-3.5 text-left shadow-card transition-[border-color,box-shadow] hover:border-line-2 hover:shadow-[0_2px_8px_rgb(27_31_35/0.08)]';
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

function ItemRow({ projectId, x, right, sub }) {
  return (
    <Link to={actLink(projectId, x.a)} className="group flex items-start gap-3 border-b border-line py-2.5 text-[13px] last:border-0 hover:bg-brand-tint/50 -mx-2 px-2 rounded-md">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">
          <span className="code mr-1.5 text-ink-3">{x.a.code}</span>
          {x.a.name}
        </div>
        <div className="truncate text-xs text-ink-3">
          <span className="code">{x.site.code}</span> · {sub}
        </div>
      </div>
      <div className="shrink-0 text-right text-xs">{right}</div>
      <ArrowUpRight size={14} className="mt-0.5 shrink-0 text-ink-3 opacity-0 group-hover:opacity-100" aria-hidden />
    </Link>
  );
}

/* --------------------------------------------------------------- sections */

function SitePanel({ d, projectId, filter, setFilter, onEdit }) {
  return (
    <Card className="flex flex-col">
      <CardHeader title="By site" sub="Select a site to scope the whole page." />
      <div className="flex-1 px-3 pb-3">
        {filter.site !== 'all' && (
          <button type="button" onClick={() => setFilter({ site: 'all' })} className="mb-1 ml-2 text-xs font-medium text-brand hover:underline">
            ← All sites
          </button>
        )}
        {d.allRows.map((r) => {
          const on = filter.site === r.site.id;
          const v = variance(r.actual, r.planned);
          return (
            <div key={r.site.id} className={cx('rounded-lg px-2 py-2.5', on ? 'bg-brand-tint ring-1 ring-brand/20' : 'hover:bg-panel')}>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setFilter({ site: on ? 'all' : r.site.id })} aria-pressed={on} className="min-w-0 flex-1 text-left">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold">
                      <span className="code mr-1.5 font-normal text-ink-3">{r.site.code}</span>
                      {r.site.name}
                    </span>
                    <span className="text-[13px] font-semibold tabular-nums">{pct(r.actual)}</span>
                  </div>
                  <Bullet actual={r.actual} planned={r.planned} className="mt-1.5" />
                  <div className="mt-1 flex items-center justify-between text-[11px] text-ink-3">
                    <span className={cx('inline-flex items-center gap-1', TONE_TEXT[v.tone])}>
                      <v.icon size={11} aria-hidden /> {v.label}
                    </span>
                    <span className="tabular-nums">plan {pct(r.planned)}</span>
                  </div>
                </button>
                <button type="button" onClick={() => onEdit(r.site)} title={`Edit ${r.site.name}`} aria-label={`Edit ${r.site.name}`} className="grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-white hover:text-brand">
                  <Pencil size={13} />
                </button>
                <Link to={`/p/${projectId}/sites/${r.site.id}`} title={`Open ${r.site.name} setup`} aria-label={`Open ${r.site.name} setup`} className="grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-white hover:text-brand">
                  <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px]">
                <BaselineChip site={r.site} />
                {r.site.baselineState !== 'baseline' &&
                  (d.checks[r.site.id]?.canBaseline ? (
                    <span className="inline-flex items-center gap-1 text-good">
                      <CheckCircle2 size={11} /> Ready to baseline
                    </span>
                  ) : (
                    <Link to={`/p/${projectId}/sites/${r.site.id}`} className="text-warn hover:underline">
                      {d.checks[r.site.id]?.errors} check{d.checks[r.site.id]?.errors === 1 ? '' : 's'} open
                    </Link>
                  ))}
                <span className="ml-auto text-ink-3">COD {fmtDate(r.site.targetCod, { year: false })}</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {SECTIONS.map((s) => {
                  const sec = r.sections[s.key];
                  const sel = filter.section === s.key;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setFilter({ site: r.site.id, section: sel && on ? 'all' : s.key })}
                      className={cx('rounded-md px-1.5 py-1 text-left transition-colors', sel ? 'bg-white ring-1 ring-line-2' : 'hover:bg-white')}
                      title={`${s.label}: actual ${pct(sec.actual)}, plan ${pct(sec.planned)}`}
                    >
                      <div className="flex items-baseline justify-between text-[10px] text-ink-3">
                        <span>{s.short}</span>
                        <span className="font-medium text-ink-2 tabular-nums">{pct(sec.actual, 0)}</span>
                      </div>
                      <Bullet actual={sec.actual} planned={sec.planned} thin className="mt-1.5" />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function ProcPipeline({ d, onOpen }) {
  const byStage = PROC_STAGES.map((s) => ({ ...s, items: d.proc.filter((x) => x.stage.n === s.n) }));
  const max = Math.max(1, ...byStage.map((s) => s.items.length));
  const late = d.proc.filter((x) => x.lateDelivery);
  return (
    <Card>
      <CardHeader
        title="Procurement pipeline"
        sub={`${d.proc.length} items by stage. The stage comes from the dates entered, not a picked status.`}
        action={
          late.length > 0 && (
            <button type="button" onClick={() => onOpen({ title: 'Late deliveries', sub: 'Required delivery date has passed and the full quantity is not received.', items: late, kind: 'proc' })} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-bad-soft px-2.5 py-1 text-xs font-medium text-bad hover:ring-1 hover:ring-bad/30">
              <Truck size={12} /> {late.length} late
            </button>
          )
        }
      />
      <div className="px-5 pb-4">
        <div className="max-w-[640px]">
        {byStage.map((s) => {
          const n = s.items.length;
          return (
            <button
              key={s.n}
              type="button"
              disabled={!n}
              onClick={() => onOpen({ title: s.label, sub: `Stage ${s.n} of 9 · counts ${s.pct}% toward procurement progress.`, items: s.items, kind: 'proc' })}
              className="group grid w-full grid-cols-[minmax(0,190px)_1fr] items-center gap-3 rounded-md py-[5px] text-left enabled:hover:bg-panel disabled:cursor-default"
            >
              <span className={cx('truncate text-xs', n ? 'text-ink-2 group-hover:text-ink' : 'text-ink-3')}>
                <span className="mr-1.5 text-ink-3 tabular-nums">{s.n}</span>
                {s.label}
              </span>
              <span className="flex items-center gap-2">
                {n > 0 && <span className="h-3.5 rounded-r-[4px] bg-viz-actual transition-[filter] group-hover:brightness-110" style={{ width: `${(n / max) * 85}%`, minWidth: 4 }} />}
                <span className={cx('text-xs tabular-nums', n ? 'font-semibold text-ink' : 'text-ink-3')}>{n}</span>
              </span>
            </button>
          );
        })}
        </div>
      </div>
    </Card>
  );
}

const DOC_PARTS = [
  { key: 'not_started', label: 'Not started', color: 'var(--color-viz-1)', ink: '#0b1f21' },
  { key: 'under_way', label: 'In progress or in review', color: 'var(--color-viz-2)', ink: '#fff' },
  { key: 'approved', label: 'Approved', color: 'var(--color-viz-3)', ink: '#fff' },
  { key: 'resubmit', label: 'Resubmit', color: 'var(--color-bad)', ink: '#fff', icon: FileWarning },
];

function DocStatus({ d, onOpen }) {
  const live = d.docs.filter((x) => x.bucket !== 'na');
  const na = d.docs.length - live.length;
  const late = live.filter((x) => x.late);
  const parts = DOC_PARTS.map((p) => ({ ...p, items: live.filter((x) => x.bucket === p.key) }));
  const total = live.length || 1;
  return (
    <Card>
      <CardHeader title="Documents" sub={`${live.length} documents in the register${na ? `, ${na} not applicable` : ''}.`} />
      <div className="px-5 pb-4">
        <div className="flex h-7 gap-[2px]" role="img" aria-label={parts.map((p) => `${p.label} ${p.items.length}`).join(', ')}>
          {parts.map((p) =>
            p.items.length ? (
              <button
                key={p.key}
                type="button"
                onClick={() => onOpen({ title: `Documents: ${p.label.toLowerCase()}`, items: p.items, kind: 'doc' })}
                title={`${p.label}: ${p.items.length} (${Math.round((p.items.length / total) * 100)}%)`}
                className="flex h-full items-center rounded-[4px] px-2 text-[11px] font-semibold transition-[filter] hover:brightness-110"
                style={{ width: `${(p.items.length / total) * 100}%`, background: p.color, color: p.ink }}
              >
                {p.items.length / total > 0.07 ? p.items.length : ''}
              </button>
            ) : null,
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
          {parts.map((p) => (
            <span key={p.key} className="inline-flex items-center gap-1.5 text-xs text-ink-2">
              {p.icon ? <p.icon size={12} className="text-bad" aria-hidden /> : <span className="size-2.5 rounded-[3px]" style={{ background: p.color }} aria-hidden />}
              {p.label}
              <span className="font-semibold text-ink tabular-nums">{p.items.length}</span>
            </span>
          ))}
        </div>
        <button
          type="button"
          disabled={!late.length}
          onClick={() => onOpen({ title: 'Documents past their planned finish', sub: 'Not yet approved and the planned finish date has passed.', items: late, kind: 'doc' })}
          className="mt-4 flex w-full items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-left text-[13px] enabled:hover:border-line-2 enabled:hover:bg-panel disabled:cursor-default"
        >
          <Clock3 size={15} className={late.length ? 'text-warn' : 'text-ink-3'} aria-hidden />
          <span className="flex-1">
            <span className="font-semibold tabular-nums">{late.length}</span> past planned finish, not approved
          </span>
          {late.length > 0 && <ArrowRight size={14} className="text-ink-3" aria-hidden />}
        </button>
      </div>
    </Card>
  );
}

function PhaseBars({ d }) {
  return (
    <Card>
      <CardHeader title="Execution by phase" sub="Actual against today's plan, weighted by activity weight." action={<span className="flex shrink-0 gap-3"><LegendKey color="var(--color-viz-actual)">Actual</LegendKey><LegendKey color="var(--color-viz-plan)" line>Plan</LegendKey></span>} />
      <div className="px-5 pb-4">
        {d.phases.length === 0 && <p className="py-6 text-center text-[13px] text-ink-3">No execution activities in this view.</p>}
        {d.phases.map((p) => (
          <div key={p.name} className="grid grid-cols-[minmax(0,170px)_1fr_48px] items-center gap-3 py-[5px]" title={`${p.name}: actual ${pct(p.actual)}, plan ${pct(p.planned)}`}>
            <span className="truncate text-xs text-ink-2">{p.name}</span>
            <Bullet actual={p.actual} planned={p.planned} />
            <span className="text-right text-xs font-semibold tabular-nums">{pct(p.actual, 0)}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

const WATCH_TABS = [
  { key: 'behind', label: 'Behind plan' },
  { key: 'overdue', label: 'Past finish' },
  { key: 'due', label: 'Due in 14 days' },
  { key: 'external', label: 'Client and third-party' },
];

function WatchList({ d, projectId, state, tab, setTab, anchor }) {
  const [all, setAll] = useState(false);
  const rows = { behind: d.behind, overdue: d.overdue, due: d.due, external: d.external }[tab];
  const shown = all ? rows : rows.slice(0, 10);
  const person = (id) => state.people.find((p) => p.id === id)?.name;
  const opts = WATCH_TABS.map((t) => ({ key: t.key, label: `${t.label} · ${{ behind: d.behind, overdue: d.overdue, due: d.due, external: d.external }[t.key].length}` }));
  return (
    <Card ref={anchor} className="scroll-mt-20">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Watch-list</h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {tab === 'behind' && 'Sorted by effect on the headline figure: gap × weight × section and site share.'}
            {tab === 'overdue' && 'Planned finish has passed and the work is not complete.'}
            {tab === 'due' && 'Planned to finish in the next two weeks and not yet complete.'}
            {tab === 'external' && 'Work outside our scope that our plan still depends on.'}
          </p>
        </div>
        <Segmented size="sm" value={tab} onChange={(k) => { setTab(k); setAll(false); }} options={opts} />
      </div>
      <div className="grid grid-cols-[minmax(0,2.4fr)_70px_minmax(0,1fr)_96px_minmax(0,1.3fr)_22px] gap-3 border-y border-line bg-panel px-5 py-2 text-[11px] font-semibold tracking-wide text-ink-2 uppercase">
        <span>Activity</span>
        <span>Site</span>
        <span>{tab === 'external' ? 'Party' : 'Responsible'}</span>
        <span>Plan finish</span>
        <span>{tab === 'external' ? 'Progress' : 'Actual vs plan'}</span>
        <span />
      </div>
      {shown.length === 0 && <p className="px-5 py-10 text-center text-[13px] text-ink-3">Nothing here for this view.</p>}
      {shown.map((x) => (
        <Link key={x.a.id} to={actLink(projectId, x.a)} className="group grid grid-cols-[minmax(0,2.4fr)_70px_minmax(0,1fr)_96px_minmax(0,1.3fr)_22px] items-center gap-3 border-b border-line/70 px-5 py-2 text-[13px] last:border-0 hover:bg-brand-tint/50">
          <span className="min-w-0">
            <span className="block truncate font-medium">
              <span className="code mr-1.5 text-ink-3">{x.a.code}</span>
              {x.a.name}
            </span>
            <span className="block truncate text-[11px] text-ink-3">
              {SECTION_LABEL[x.a.section]} · {x.a.discipline}
            </span>
          </span>
          <span className="code text-ink-2">{x.site.code}</span>
          <span className={cx('truncate text-ink-2', tab !== 'external' && !x.a.ownerId && 'text-warn')}>{tab === 'external' ? x.a.externalParty || '—' : person(x.a.ownerId) ?? 'Unassigned'}</span>
          <span className={cx('text-xs tabular-nums', x.finish < todayISO() && (x.pct ?? 0) < 100 ? 'font-medium text-bad' : 'text-ink-2')}>{fmtDate(x.finish)}</span>
          <span className="flex items-center gap-2">
            <Bullet actual={x.pct ?? 0} planned={x.plan} className="flex-1" />
            <span className="w-[70px] text-right text-xs tabular-nums">
              <span className="font-semibold">{pct(x.pct, 0)}</span>
              <span className="text-ink-3"> / {pct(x.plan, 0)}</span>
            </span>
          </span>
          <ArrowUpRight size={14} className="text-ink-3 opacity-0 group-hover:opacity-100" aria-hidden />
        </Link>
      ))}
      {rows.length > 10 && (
        <button type="button" onClick={() => setAll(!all)} className="w-full border-t border-line bg-panel px-5 py-2.5 text-[13px] font-medium text-brand hover:bg-brand-tint">
          {all ? 'Show top 10' : `Show all ${rows.length}`}
        </button>
      )}
    </Card>
  );
}

function ListDrawer({ list, projectId, onClose }) {
  if (!list) return null;
  const right = (x) => {
    if (list.kind === 'proc') {
      return (
        <>
          <div className="font-medium text-ink tabular-nums">
            {fmtNum(x.received)} / {fmtNum(x.qty)} {x.a.unit}
          </div>
          <div className={cx(x.lateDelivery ? 'text-bad' : 'text-ink-3')}>{x.need ? `need by ${fmtDate(x.need, { year: false })}` : 'no delivery date'}</div>
        </>
      );
    }
    if (list.kind === 'approval') {
      return <div className={TONE_TEXT[x.alert.tone] ?? 'text-ink-2'}>{x.alert.label}</div>;
    }
    return (
      <>
        <div className="font-medium text-ink">{x.a.doc?.revision}</div>
        <div className={cx(x.late ? 'text-bad' : 'text-ink-3')}>due {fmtDate(x.finish, { year: false })}</div>
      </>
    );
  };
  const sub = (x) => (list.kind === 'proc' ? x.a.proc?.vendor || 'No vendor yet' : list.kind === 'approval' ? x.a.approval?.authority : x.a.doc?.number || x.a.group);
  return (
    <Drawer open onClose={onClose} title={list.title} sub={list.sub ?? `${list.items.length} item${list.items.length === 1 ? '' : 's'}`}>
      {list.items.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-ink-3">Nothing here.</p>
      ) : (
        list.items.map((x) => <ItemRow key={x.a.id} projectId={projectId} x={x} right={right(x)} sub={sub(x)} />)
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------- page */

export default function Dashboard() {
  const { projectId } = useParams();
  const { state } = useStore();
  const { project, sites, activitiesBySite } = useProject(projectId);
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState(null);
  const [watchTab, setWatchTab] = useState('behind');
  const [showTable, setShowTable] = useState(false);
  const [editSite, setEditSite] = useState(null);
  const [editProject, setEditProject] = useState(false);
  const watchRef = useRef(null);
  const today = todayISO();

  const filter = {
    site: sites.some((s) => s.id === params.get('site')) ? params.get('site') : 'all',
    section: SECTIONS.some((s) => s.key === params.get('section')) ? params.get('section') : 'all',
  };
  const setFilter = (next) => {
    const f = { ...filter, ...next };
    const p = {};
    if (f.site !== 'all') p.site = f.site;
    if (f.section !== 'all') p.section = f.section;
    setParams(p, { replace: true });
  };

  const d = useMemo(() => {
    if (!project) return null;
    const ctx = buildProgressCtx(state);
    const out = buildDashboard({ state, project, allSites: sites, activitiesBySite, ctx, filter, today });
    out.curve = sCurve({ sites: out.sites, weights: out.weights, activitiesBySite, snapshots: state.progressSnapshots ?? [], section: filter.section, today, live: out.live });
    out.allRows = filter.site === 'all' ? out.siteRows : buildDashboard({ state, project, allSites: sites, activitiesBySite, ctx, filter: { ...filter, site: 'all' }, today }).siteRows;
    out.checks = Object.fromEntries(sites.map((s) => [s.id, baselineChecks(s, activitiesBySite.get(s.id) ?? [], state.dependencies.filter((x) => x.siteId === s.id))]));
    out.cap = capacityCheck(project, sites);
    out.feed = state.audit.filter((e) => e.projectId === projectId).slice(0, 6);
    out.approvalItems = out.approvals.map((x) => ({ ...x, alert: approvalAlert(x.site, x.a, today) })).filter((x) => x.alert.tone === 'bad' || x.alert.tone === 'warn');
    return out;
    // filter is derived from params; list its parts so memo follows them
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, project, projectId, sites, activitiesBySite, filter.site, filter.section, today]);

  if (!project) return <NotFound />;

  const v = variance(d.actual, d.planned);
  const scopeSites = d.sites.filter((s) => s.kind !== 'common');
  const lastCod = (scopeSites.length ? scopeSites : d.sites).map((s) => s.targetCod).filter(Boolean).sort().at(-1);
  const daysToCod = lastCod ? Math.round((Date.parse(lastCod) - Date.parse(today)) / 86400000) : null;
  const scopeLabel = `${filter.site === 'all' ? 'All sites' : d.siteById[filter.site]?.name}${filter.section === 'all' ? '' : ` · ${SECTION_LABEL[filter.section]}`}`;
  const lateDeliveries = d.proc.filter((x) => x.lateDelivery);
  const docAction = d.docs.filter((x) => x.bucket === 'resubmit' || x.late);
  const behindBadly = d.behind.filter((x) => x.gap > 10).length;
  const showProc = filter.section === 'all' || filter.section === 'procurement';
  const showDocs = filter.section === 'all' || filter.section === 'documentation';
  const showExec = filter.section === 'all' || filter.section === 'execution';
  const goWatch = (tab) => {
    setWatchTab(tab);
    requestAnimationFrame(() => watchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const cods = d.sites.filter((s) => s.targetCod).map((s) => ({ date: s.targetCod, label: d.sites.length > 1 ? `${s.code} COD` : 'COD' }));
  // Merge COD markers that land on the same day.
  const codMarks = Object.values(cods.reduce((m, c) => ({ ...m, [c.date]: m[c.date] ? { ...c, label: 'COD' } : c }), {}));

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        crumbs={[{ label: 'Projects', to: '/projects' }, { label: project.name }]}
        title={project.name}
        meta={<Chip tone="neutral">{project.type}</Chip>}
        actions={<Button icon={Pencil} onClick={() => setEditProject(true)}>Edit project</Button>}
      >
        {project.client} · {project.acMW} MW AC / {project.dcMWp} MWp DC · {sites.filter((s) => s.kind !== 'common').length} sites and a common unit · created {fmtDate(project.createdAt)}
      </PageHeader>

      {!d.cap.ok && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-[13px] text-bad">
          <AlertTriangle size={16} aria-hidden />
          Site capacities do not add up to the project: {d.cap.ac} of {d.cap.pac} MW AC, {d.cap.dc} of {d.cap.pdc} MWp DC. Edit the sites or the project totals.
        </div>
      )}

      {/* One filter row, scoping everything below it */}
      <div className="sticky top-14 z-20 -mx-2 mb-5 flex flex-wrap items-center gap-3 rounded-xl bg-ground/90 px-2 py-2 backdrop-blur">
        <Segmented
          value={filter.site}
          onChange={(k) => setFilter({ site: k })}
          options={[{ key: 'all', label: 'All sites' }, ...sites.map((s) => ({ key: s.id, label: s.kind === 'common' ? 'Common' : s.name }))]}
        />
        <Segmented value={filter.section} onChange={(k) => setFilter({ section: k })} options={[{ key: 'all', label: 'All sections' }, ...SECTIONS.map((s) => ({ key: s.key, label: s.short }))]} />
        {(filter.site !== 'all' || filter.section !== 'all') && (
          <button type="button" onClick={() => setFilter({ site: 'all', section: 'all' })} className="text-[13px] font-medium text-brand hover:underline">
            Reset
          </button>
        )}
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-3">
          <span className="size-1.5 animate-pulse rounded-full bg-good" aria-hidden />
          Live · as on {fmtDate(today)}
        </span>
      </div>

      {/* Headline + tiles */}
      <div className="mb-5 grid grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)] gap-4">
        <Card className="flex flex-col px-6 py-5">
          <div className="flex items-baseline justify-between text-xs text-ink-2">
            <span className="font-medium">Progress · {scopeLabel}</span>
          </div>
          <div className="mt-2 flex items-end gap-3">
            <span className="text-[52px] leading-none font-semibold tracking-[-0.04em]">
              {d.actual.toFixed(1)}
              <span className="text-[28px] text-ink-3">%</span>
            </span>
            <span className="mb-1.5 text-sm text-ink-2">
              of {pct(d.planned)} planned
            </span>
          </div>
          <span className={cx('mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', TONE_BG[v.tone], TONE_TEXT[v.tone])}>
            <v.icon size={13} aria-hidden /> {v.label}
          </span>
          <Bullet actual={d.actual} planned={d.planned} className="mt-4" />
          <div className="mt-1.5 flex justify-between text-[11px] text-ink-3">
            <LegendKey color="var(--color-viz-actual)">Actual</LegendKey>
            <LegendKey color="var(--color-viz-plan)" line>
              Plan today
            </LegendKey>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
            <div>
              <div className="text-ink-3">Days to target COD</div>
              <div className="mt-0.5 text-base font-semibold">{daysToCod ?? '—'}</div>
              <div className="text-ink-3">{fmtDate(lastCod)}</div>
            </div>
            <Link to={`/p/${projectId}/team`} className="group rounded-lg -m-1.5 p-1.5 hover:bg-panel">
              <div className="text-ink-3">No responsible person</div>
              <div className={cx('mt-0.5 text-base font-semibold', d.unassigned.length ? 'text-warn' : '')}>{d.unassigned.length}</div>
              <div className="inline-flex items-center gap-1 text-ink-3 group-hover:text-brand">
                <UserX size={11} /> activities <ArrowRight size={11} />
              </div>
            </Link>
          </div>
        </Card>

        <div className="grid grid-cols-3 gap-3">
          <Tile icon={TrendingDown} label="Behind plan" value={d.behind.length} note={behindBadly ? `${behindBadly} of them by more than 10 pts` : 'All within 10 pts of plan'} tone={behindBadly ? 'bad' : 'warn'} onClick={() => goWatch('behind')} />
          <Tile icon={CalendarClock} label="Past planned finish" value={d.overdue.length} note="Not complete yet" tone="bad" onClick={() => goWatch('overdue')} />
          <Tile icon={Clock3} label="Due in 14 days" value={d.due.length} note="Planned to finish soon" tone="neutral" onClick={() => goWatch('due')} />
          <Tile
            icon={Truck}
            label="Late deliveries"
            value={lateDeliveries.length}
            note={showProc ? 'Required date passed' : 'Procurement is filtered out'}
            tone="bad"
            onClick={() => setList({ title: 'Late deliveries', sub: 'Required delivery date has passed and the full quantity is not received.', items: lateDeliveries, kind: 'proc' })}
          />
          <Tile
            icon={docAction.length ? FileWarning : CheckCircle2}
            label="Documents needing action"
            value={docAction.length}
            note="Resubmit or past planned finish"
            tone="warn"
            onClick={() => setList({ title: 'Documents needing action', sub: 'Marked for resubmission, or not approved by the planned finish.', items: docAction, kind: 'doc' })}
          />
          <Tile
            icon={ShieldAlert}
            label="Approvals at risk"
            value={d.approvalItems.length}
            note="Expiring, expired or under query"
            tone="bad"
            onClick={() => setList({ title: 'Statutory approvals at risk', items: d.approvalItems, kind: 'approval' })}
          />
        </div>
      </div>

      {/* S-curve + sites */}
      <div className="mb-5 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Cumulative progress, planned and actual</h2>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {scopeLabel} · weekly. Actual comes from the weekly snapshots; this week updates live.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <LegendKey color="var(--color-viz-actual)" line>
                Actual
              </LegendKey>
              <LegendKey color="var(--color-viz-plan)" line>
                Planned
              </LegendKey>
              <Segmented size="sm" value={showTable ? 'table' : 'chart'} onChange={(k) => setShowTable(k === 'table')} options={[{ key: 'chart', label: 'Chart' }, { key: 'table', label: 'Table' }]} />
            </div>
          </div>
          <div className="px-3 pb-3">
            {showTable ? (
              <div className="scroll-thin max-h-[280px] overflow-y-auto px-2">
                <table className="w-full text-[13px]">
                  <thead className="sticky top-0 bg-white text-[11px] font-semibold tracking-wide text-ink-2 uppercase">
                    <tr className="border-b border-line">
                      <th className="py-2 text-left font-semibold">Week ending</th>
                      <th className="py-2 text-right font-semibold">Planned</th>
                      <th className="py-2 text-right font-semibold">Actual</th>
                      <th className="py-2 text-right font-semibold">Variance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.curve.map((p) => (
                      <tr key={p.date} className={cx('border-b border-line/60', p.date === today && 'bg-brand-tint font-medium')}>
                        <td className="py-1.5">{p.date === today ? `Today, ${fmtDate(p.date)}` : fmtDate(p.date)}</td>
                        <td className="py-1.5 text-right tabular-nums">{pct(p.planned)}</td>
                        <td className="py-1.5 text-right tabular-nums">{pct(p.actual)}</td>
                        <td className="py-1.5 text-right tabular-nums">{p.actual == null ? '—' : `${p.actual - p.planned >= 0 ? '+' : '−'}${Math.abs(p.actual - p.planned).toFixed(1)}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <SCurve points={d.curve} today={today} cods={codMarks} />
            )}
          </div>
        </Card>
        <SitePanel d={d} projectId={projectId} filter={filter} setFilter={setFilter} onEdit={setEditSite} />
      </div>

      {/* Section breakdowns: only those the filter includes */}
      <div className={cx('mb-5 grid gap-4', [showProc, showDocs, showExec].filter(Boolean).length === 3 ? 'grid-cols-3' : [showProc, showDocs, showExec].filter(Boolean).length === 2 ? 'grid-cols-2' : 'grid-cols-1')}>
        {showProc && <ProcPipeline d={d} onOpen={setList} />}
        {showDocs && <DocStatus d={d} onOpen={setList} />}
        {showExec && <PhaseBars d={d} />}
      </div>

      <WatchList d={d} projectId={projectId} state={state} tab={watchTab} setTab={setWatchTab} anchor={watchRef} />

      <div className="mt-5 grid grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Waiting on a decision"
            sub="Changes to baselined plans. Approving one moves the plan line."
            action={<Link to={`/p/${projectId}/changes`} className="shrink-0 text-[13px] font-medium text-brand hover:underline">All requests</Link>}
          />
          {d.pendingCrs.length === 0 ? (
            <p className="flex items-center gap-2 px-5 pb-5 text-[13px] text-ink-3">
              <CheckCircle2 size={14} className="text-good" /> Nothing pending.
            </p>
          ) : (
            <ul className="px-5 pb-3">
              {d.pendingCrs.slice(0, 5).map((c) => {
                const a = state.activities.find((x) => x.id === c.activityId) ?? c.payload;
                return (
                  <li key={c.id}>
                    <Link to={`/p/${projectId}/changes`} className="-mx-2 flex items-start gap-3 rounded-md border-t border-line px-2 py-2.5 text-[13px] first:border-t-0 hover:bg-brand-tint/50">
                      <GitPullRequestArrow size={15} className="mt-0.5 shrink-0 text-warn" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          <span className="code mr-1.5 text-ink-3">{a?.code}</span>
                          {a?.name}
                        </span>
                        <span className="block truncate text-xs text-ink-2">{c.note}</span>
                      </span>
                      <span className="code shrink-0 text-xs text-ink-3">{d.siteById[c.siteId]?.code}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Recent activity" action={<Link to={`/p/${projectId}/audit`} className="shrink-0 text-[13px] font-medium text-brand hover:underline">Audit log</Link>} />
          <ul className="px-5 pb-3">
            {d.feed.map((e) => (
              <li key={e.id} className="flex gap-3 border-t border-line py-2.5 text-[13px] first:border-t-0">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="truncate">
                    <span className="font-medium">{e.action}</span> <span className="text-ink-2">· {e.detail}</span>
                  </div>
                  <div className="text-xs text-ink-3">
                    {personName(state, e.by)} · {fmtDateTime(e.at)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {d.overdue.length === 0 && d.behind.length === 0 && (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-good">
          <CheckCircle2 size={14} /> Nothing is behind plan in this view.
        </p>
      )}

      <ListDrawer list={list} projectId={projectId} onClose={() => setList(null)} />
      {editSite && <SiteForm site={editSite} onClose={() => setEditSite(null)} />}
      {editProject && <ProjectForm project={project} onClose={() => setEditProject(false)} />}
    </div>
  );
}
