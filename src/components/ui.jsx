import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cx } from '../lib/util';

/* ----------------------------------------------------------------- Button */
const BTN = {
  primary: 'bg-brand text-white hover:bg-brand-600 active:bg-brand-700 shadow-[inset_0_-1px_0_rgb(0_0_0/0.15)]',
  secondary: 'bg-white text-ink border border-line-2 hover:border-ink-3 hover:bg-panel',
  ghost: 'text-ink-2 hover:bg-ink/5 hover:text-ink',
  danger: 'bg-white text-bad border border-line-2 hover:border-bad hover:bg-bad-soft',
  link: 'text-brand hover:text-brand-700 underline-offset-4 hover:underline px-0',
};
const SIZE = { sm: 'h-8 px-3 text-[13px] gap-1.5', md: 'h-9 px-3.5 text-sm gap-2', lg: 'h-10 px-4 text-sm gap-2' };

export function Button({ variant = 'secondary', size = 'md', icon: Icon, className, children, ...rest }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        BTN[variant],
        variant !== 'link' && SIZE[size],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------- Chip */
const TONE = {
  neutral: 'bg-ink/[0.06] text-ink-2',
  brand: 'bg-brand-soft text-brand-700',
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  ext: 'bg-ext-soft text-ext',
  dark: 'bg-night text-white',
};

export function Chip({ tone = 'neutral', dot = false, className, children, title }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-medium whitespace-nowrap', TONE[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export function ScopeChip({ owner, party }) {
  if (owner === 'our') return <Chip tone="brand">Our scope</Chip>;
  return (
    <Chip tone="ext" title={party || undefined}>
      {owner === 'client' ? 'Client scope' : 'Third-party'}
    </Chip>
  );
}

export function BaselineChip({ site }) {
  if (site.baselineState !== 'baseline') return <Chip tone="neutral" dot>Draft</Chip>;
  if (!site.revision) return <Chip tone="brand" dot>Baseline R0</Chip>;
  return <Chip tone="warn" dot>Revision R{site.revision}</Chip>;
}

/* ------------------------------------------------------------------ Field */
export function Field({ label, hint, error, children, className, htmlFor }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-ink-2">
          {label}
        </label>
      )}
      {children}
      {error ? <p className="mt-1 text-xs text-bad">{error}</p> : hint ? <p className="mt-1 text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
}

const INPUT = 'h-9 w-full rounded-lg border border-line-2 bg-white px-3 text-sm placeholder:text-ink-3 transition-[border,box-shadow] hover:border-ink-3 focus:border-brand focus:shadow-[0_0_0_3px_var(--color-brand-soft)] focus:outline-none disabled:bg-panel disabled:text-ink-3 aria-[invalid=true]:border-bad';

export function Input({ className, ...rest }) {
  return <input className={cx(INPUT, className)} {...rest} />;
}

export function Select({ className, children, ...rest }) {
  return (
    <select className={cx(INPUT, 'appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%237b828c%27 stroke-width=%272.5%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-[position:right_10px_center] bg-no-repeat pr-8', className)} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }) {
  return <textarea className={cx(INPUT, 'h-auto min-h-20 py-2 leading-snug', className)} {...rest} />;
}

/** Labelled control with an auto id. */
export function LabeledInput({ label, hint, error, className, ...rest }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} className={className} htmlFor={id}>
      <Input id={id} aria-invalid={!!error || undefined} {...rest} />
    </Field>
  );
}

export function LabeledSelect({ label, hint, className, children, ...rest }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} className={className} htmlFor={id}>
      <Select id={id} {...rest}>
        {children}
      </Select>
    </Field>
  );
}

