import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../../store/store';
import { SCOPE_LABEL, SCOPE_OWNERS, UNITS } from '../../config/ladders';
import { Button, Field, Input, Modal, Select, Textarea } from '../../components/ui';
import { fmtNum } from '../../lib/util';

export const FIELD_LABEL = {
  quantity: 'Scope quantity',
  currentQty: 'Procurement quantity',
  unit: 'Unit',
  offset: 'Offset (days)',
  duration: 'Duration (days)',
  weight: 'Weight %',
  scopeOwner: 'Scope owner',
};

export function displayValue(field, v) {
  if (field === 'scopeOwner') return SCOPE_LABEL[v] ?? v;
  if (field === 'weight') return `${v}%`;
  if (typeof v === 'number') return fmtNum(v, Number.isInteger(v) ? 0 : 1);
  return String(v ?? '—');
}

/**
 * Raise a change to a locked planning field (spec §10). kind:
 *  field  – change one field of one activity
 *  remove – take an activity out of the baselined plan
 *  add    – add an activity (payload holds the new record)
 */
export default function ChangeRequestModal({ site, activity, field, kind = 'field', payload, onClose }) {
  const { act } = useStore();
  const current = field === 'currentQty' ? activity?.proc?.currentQty : activity?.[field];
  const [value, setValue] = useState(current ?? '');
  const [note, setNote] = useState('');
  const [drawing, setDrawing] = useState('');
  const [tried, setTried] = useState(false);

  const isNum = ['quantity', 'currentQty', 'offset', 'duration', 'weight'].includes(field);
  const parsed = isNum ? Number(value) : value;
  const valueOk = kind !== 'field' || (isNum ? value !== '' && !Number.isNaN(parsed) && parsed >= 0 : !!value);
  const changed = kind !== 'field' || parsed !== current;
  const ok = valueOk && changed && note.trim().length >= 5;

  const subject = kind === 'add' ? payload : activity;
  const title = kind === 'add' ? 'Request to add an activity' : kind === 'remove' ? 'Request to remove an activity' : `Request a change: ${FIELD_LABEL[field]}`;

  const submit = () => {
    setTried(true);
    if (!ok) return;
    const delta = isNum && typeof current === 'number' ? parsed - current : null;
    act('cr/raise', {
      cr: {
        siteId: site.id,
        activityId: kind === 'add' ? payload.id : activity.id,
        kind,
        field: kind === 'field' ? field : null,
        oldValue: kind === 'field' ? current : null,
        newValue: kind === 'field' ? parsed : null,
        payload: kind === 'add' ? payload : null,
        note: note.trim(),
        linkedDrawing: drawing.trim(),
      },
      summary:
        kind === 'field'
          ? `${subject.code} ${FIELD_LABEL[field]} ${displayValue(field, current)} → ${displayValue(field, parsed)}${delta != null ? ` (${delta >= 0 ? '+' : ''}${fmtNum(delta, Number.isInteger(delta) ? 0 : 1)})` : ''}`
          : `${kind === 'add' ? 'Add' : 'Remove'} ${subject.code} ${subject.name}`,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      sub={`${subject.code} · ${subject.name} · ${site.name}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={tried && !ok}>
            Submit for approval
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {kind === 'field' && (
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
            <div className="rounded-lg border border-line bg-panel px-3 py-2.5">
              <div className="text-[11px] font-medium text-ink-2">Baseline value</div>
              <div className="mt-0.5 text-xl font-semibold tabular-nums">{displayValue(field, current)}</div>
              <div className="text-xs text-ink-3">{activity.unit}</div>
            </div>
            <div className="grid place-items-center text-ink-3">
              <ArrowRight size={18} />
            </div>
            <div className="rounded-lg border border-warn/50 bg-warn-soft/60 px-3 py-2">
              <label className="text-[11px] font-medium text-warn" htmlFor="cr-new">
                New value
              </label>
              {field === 'scopeOwner' ? (
                <Select id="cr-new" className="mt-1" value={value} onChange={(e) => setValue(e.target.value)}>
                  {SCOPE_OWNERS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              ) : field === 'unit' ? (
                <Select id="cr-new" className="mt-1" value={value} onChange={(e) => setValue(e.target.value)}>
                  {UNITS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </Select>
              ) : (
                <Input id="cr-new" inputMode="decimal" className="mt-1 h-8 border-0 bg-transparent px-0 text-xl font-semibold shadow-none focus:shadow-none" value={value} onChange={(e) => setValue(e.target.value)} />
              )}
              {isNum && valueOk && changed && typeof current === 'number' && (
                <div className="text-xs text-warn">
                  {parsed - current >= 0 ? '+' : ''}
                  {fmtNum(parsed - current, Number.isInteger(parsed - current) ? 0 : 1)}
                  {current ? `, ${(((parsed - current) / current) * 100).toFixed(1)}%` : ''}
                </div>
              )}
            </div>
          </div>
        )}
        {tried && kind === 'field' && !changed && <p className="-mt-2 text-xs text-bad">The new value is the same as the baseline.</p>}

        {kind === 'remove' && (
          <p className="rounded-lg bg-bad-soft px-3 py-2.5 text-[13px] text-bad">
            If approved, this activity and its dependencies leave the plan. The original baseline keeps it for ever, so variance can still be reported against R0.
          </p>
        )}
        {kind === 'add' && (
          <p className="rounded-lg bg-brand-tint px-3 py-2.5 text-[13px] text-brand-700">
            If approved, the activity joins the plan with offset {payload.offset}, duration {payload.duration} days and weight {payload.weight}%. Check the section total afterwards.
          </p>
        )}

        <Field label="Reason (required)" error={tried && note.trim().length < 5 ? 'Explain why the plan should change' : undefined} htmlFor="cr-note">
          <Textarea id="cr-note" value={note} placeholder="e.g. Revised layout adds two string rows" onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Field label="Linked drawing revision" htmlFor="cr-dwg">
          <Input id="cr-dwg" placeholder="Optional, e.g. DOC-04 R1" value={drawing} onChange={(e) => setDrawing(e.target.value)} />
        </Field>
        <p className="text-xs text-ink-3">Pending requests change no figure. On approval the plan updates and {site.name} gets a new revision number.</p>
      </div>
    </Modal>
  );
}
