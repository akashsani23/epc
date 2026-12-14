import { useState } from 'react';
import { Lock } from 'lucide-react';
import { cx } from '../../lib/util';

/**
 * Inline cell editors. They keep a local draft while typing and commit on
 * blur or Enter; Escape restores the stored value. onCommit may return an
 * error string to reject the value (used for the >100% weight rule).
 */
export function NumCell({ value, onCommit, min = 0, step = 1, label, align = 'right', className, integer = false }) {
  const [draft, setDraft] = useState(String(value ?? ''));
  const [error, setError] = useState('');
  // Pick up changes made elsewhere (another user, a change request) without an effect.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(String(value ?? ''));
  }

  const commit = () => {
    if (draft === String(value ?? '')) return setError('');
    const n = draft.trim() === '' ? '' : Number(draft);
    if (n !== '' && (Number.isNaN(n) || n < min || (integer && !Number.isInteger(n)))) {
      setError(integer ? `Whole number ≥ ${min}` : `Number ≥ ${min}`);
      return;
    }
    const res = onCommit(n);
    if (typeof res === 'string') {
      setError(res);
      return;
    }
    setError('');
  };

  return (
    <div className="relative">
      <input
        aria-label={label}
        inputMode={integer ? 'numeric' : 'decimal'}
        step={step}
        value={draft}
        aria-invalid={!!error || undefined}
        title={error || undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setDraft(String(value ?? ''));
            setError('');
          }
        }}
        className={cx('cell-input tabular-nums', align === 'right' && 'text-right', className)}
      />
      {error && (
        <div role="alert" className="absolute top-full right-0 z-20 mt-1 w-max max-w-56 rounded-md bg-bad px-2 py-1 text-[11px] font-medium text-white shadow-pop">
          {error}
        </div>
      )}
    </div>
  );
}

export function TextCell({ value, onCommit, label, className }) {
  const [draft, setDraft] = useState(value ?? '');
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(value ?? '');
  }
  return (
    <input
      aria-label={label}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() && draft !== value && onCommit(draft.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(value ?? '');
      }}
      className={cx('cell-input', className)}
    />
  );
}

export function SelectCell({ value, onChange, options, label, className }) {
  return (
    <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cx('cell-input cursor-pointer appearance-none truncate pr-1', className)}>
      {options.map((o) => (
        <option key={o.value ?? o} value={o.value ?? o}>
          {o.label ?? o}
        </option>
      ))}
    </select>
  );
}

/** A baselined planning field: shows the value with a lock and opens a change request. */
export function LockedCell({ children, onRequest, align = 'right', title = 'Locked by the baseline. Click to request a change.', disabled }) {
  if (disabled) {
    return <div className={cx('px-2 tabular-nums', align === 'right' && 'text-right')}>{children}</div>;
  }
  return (
    <button
      type="button"
      onClick={onRequest}
      title={title}
      className={cx('group flex h-[30px] w-full items-center gap-1 rounded-md px-2 tabular-nums hover:bg-warn-soft', align === 'right' ? 'justify-end' : 'justify-start')}
    >
      <Lock size={11} className="shrink-0 text-ink-3 group-hover:text-warn" aria-hidden />
      <span className="truncate">{children}</span>
    </button>
  );
}

/** Read-only value (no edit rights, or calculated). */
export function ReadCell({ children, align = 'left', muted, className, title }) {
  return (
    <div title={title} className={cx('truncate px-2 tabular-nums', align === 'right' && 'text-right', muted && 'text-ink-2', className)}>
      {children}
    </div>
  );
}
