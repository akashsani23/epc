import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Minus, Plus, XCircle } from 'lucide-react';
import { useStore } from '../../store/store';
import { personName } from '../../store/selectors';
import { snapshotSite } from '../../store/factory';
import { baselineChecks } from '../../lib/validation';
import { fmtDateTime } from '../../lib/dates';
import { cx } from '../../lib/util';
import { Button, Chip, Drawer, Field, Modal, Segmented, Textarea } from '../../components/ui';
import { FIELD_LABEL, displayValue } from './ChangeRequestModal';

export function BaselineModal({ site, activities, deps, onClose }) {
  const { act } = useStore();
  const [note, setNote] = useState('');
  const res = useMemo(() => baselineChecks(site, activities, deps), [site, activities, deps]);

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-xl"
      title={`Set baseline for ${site.name}`}
      sub="The plan moves from Draft to Baseline R0. Planning fields lock; actuals and progress stay open."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!res.canBaseline}
            onClick={() => {
              act('baseline/set', { siteId: site.id, note: note.trim() });
              onClose();
            }}
          >
            Set baseline R0
          </Button>
        </>
      }
    >
      <ul className="divide-y divide-line rounded-xl border border-line">
        {res.checks.map((c) => (
          <li key={c.label} className="flex items-start gap-3 px-3.5 py-2.5 text-[13px]">
            {c.ok ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-good" />
            ) : c.level === 'warning' ? (
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" />
            ) : (
              <XCircle size={16} className="mt-0.5 shrink-0 text-bad" />
            )}
            <div className="min-w-0">
              <div className={cx('font-medium', !c.ok && c.level === 'error' && 'text-bad')}>{c.label}</div>
              <div className="text-xs text-ink-2">{c.detail}</div>
            </div>
          </li>
        ))}
      </ul>
      {res.errors > 0 ? (
        <p className="mt-3 text-[13px] text-bad">
          {res.errors} check{res.errors === 1 ? '' : 's'} must pass before the baseline can be set.
        </p>
      ) : res.warnings > 0 ? (
        <p className="mt-3 text-[13px] text-warn">Warnings do not block the baseline, but they will show on the dashboard.</p>
      ) : null}
      <Field label="Note (optional)" className="mt-4" htmlFor="bl-note">
        <Textarea id="bl-note" className="min-h-16" placeholder="e.g. Approved at kickoff review" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <p className="mt-3 text-xs text-ink-3">Locked after baseline: scope quantity, unit, offset, duration, weight, scope owner, dependencies and the activity list itself.</p>
    </Modal>
  );
}

const DIFF_FIELDS = ['quantity', 'currentQty', 'unit', 'offset', 'duration', 'weight', 'scopeOwner'];

export function diffSnapshots(from, to) {
  const a = new Map(from.activities.map((x) => [x.id, x]));
  const b = new Map(to.activities.map((x) => [x.id, x]));
  const added = to.activities.filter((x) => !a.has(x.id));
  const removed = from.activities.filter((x) => !b.has(x.id));
  const changed = [];
  for (const x of to.activities) {
    const old = a.get(x.id);
    if (!old) continue;
    for (const f of DIFF_FIELDS) {
      if (old[f] !== x[f] && !(old[f] == null && x[f] == null)) changed.push({ act: x, field: f, from: old[f], to: x[f] });
    }
  }
  return { added, removed, changed };
}

export function HistoryDrawer({ site, activities, deps, onClose }) {
  const { state } = useStore();
  const revs = state.baselines.filter((b) => b.siteId === site.id).sort((x, y) => x.revision - y.revision);
  const [base, setBase] = useState('original');
  const current = useMemo(() => snapshotSite(site, activities, deps), [site, activities, deps]);
  const ref = base === 'original' ? revs[0] : revs.at(-1);
  const diff = ref ? diffSnapshots(ref.snapshot, current) : null;

  return (
    <Drawer open onClose={onClose} width="w-[560px]" title="Baseline and revisions" sub={`${site.name}. The original baseline is kept for ever.`}>
      {revs.length === 0 ? (
        <p className="text-[13px] text-ink-2">This site is still a draft. Set the baseline to start its history.</p>
      ) : (
        <>
          <ol className="relative mb-6 ml-2 border-l border-line pl-5">
            {revs.map((r) => {
              const crs = state.changeRequests.filter((c) => r.crIds?.includes(c.id));
              return (
                <li key={r.id} className="mb-4 last:mb-0">
                  <span className={cx('absolute -left-[5px] mt-1.5 size-2.5 rounded-full ring-4 ring-white', r.revision === 0 ? 'bg-brand' : 'bg-warn')} />
                  <div className="flex items-center gap-2">
                    <Chip tone={r.revision === 0 ? 'brand' : 'warn'}>{r.label}</Chip>
                    <span className="text-xs text-ink-3">
                      {fmtDateTime(r.at)} · {personName(state, r.by)}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px]">{r.note}</p>
                  {crs.map((c) => (
                    <p key={c.id} className="text-xs text-ink-2">
                      Approved by {personName(state, c.decidedBy)}
                      {c.linkedDrawing ? ` · drawing ${c.linkedDrawing}` : ''}
                    </p>
                  ))}
                </li>
              );
            })}
          </ol>

          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Version diff</h3>
            <Segmented
              size="sm"
              value={base}
              onChange={setBase}
              options={[
                { key: 'original', label: 'vs original R0' },
                { key: 'current', label: `vs latest ${revs.at(-1).label}` },
              ]}
            />
          </div>
          <p className="mb-3 text-xs text-ink-3">Current plan compared with {ref.label}. Attach this list to an extension-of-time claim.</p>
          {diff.added.length + diff.removed.length + diff.changed.length === 0 ? (
            <p className="rounded-lg bg-panel px-3 py-4 text-center text-[13px] text-ink-2">No differences.</p>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line text-[13px]">
              {diff.added.map((x) => (
                <li key={`a${x.id}`} className="flex items-center gap-2.5 px-3 py-2">
                  <Plus size={14} className="text-good" />
                  <span className="code text-ink-3">{x.code}</span>
                  <span className="flex-1 truncate">{x.name}</span>
                  <span className="text-xs text-good">added</span>
                </li>
              ))}
              {diff.removed.map((x) => (
                <li key={`r${x.id}`} className="flex items-center gap-2.5 px-3 py-2">
                  <Minus size={14} className="text-bad" />
                  <span className="code text-ink-3">{x.code}</span>
                  <span className="flex-1 truncate line-through decoration-ink-3">{x.name}</span>
                  <span className="text-xs text-bad">removed</span>
                </li>
              ))}
              {diff.changed.map((c, i) => (
                <li key={`c${i}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 px-3 py-2">
                  <span className="code text-ink-3">{c.act.code}</span>
                  <span className="truncate">
                    {c.act.name} <span className="text-ink-3">· {FIELD_LABEL[c.field]}</span>
                  </span>
                  <span className="text-xs tabular-nums">
                    <span className="text-ink-3 line-through">{displayValue(c.field, c.from)}</span> → <span className="font-medium text-warn">{displayValue(c.field, c.to)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Drawer>
  );
}
