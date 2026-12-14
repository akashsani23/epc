import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, CheckCircle2, GitPullRequestArrow, Plus, Search, SunMedium, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import { useStore } from '../store/store';
import { buildProgressCtx } from '../store/selectors';
import { projectProgress } from '../lib/progress';
import { cx, groupBy } from '../lib/util';
import { diffDays, fmtDate, todayISO } from '../lib/dates';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, Empty, Segmented } from '../components/ui';

const pct = (v, d = 1) => `${Number(v || 0).toFixed(d)}%`;

function status(actual, planned) {
  const gap = planned - actual;
  if (gap > 10) return { tone: 'bad', icon: TrendingDown, label: `${gap.toFixed(1)} pts behind` };
  if (gap > 2) return { tone: 'warn', icon: TrendingDown, label: `${gap.toFixed(1)} pts behind` };
  if (gap < -2) return { tone: 'good', icon: TrendingUp, label: `${Math.abs(gap).toFixed(1)} pts ahead` };
  return { tone: 'good', icon: CheckCircle2, label: 'On plan' };
}
const TONE = { bad: 'bg-bad-soft text-bad', warn: 'bg-warn-soft text-warn', good: 'bg-good-soft text-good' };

/** Actual as a ring, plan as an amber tick on the same circle. */
function Ring({ actual, planned, size = 92 }) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  const a = Math.min(100, Math.max(0, actual));
  const p = Math.min(100, Math.max(0, planned));
  const ang = (p / 100) * 2 * Math.PI - Math.PI / 2;
  const tick = (k) => size / 2 + Math.cos(ang) * (r + k);
  const tickY = (k) => size / 2 + Math.sin(ang) * (r + k);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Actual ${pct(a)}, plan ${pct(p)}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-viz-1)" strokeOpacity="0.22" strokeWidth="7" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-viz-actual)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${(a / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-[stroke-dasharray] duration-700"
      />
      <line x1={tick(-6)} y1={tickY(-6)} x2={tick(6)} y2={tickY(6)} stroke="var(--color-viz-plan)" strokeWidth="2.5" strokeLinecap="round" />
      <text x="50%" y="47%" textAnchor="middle" dominantBaseline="middle" className="fill-ink text-[19px] font-semibold tracking-[-0.03em]">
        {a.toFixed(0)}%
      </text>
      <text x="50%" y="66%" textAnchor="middle" dominantBaseline="middle" className="fill-ink-3 text-[9px] font-medium tracking-wide uppercase">
        done
      </text>
    </svg>
  );
}

/** A thin banner: dusk sky over panel rows, the same scene as the sign-in page. */
function Banner({ code, type, seed = 0 }) {
  const sunX = 70 + ((seed * 37) % 160);
  return (
    <div className="relative h-[76px] overflow-hidden rounded-t-xl">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 76" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id={`bsky${seed}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#163a3f" />
            <stop offset="0.7" stopColor="#2f6b70" />
            <stop offset="0.78" stopColor="#d9a056" />
            <stop offset="0.82" stopColor="#1b4448" />
          </linearGradient>
        </defs>
        <rect width="400" height="76" fill={`url(#bsky${seed})`} />
        <circle cx={sunX} cy="58" r="22" fill="#e3a03a" opacity="0.18" />
        <circle cx={sunX} cy="58" r="11" fill="#f4bd63" />
        <rect y="60" width="400" height="16" fill="#163a3f" />
        {[0, 1, 2].map((row) => (
          <g key={row} fill="#3f8b94" opacity={0.55 + row * 0.2}>
            {Array.from({ length: 12 + row * 2 }).map((_, i) => {
              const w = 400 / (12 + row * 2);
              const y = 63 + row * 5;
              return <path key={i} d={`M${i * w + 1},${y + 3} h${w - 3} l1.5,-${2 + row} h-${w - 3} z`} />;
            })}
          </g>
        ))}
      </svg>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3">
        <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide text-white backdrop-blur-sm">{code}</span>
        <span className="text-[11px] text-white/75">{type}</span>
      </div>
    </div>
  );
}

