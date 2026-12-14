import { NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarRange,
  ClipboardList,
  FileStack,
  GitPullRequestArrow,
  History,
  LayoutDashboard,
  Link2,
  LogOut,
  NotebookPen,
  RotateCcw,
  Truck,
  Users,
} from 'lucide-react';
import { useStore, useSession } from '../../store/store';
import { useAuth } from '../../auth/auth';
import { cx } from '../../lib/util';
import { fmtDate, todayISO } from '../../lib/dates';
import { BrandMark } from './BrandMark';
import HeaderContext from './HeaderContext';

function NavItem({ to, icon: Icon, children, end, badge, soon }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cx(
          'group flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-colors',
          isActive ? 'bg-white/[0.14] text-white ring-1 ring-white/[0.12]' : 'text-white/75 hover:bg-white/[0.08] hover:text-white',
        )
      }
    >
      {Icon && <Icon size={16} strokeWidth={1.8} className="shrink-0 opacity-80" aria-hidden />}
      <span className="flex-1 truncate">{children}</span>
      {badge ? <span className="rounded-full bg-sun px-1.5 text-[11px] leading-[18px] font-semibold text-night">{badge}</span> : null}
      {soon && <span className="text-[10px] tracking-wide text-white/40 uppercase">Soon</span>}
    </NavLink>
  );
}

function SectionLabel({ children }) {
  return <div className="px-2.5 pt-5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-white/50 uppercase">{children}</div>;
}

function ProjectNav({ projectId }) {
  const { state } = useStore();
  const project = state.projects.find((p) => p.id === projectId);
  const sites = state.sites
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => (a.kind === 'common') - (b.kind === 'common') || a.code.localeCompare(b.code));
  const siteIds = new Set(sites.map((s) => s.id));
  const pending = state.changeRequests.filter((c) => c.status === 'pending' && siteIds.has(c.siteId)).length;
  if (!project) return null;
  const base = `/p/${projectId}`;
  return (
    <>
      <SectionLabel>Project</SectionLabel>
      <NavItem to={base} end icon={LayoutDashboard}>Dashboard</NavItem>
      <NavItem to={`${base}/changes`} icon={GitPullRequestArrow} badge={pending}>Change requests</NavItem>
      <NavItem to={`${base}/team`} icon={Users}>People</NavItem>

      <SectionLabel>Track</SectionLabel>
      <NavItem to={`${base}/plan`} icon={CalendarRange} soon>Plan view</NavItem>
      <NavItem to={`${base}/procurement`} icon={Truck} soon>Procurement</NavItem>
      <NavItem to={`${base}/documents`} icon={FileStack} soon>Documents</NavItem>
      <NavItem to={`${base}/logs`} icon={NotebookPen} soon>Site logs</NavItem>
      <NavItem to={`${base}/client-link`} icon={Link2} soon>Client link</NavItem>
      <NavItem to={`${base}/audit`} icon={History}>Audit log</NavItem>
    </>
  );
}

/** Signed-in person and sign out, at the foot of the sidebar. */
function UserBadge() {
  const { person } = useSession();
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.12] bg-white/[0.07] py-2 pr-1.5 pl-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white" aria-hidden>
        {person?.name?.split(' ').map((x) => x[0]).join('').slice(0, 2)}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13px] font-medium text-white">{person?.name}</span>
        <span className="block text-[11px] text-white/55">Admin</span>
      </span>
      <button
        type="button"
        onClick={() => {
          logout();
          navigate('/login', { replace: true });
        }}
        title="Sign out"
        aria-label="Sign out"
        className="grid size-8 shrink-0 place-items-center rounded-lg text-white/60 hover:bg-white/[0.1] hover:text-white"
      >
        <LogOut size={16} aria-hidden />
      </button>
    </div>
  );
}

export default function AppShell() {
  const { act } = useStore();
  const m = useMatch('/p/:projectId/*');
  const navigate = useNavigate();
  const projectId = m?.params.projectId;

  return (
    <div className="flex min-h-screen">
      <aside className="scroll-thin sticky top-0 flex h-screen w-[244px] shrink-0 flex-col overflow-y-auto border-r border-white/[0.08] bg-gradient-to-b from-night/90 to-night/[0.84] px-2.5 shadow-[inset_-1px_0_0_rgb(255_255_255/0.06)] backdrop-blur-xl backdrop-saturate-150 pt-4 pb-3">
        <button type="button" onClick={() => navigate('/projects')} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-left">
          <BrandMark />
          <span>
            <span className="block text-[15px] leading-tight font-semibold tracking-[-0.01em] text-white">Sitegrid</span>
            <span className="block text-[11px] text-white/55">EPC project delivery</span>
          </span>
        </button>

        <SectionLabel>Organisation</SectionLabel>
        <NavItem to="/projects" end icon={ClipboardList}>Projects</NavItem>
        <NavItem to="/libraries" icon={BookOpen}>Activity libraries</NavItem>

        {projectId && <ProjectNav projectId={projectId} />}

        <div className="mt-auto pt-6">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset all data to the sample project? Your changes in this browser will be lost.')) {
                act('reset');
                navigate('/projects');
              }
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-white/55 hover:bg-white/[0.08] hover:text-white"
          >
            <RotateCcw size={13} aria-hidden /> Reset sample data
          </button>
          <div className="mt-2">
            <UserBadge />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-ground/85 px-6 backdrop-blur">
          {projectId && <HeaderContext projectId={projectId} />}
          <span className="ml-auto shrink-0 text-xs text-ink-3">{fmtDate(todayISO())}</span>
        </header>
        <main className="flex-1 px-8 pt-6 pb-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
