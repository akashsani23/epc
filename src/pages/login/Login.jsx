import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Info, Loader2 } from 'lucide-react';
import { useAuth, DEMO_PASSWORD } from '../../auth/auth';
import { useStore } from '../../store/store';
import { buildProgressCtx, projectProgress } from '../../lib/progress';
import { groupBy, cx } from '../../lib/util';
import { todayISO, fmtDate } from '../../lib/dates';
import { BrandMark } from '../../components/layout/BrandMark';
import LoginArt from './LoginArt';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One real figure from the data, so the welcome side is not decoration only. */
function useHeadline() {
  const { state } = useStore();
  return useMemo(() => {
    const project = state.projects[0];
    if (!project) return null;
    const sites = state.sites.filter((s) => s.projectId === project.id);
    const bySite = groupBy(state.activities.filter((a) => sites.some((s) => s.id === a.siteId)), 'siteId');
    const p = projectProgress(project, sites, bySite, buildProgressCtx(state), todayISO());
    return { project, sites: sites.filter((s) => s.kind !== 'common').length, actual: p.actual, planned: p.planned };
  }, [state]);
}

export default function Login() {
  const { session, login } = useAuth();
  const { state } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const head = useHeadline();
  const admin = state.people.find((p) => p.id === state.session.personId);

  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);

  const next = params.get('next') || '/projects';
  if (session) return <Navigate to={next} replace />;

  const errs = {
    email: !f.email.trim() ? 'Enter your work email' : !EMAIL_RE.test(f.email.trim()) ? 'That does not look like an email address' : '',
    password: !f.password ? 'Enter your password' : '',
  };
  const showErr = (k) => (tried ? errs[k] : '');

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    setError('');
    if (errs.email || errs.password) return;
    setBusy(true);
    try {
      await login(f);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const input =
    'h-10 w-full rounded-lg border bg-white px-3 text-[14px] transition-[border,box-shadow] placeholder:text-ink-3 focus:outline-none focus:border-brand focus:shadow-[0_0_0_3px_var(--color-brand-soft)]';

  return (
    <div className="flex h-dvh overflow-hidden bg-white">
      {/* Left: image and story */}
      <aside className="relative hidden w-1/2 overflow-hidden bg-night lg:block">
        <LoginArt />
        <div className="relative flex h-full flex-col p-10 text-white">
          <div className="flex items-center gap-2.5">
            <BrandMark size={29} />
            <div>
              <div className="text-[15px] leading-tight font-semibold tracking-[-0.01em]">Sitegrid</div>
              <div className="text-[10px] text-white/50">EPC project delivery</div>
            </div>
          </div>

          <div className="mt-[8vh] max-w-[360px]">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.14em] text-sun uppercase">From library to COD</p>
            <h1 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.025em]">
              Every site, every activity, one honest number.
            </h1>
            <p className="mt-3 text-[12px] leading-relaxed text-white/65">
              Plan from a curated library, lock the baseline, and track documents, procurement and execution against it, site by site.
            </p>
          </div>

          {head ? (
            <div className="mt-auto w-full max-w-[308px] rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-[10px] text-white/55">
                <span>
                  {head.project.name} · {head.sites} sites
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-[#53c556]" aria-hidden /> Live
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-[27px] leading-none font-semibold tracking-[-0.03em]">{head.actual.toFixed(1)}%</span>
                <span className="text-[11px] text-white/55">complete of {head.planned.toFixed(1)}% planned</span>
              </div>
              <div className="relative mt-2.5 h-1 rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#2fb3ba]" style={{ width: `${Math.min(100, head.actual)}%` }} />
                <div className="absolute -top-1 h-3 w-0.5 rounded-full bg-sun" style={{ left: `${Math.min(100, head.planned)}%` }} aria-hidden />
              </div>
              <div className="mt-1.5 text-[10px] text-white/40">As on {fmtDate(todayISO())}</div>
            </div>
          ) : (
            <span />
          )}
        </div>
      </aside>

      {/* Right: the form */}
      <main className="scroll-thin flex w-full flex-col overflow-y-auto px-6 py-6 sm:px-12 lg:w-1/2">
        <div className="flex items-center gap-2.5 lg:hidden">
          <BrandMark size={30} />
          <span className="font-semibold">Sitegrid</span>
        </div>

        <div className="m-auto w-full max-w-[360px] py-6">
          <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Sign in</h2>
          <p className="mt-1 text-[14px] text-ink-2">Welcome back. Use your work email to continue.</p>

          <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-bad/25 bg-bad-soft px-3.5 py-3 text-[13px] text-bad">
                <AlertCircle size={16} className="mt-px shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-ink">
                Work email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                autoFocus
                placeholder="name@company.com"
                value={f.email}
                aria-invalid={!!showErr('email') || undefined}
                aria-describedby={showErr('email') ? 'email-err' : undefined}
                onChange={(e) => setF({ ...f, email: e.target.value })}
                className={cx(input, showErr('email') ? 'border-bad' : 'border-line-2 hover:border-ink-3')}
              />
              {showErr('email') && (
                <p id="email-err" className="mt-1.5 text-xs text-bad">
                  {showErr('email')}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-[13px] font-medium text-ink">
                  Password
                </label>
                <button type="button" onClick={() => setForgot(!forgot)} className="text-[13px] font-medium text-brand hover:underline">
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={f.password}
                  aria-invalid={!!showErr('password') || undefined}
                  onChange={(e) => setF({ ...f, password: e.target.value })}
                  onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock'))}
                  onBlur={() => setCaps(false)}
                  className={cx(input, 'pr-11', showErr('password') ? 'border-bad' : 'border-line-2 hover:border-ink-3')}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-ink/5 hover:text-ink"
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {showErr('password') ? <p className="mt-1.5 text-xs text-bad">{showErr('password')}</p> : caps ? <p className="mt-1.5 text-xs text-warn">Caps Lock is on.</p> : null}
              {forgot && (
                <p className="mt-2 rounded-lg bg-panel px-3 py-2.5 text-xs text-ink-2">
                  This build signs in on this device only, so there is no email reset yet. Use the demo access below.
                </p>
              )}
            </div>

            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[13px] text-ink-2 select-none">
              <input type="checkbox" checked={f.remember} onChange={(e) => setF({ ...f, remember: e.target.checked })} className="size-4 accent-brand" />
              Keep me signed in on this device
            </label>

            <button
              type="submit"
              disabled={busy}
              className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand text-[14px] font-medium text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.15)] transition-colors hover:bg-brand-600 active:bg-brand-700 disabled:opacity-70"
            >
              {busy ? (
                <>
                  <Loader2 size={17} className="animate-spin" /> Signing in
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          {admin && (
            <div className="mt-5 flex items-center gap-2.5 rounded-lg border border-line bg-panel px-3 py-2.5 text-[12px]">
              <Info size={14} className="shrink-0 text-brand" />
              <span className="min-w-0 flex-1 truncate text-ink-2">
                Demo: <span className="code">{admin.email}</span> · <span className="code">{DEMO_PASSWORD}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setF({ ...f, email: admin.email, password: DEMO_PASSWORD });
                  setError('');
                }}
                className="shrink-0 font-medium text-brand hover:underline"
              >
                Fill in
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-ink-3">Admin access only in this build.</p>
      </main>
    </div>
  );
}