/* ------------------------------------------------------------------- Card */
export function Card({ className, children, ...rest }) {
  return (
    <section className={cx('rounded-xl border border-line bg-white shadow-card', className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ title, sub, action, className }) {
  return (
    <div className={cx('flex items-start justify-between gap-4 px-5 pt-4 pb-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-ink-2">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------- Modal and drawer */
function useEscape(onClose) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
}

export function Modal({ open, onClose, title, sub, children, footer, width = 'max-w-lg' }) {
  useEscape(open ? onClose : null);
  const ref = useRef(null);
  useEffect(() => {
    if (open) ref.current?.querySelector('input,select,textarea,button')?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-night/40 p-4 pt-[8vh] backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cx('w-full rounded-2xl bg-white shadow-pop', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {sub && <p className="mt-0.5 text-[13px] text-ink-2">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} className="-mr-2 rounded-lg p-1.5 text-ink-3 hover:bg-ink/5 hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 rounded-b-2xl border-t border-line bg-panel px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, sub, children, footer, width = 'w-[440px]' }) {
  useEscape(open ? onClose : null);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-night/30" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <aside role="dialog" aria-modal="true" aria-label={title} className={cx('flex h-full max-w-full flex-col bg-white shadow-pop', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            {sub && <p className="mt-0.5 text-[13px] text-ink-2">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} className="-mr-2 rounded-lg p-1.5 text-ink-3 hover:bg-ink/5 hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-panel px-6 py-3.5">{footer}</div>}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------- Tabs */
export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div role="tablist" className={cx('flex gap-1 border-b border-line', className)}>
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={cx(
              '-mb-px flex items-center gap-2 border-b-2 px-3.5 pt-2 pb-2.5 text-sm font-medium transition-colors',
              on ? 'border-brand text-ink' : 'border-transparent text-ink-2 hover:text-ink',
            )}
          >
            {t.label}
            {t.badge != null && (
              <span className={cx('rounded-full px-1.5 text-[11px] leading-[18px] font-semibold', t.badgeTone === 'bad' ? 'bg-bad-soft text-bad' : t.badgeTone === 'good' ? 'bg-good-soft text-good' : 'bg-ink/[0.06] text-ink-2')}>{t.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------- Segmented */
export function Segmented({ options, value, onChange, size = 'md' }) {
  return (
    <div className="inline-flex rounded-lg border border-line-2 bg-panel p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          aria-pressed={o.key === value}
          className={cx(
            'rounded-md font-medium transition-colors',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
            o.key === value ? 'bg-white text-ink shadow-card' : 'text-ink-2 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- Progress */
export function Bar({ value, plan, tone = 'brand', className, height = 'h-2' }) {
  const fill = { brand: 'bg-brand', good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad', ext: 'bg-ext' }[tone];
  return (
    <div className={cx('relative w-full overflow-hidden rounded-full bg-ink/[0.07]', height, className)}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', fill)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      {plan != null && <div className="absolute top-0 h-full w-0.5 bg-ink/70" style={{ left: `calc(${Math.min(100, Math.max(0, plan))}% - 1px)` }} title={`Plan ${plan.toFixed(1)}%`} />}
    </div>
  );
}

export function progressTone(actual, planned) {
  if (planned - actual > 10) return 'bad';
  if (planned - actual > 2) return 'warn';
  return 'good';
}

/* ------------------------------------------------------------- Empty state */
export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && (
        <div className="mb-3 rounded-xl bg-ink/[0.05] p-3 text-ink-3">
          <Icon size={22} />
        </div>
      )}
      <p className="font-medium">{title}</p>
      {children && <p className="mt-1 max-w-md text-[13px] text-ink-2">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- Stat */
export function Stat({ label, value, note, tone, className }) {
  const c = { bad: 'text-bad', warn: 'text-warn', good: 'text-good', ext: 'text-ext' }[tone] ?? 'text-ink';
  return (
    <div className={cx('rounded-xl border border-line bg-white px-4 py-3.5 shadow-card', className)}>
      <div className="text-xs font-medium text-ink-2">{label}</div>
      <div className={cx('mt-1 text-[26px] leading-tight font-semibold tracking-[-0.02em]', c)}>{value}</div>
      {note && <div className="mt-0.5 text-xs text-ink-3">{note}</div>}
    </div>
  );
}
