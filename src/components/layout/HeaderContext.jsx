import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronsUpDown, Factory, Layers, LayoutGrid, MapPin } from 'lucide-react';
import { useStore } from '../../store/store';
import { cx } from '../../lib/util';

/** Popover anchored to its trigger; closes on outside click and Escape. */
function Switcher({ trigger, children, title, align = 'left', width = 'w-80' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        className={cx('flex h-10 min-w-0 items-center gap-2.5 rounded-[9px] pr-2 pl-1.5 text-left transition-colors', open ? 'bg-ink/[0.05]' : 'hover:bg-ink/[0.035]')}
      >
        {trigger}
        <ChevronsUpDown size={14} className="ml-1 shrink-0 text-ink-3" aria-hidden />
      </button>
      {open && (
        <div role="menu" className={cx('absolute top-full z-50 mt-2 rounded-xl border border-line bg-white p-1.5 shadow-pop', align === 'left' ? 'left-0' : 'right-0', width)} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

function Tile({ children, tone = 'brand', className }) {
  return (
    <span
      className={cx(
        'grid size-7 shrink-0 place-items-center rounded-lg text-[10px] font-semibold',
        tone === 'brand' ? 'bg-brand text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.2)]' : 'bg-brand-tint text-brand ring-1 ring-brand/10',
        className,
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}

function TwoLine({ title, sub }) {
  return (
    <span className="min-w-0 leading-tight">
      <span className="block truncate text-[13px] font-semibold text-ink">{title}</span>
      <span className="block truncate text-[11px] text-ink-3">{sub}</span>
    </span>
  );
}

function MenuLabel({ children }) {
  return <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold tracking-[0.08em] text-ink-3 uppercase">{children}</div>;
}

function Option({ selected, onClick, lead, title, sub, trail }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={!!selected} onClick={onClick} className={cx('flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left', selected ? 'bg-brand-tint' : 'hover:bg-panel')}>
      {lead}
      <span className="min-w-0 flex-1 leading-tight">
        <span className={cx('block truncate text-[13px]', selected ? 'font-semibold text-brand-700' : 'font-medium text-ink')}>{title}</span>
        {sub && <span className="block truncate text-[11px] text-ink-3">{sub}</span>}
      </span>
      {trail}
      {selected && <Check size={15} className="shrink-0 text-brand" aria-hidden />}
    </button>
  );
}

const siteSub = (s) => `${s.kind === 'common' ? 'PSS, GSS, line' : `${s.acMW} MW AC`} · ${s.baselineState === 'baseline' ? `Baseline R${s.revision ?? 0}` : 'Draft'}`;
const StateDot = ({ site }) => <span className={cx('size-2 shrink-0 rounded-full', site.baselineState === 'baseline' ? 'bg-brand' : 'bg-line-2')} title={site.baselineState === 'baseline' ? 'Baselined' : 'Draft'} aria-hidden />;

/** Project and site switchers for the top bar, shown inside a project. */
export default function HeaderContext({ projectId }) {
  const { state } = useStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return null;

  const sites = state.sites
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => (a.kind === 'common') - (b.kind === 'common') || a.code.localeCompare(b.code));
  const base = `/p/${projectId}`;
  const onDashboard = pathname === base || pathname === `${base}/`;
  const siteMatch = pathname.match(/\/sites\/([^/]+)/);
  const currentSite = siteMatch ? siteMatch[1] : onDashboard ? params.get('site') : null;
  const site = sites.find((s) => s.id === currentSite);
  const realSites = sites.filter((s) => s.kind !== 'common').length;

  const pickSite = (id) => {
    if (!id) {
      const q = new URLSearchParams(onDashboard ? params : '');
      q.delete('site');
      navigate({ pathname: base, search: q.toString() ? `?${q}` : '' });
    } else if (onDashboard) {
      const q = new URLSearchParams(params);
      q.set('site', id);
      navigate({ pathname: base, search: `?${q}` }, { replace: true });
    } else {
      const tab = siteMatch ? params.get('tab') : null;
      navigate(`${base}/sites/${id}${tab ? `?tab=${tab}` : ''}`);
    }
  };

  return (
    <nav aria-label="Project and site" className="flex min-w-0 items-center rounded-xl border border-line bg-white p-0.5 shadow-card">
      <Switcher
        title="Switch project"
        trigger={
          <>
            <Tile>{project.code.slice(0, 3)}</Tile>
            <TwoLine title={project.name} sub={`${project.client} · ${project.acMW} MW`} />
          </>
        }
      >
        <MenuLabel>Projects</MenuLabel>
        {state.projects.map((p) => (
          <Option
            key={p.id}
            selected={p.id === projectId}
            onClick={() => p.id !== projectId && navigate(`/p/${p.id}`)}
            lead={<Tile>{p.code.slice(0, 3)}</Tile>}
            title={p.name}
            sub={`${p.client} · ${p.acMW} MW AC`}
          />
        ))}
        <div className="my-1.5 h-px bg-line" />
        <Option onClick={() => navigate('/projects')} lead={<Tile tone="soft"><LayoutGrid size={14} /></Tile>} title="All projects" sub="Portfolio overview" />
      </Switcher>

      <span className="mx-0.5 h-6 w-px shrink-0 bg-line" aria-hidden />

      <Switcher
        title={onDashboard ? 'Show the dashboard for one site' : 'Switch site'}
        width="w-72"
        trigger={
          <>
            <Tile tone="soft">{site ? site.kind === 'common' ? <Factory size={14} /> : <MapPin size={14} /> : <Layers size={14} />}</Tile>
            <TwoLine title={site ? site.name : 'All sites'} sub={site ? `${site.code} · ${siteSub(site)}` : `${realSites} sites and a common unit`} />
          </>
        }
      >
        <MenuLabel>{onDashboard ? 'Show dashboard for' : 'Go to site'}</MenuLabel>
        <Option selected={!site} onClick={() => pickSite(null)} lead={<Tile tone="soft"><Layers size={14} /></Tile>} title="All sites" sub="Whole project" />
        <div className="my-1.5 h-px bg-line" />
        {sites.map((s) => (
          <Option
            key={s.id}
            selected={site?.id === s.id}
            onClick={() => pickSite(s.id)}
            lead={<Tile tone="soft" className="font-mono">{s.code}</Tile>}
            title={s.name}
            sub={siteSub(s)}
            trail={<StateDot site={s} />}
          />
        ))}
      </Switcher>
    </nav>
  );
}