function SummaryStat({ icon: Icon, label, value, note }) {
  return (
    <div className="flex items-center gap-3 px-5 py-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-tint text-brand">
        <Icon size={17} aria-hidden />
      </span>
      <div className="min-w-0">
        <div className="text-xs text-ink-2">{label}</div>
        <div className="text-lg leading-tight font-semibold tracking-[-0.01em]">
          {value}
          {note && <span className="ml-1.5 text-xs font-normal text-ink-3">{note}</span>}
        </div>
      </div>
    </div>
  );
}

export default function Projects() {
  const { state } = useStore();
  const navigate = useNavigate();
  const asOn = todayISO();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('cod');

  const rows = useMemo(() => {
    const ctx = buildProgressCtx(state);
    const bySite = groupBy(state.activities, 'siteId');
    return state.projects.map((p, i) => {
      const sites = state.sites
        .filter((s) => s.projectId === p.id)
        .sort((a, b) => (a.kind === 'common') - (b.kind === 'common') || a.code.localeCompare(b.code));
      const prog = projectProgress(p, sites, bySite, ctx, asOn);
      const cod = sites.filter((s) => s.kind !== 'common').map((s) => s.targetCod).filter(Boolean).sort().at(-1);
      const ids = new Set(sites.map((s) => s.id));
      const pending = state.changeRequests.filter((c) => c.status === 'pending' && ids.has(c.siteId)).length;
      return { p, i, sites, prog, cod, days: cod ? diffDays(asOn, cod) : null, pending };
    });
  }, [state, asOn]);

  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter(({ p }) => !needle || `${p.code} ${p.name} ${p.client}`.toLowerCase().includes(needle))
    .sort((a, b) =>
      sort === 'name' ? a.p.name.localeCompare(b.p.name) : sort === 'progress' ? a.prog.actual - a.prog.planned - (b.prog.actual - b.prog.planned) : (a.cod ?? '9').localeCompare(b.cod ?? '9'),
    );

  const totalMW = rows.reduce((t, r) => t + (Number(r.p.acMW) || 0), 0);
  const totalSites = rows.reduce((t, r) => t + r.sites.filter((s) => s.kind !== 'common').length, 0);
  const portfolio = totalMW ? rows.reduce((t, r) => t + r.prog.actual * (Number(r.p.acMW) || 0), 0) / totalMW : 0;
  const pendingAll = rows.reduce((t, r) => t + r.pending, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Projects"
        actions={
          <Button variant="primary" icon={Plus} onClick={() => navigate('/projects/new')}>
            New project
          </Button>
        }
      >
        Every project is split into sites; each site is planned, baselined and tracked on its own.
      </PageHeader>

      {rows.length === 0 ? (
        <Card>
          <Empty icon={SunMedium} title="No projects yet" action={<Button variant="primary" icon={Plus} onClick={() => navigate('/projects/new')}>Create the first project</Button>}>
            Create a project, define its sites and the default library fills in each site's plan.
          </Empty>
        </Card>
      ) : (
        <>
          <Card className="mb-6 grid grid-cols-4 divide-x divide-line">
            <SummaryStat icon={SunMedium} label="Projects" value={rows.length} note={`${totalSites} sites`} />
            <SummaryStat icon={Zap} label="Capacity in delivery" value={`${totalMW} MW`} note="AC" />
            <SummaryStat icon={TrendingUp} label="Portfolio progress" value={pct(portfolio)} note="weighted by MW" />
            <SummaryStat icon={GitPullRequestArrow} label="Waiting for you" value={pendingAll} note={pendingAll === 1 ? 'change request' : 'change requests'} />
          </Card>

          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" aria-hidden />
              <input
                aria-label="Search projects"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, code or client"
                className="h-9 w-64 rounded-lg border border-line-2 bg-white pr-3 pl-9 text-[13px] placeholder:text-ink-3 focus:border-brand focus:shadow-[0_0_0_3px_var(--color-brand-soft)] focus:outline-none"
              />
            </div>
            <span className="ml-auto text-xs text-ink-3">Sort</span>
            <Segmented
              size="sm"
              value={sort}
              onChange={setSort}
              options={[
                { key: 'cod', label: 'Nearest COD' },
                { key: 'progress', label: 'Most behind' },
                { key: 'name', label: 'Name' },
              ]}
            />
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-5">
            {shown.map(({ p, i, sites, prog, cod, days, pending }) => {
              const st = status(prog.actual, prog.planned);
              return (
                <Link key={p.id} to={`/p/${p.id}`} className="group flex flex-col rounded-xl border border-line bg-white shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop">
                  <Banner code={p.code} type={p.type} seed={i} />

                  <div className="flex items-start gap-4 px-5 pt-4">
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[17px] font-semibold tracking-[-0.015em] group-hover:text-brand-700">{p.name}</h2>
                      <p className="truncate text-[13px] text-ink-2">{p.client}</p>
                      <span className={cx('mt-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', TONE[st.tone])}>
                        <st.icon size={11} aria-hidden /> {st.label}
                      </span>
                    </div>
                    <div className="-mt-10 rounded-full bg-white p-1 shadow-card">
                      <Ring actual={prog.actual} planned={prog.planned} />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 px-5 text-xs">
                    <div className="rounded-lg bg-panel px-2.5 py-2">
                      <div className="text-ink-3">Capacity</div>
                      <div className="mt-0.5 font-semibold text-ink">{p.acMW} MW</div>
                    </div>
                    <div className="rounded-lg bg-panel px-2.5 py-2">
                      <div className="text-ink-3">Plan today</div>
                      <div className="mt-0.5 font-semibold text-ink">{pct(prog.planned, 0)}</div>
                    </div>
                    <div className="rounded-lg bg-panel px-2.5 py-2">
                      <div className="text-ink-3">To COD</div>
                      <div className="mt-0.5 font-semibold text-ink">{days == null ? '—' : days >= 0 ? `${days} days` : `${-days} late`}</div>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2 px-5">
                    {sites.map((s) => {
                      const sp = prog.perSite[s.id];
                      return (
                        <div key={s.id} className="grid grid-cols-[38px_1fr_auto] items-center gap-2.5 text-xs" title={`${s.name}: ${pct(sp.actual)} of ${pct(sp.planned)} planned`}>
                          <span className="code text-ink-3">{s.code}</span>
                          <span className="relative h-1.5 rounded-full bg-viz-1/25">
                            <span className="absolute inset-y-0 left-0 rounded-full bg-viz-actual" style={{ width: `${Math.min(100, sp.actual)}%` }} />
                            <span className="absolute -top-[3px] h-3 w-0.5 rounded-full bg-viz-plan" style={{ left: `${Math.min(100, sp.planned)}%` }} aria-hidden />
                          </span>
                          <span className="flex w-[86px] items-center justify-end gap-1.5">
                            <span className="font-medium text-ink tabular-nums">{pct(sp.actual, 0)}</span>
                            <span className={cx('size-1.5 rounded-full', s.baselineState === 'baseline' ? 'bg-brand' : 'bg-line-2')} title={s.baselineState === 'baseline' ? 'Baselined' : 'Draft'} aria-hidden />
                            <span className="w-[42px] text-ink-3">{s.baselineState === 'baseline' ? `R${s.revision ?? 0}` : 'Draft'}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-auto flex items-center gap-3 border-t border-line px-5 py-3 text-xs text-ink-3" style={{ marginTop: 18 }}>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays size={13} aria-hidden /> COD {fmtDate(cod)}
                    </span>
                    {pending > 0 && (
                      <span className="inline-flex items-center gap-1 text-warn">
                        <GitPullRequestArrow size={13} aria-hidden /> {pending} pending
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-1 font-medium text-brand opacity-0 transition-opacity group-hover:opacity-100">
                      Open <ArrowRight size={13} aria-hidden />
                    </span>
                  </div>
                </Link>
              );
            })}

            {!needle && (
              <button
                type="button"
                onClick={() => navigate('/projects/new')}
                className="group flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-line-2 text-center transition-colors hover:border-brand/50 hover:bg-white/60"
              >
                <span className="grid size-12 place-items-center rounded-full bg-brand-tint text-brand transition-transform group-hover:scale-105">
                  <Plus size={22} aria-hidden />
                </span>
                <span className="text-[15px] font-semibold">Start a new project</span>
                <span className="max-w-[230px] text-[13px] text-ink-2">Define its sites and the library fills in each site's plan.</span>
              </button>
            )}
          </div>

          {shown.length === 0 && needle && <p className="mt-6 text-center text-[13px] text-ink-3">No project matches “{q}”.</p>}
        </>
      )}
    </div>
  );
}
