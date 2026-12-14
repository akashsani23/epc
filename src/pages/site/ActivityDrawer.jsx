import { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { useStore } from '../../store/store';
import { ownerOf } from '../../store/selectors';
import { DISCIPLINES, PROGRESS_METHODS, SCOPE_OWNERS, SECTION_LABEL } from '../../config/ladders';
import { plannedDates } from '../../lib/schedule';
import { fmtDate } from '../../lib/dates';
import { Button, Drawer, Field, LabeledInput, LabeledSelect, ScopeChip, Textarea } from '../../components/ui';

export default function ActivityDrawer({ site, activity, groups, editable, locked, onRequest, onClose }) {
  const { act, state } = useStore();
  const [f, setF] = useState({
    name: activity.name,
    discipline: activity.discipline,
    group: activity.section === 'execution' ? activity.phase : activity.group,
    progressMethod: activity.progressMethod,
    scopeOwner: activity.scopeOwner,
    externalParty: activity.externalParty ?? '',
    remarks: activity.remarks ?? '',
    priority: activity.doc?.priority ?? 'Medium',
  });
  const dates = plannedDates(site, activity);
  const person = ownerOf(state, activity);
  const fixedMethod = activity.section !== 'execution' || !!activity.approval;

  const save = () => {
    const patch = {
      name: f.name.trim() || activity.name,
      discipline: f.discipline,
      remarks: f.remarks,
      externalParty: f.externalParty,
    };
    if (activity.section === 'execution') patch.phase = f.group;
    else patch.group = f.group;
    if (!fixedMethod) patch.progressMethod = f.progressMethod;
    if (!locked) patch.scopeOwner = f.scopeOwner;
    if (activity.doc) patch.doc = { priority: f.priority };
    act('activity/update', { id: activity.id, patch });
    onClose();
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={activity.name}
      sub={`${activity.code} · ${SECTION_LABEL[activity.section]} · ${site.name}`}
      footer={
        editable ? (
          <>
            <Button
              variant="danger"
              icon={locked ? Lock : Trash2}
              className="mr-auto"
              onClick={() => {
                if (locked) return onRequest({ kind: 'remove', activity });
                if (window.confirm(`Remove ${activity.code} ${activity.name} from ${site.name}?`)) {
                  act('activity/remove', { id: activity.id });
                  onClose();
                }
              }}
            >
              {locked ? 'Request removal' : 'Remove'}
            </Button>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={save}>
              Save
            </Button>
          </>
        ) : null
      }
    >
      <div className="mb-5 grid grid-cols-3 gap-3 rounded-xl bg-panel p-3 text-xs">
        <div>
          <div className="text-ink-3">Planned start</div>
          <div className="mt-0.5 font-medium">{fmtDate(dates.start)}</div>
        </div>
        <div>
          <div className="text-ink-3">Planned finish</div>
          <div className="mt-0.5 font-medium">{activity.duration === 0 ? 'Milestone' : fmtDate(dates.finish)}</div>
        </div>
        <div>
          <div className="text-ink-3">Responsible</div>
          <div className="mt-0.5 truncate font-medium">
            {person?.name ?? 'Unassigned'}
          </div>
        </div>
      </div>

      <fieldset disabled={!editable} className="grid gap-4">
        <LabeledInput label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <LabeledSelect label={activity.section === 'execution' ? 'Phase' : 'Group'} value={f.group ?? ''} onChange={(e) => setF({ ...f, group: e.target.value })}>
            {groups.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </LabeledSelect>
          <LabeledSelect label="Discipline tag" value={f.discipline} onChange={(e) => setF({ ...f, discipline: e.target.value })}>
            {DISCIPLINES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </LabeledSelect>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {fixedMethod ? (
            <Field label="Progress method" hint={activity.section === 'procurement' ? 'Stage ladder, derived from the data' : 'Status ladder'}>
              <div className="flex h-9 items-center rounded-lg border border-line bg-panel px-3 text-sm text-ink-2">Status</div>
            </Field>
          ) : (
            <LabeledSelect label="Progress method" value={f.progressMethod} onChange={(e) => setF({ ...f, progressMethod: e.target.value })}>
              {PROGRESS_METHODS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </LabeledSelect>
          )}
          {activity.doc ? (
            <LabeledSelect label="Priority" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
              {['High', 'Medium', 'Low'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </LabeledSelect>
          ) : (
            <span />
          )}
        </div>

        <div className="rounded-xl border border-line p-3.5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Scope ownership</span>
            <ScopeChip owner={f.scopeOwner} />
          </div>
          {locked ? (
            <button type="button" onClick={() => onRequest({ kind: 'field', field: 'scopeOwner', activity })} className="flex w-full items-center gap-2 rounded-lg border border-dashed border-line-2 px-3 py-2 text-left text-[13px] text-ink-2 hover:border-warn hover:text-warn">
              <Lock size={13} /> Scope owner is locked by the baseline. Request a change.
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {SCOPE_OWNERS.map((s) => (
                <label key={s.key} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[13px] has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="scope" className="accent-[var(--color-brand)]" checked={f.scopeOwner === s.key} onChange={() => setF({ ...f, scopeOwner: s.key })} />
                  {s.label.replace(' scope', '')}
                </label>
              ))}
            </div>
          )}
          {f.scopeOwner !== 'our' && (
            <LabeledInput className="mt-3" label="Responsible party" placeholder="e.g. client, utility, vendor name" value={f.externalParty} onChange={(e) => setF({ ...f, externalParty: e.target.value })} />
          )}
          <p className="mt-2.5 text-xs text-ink-3">Client and third-party items carry weight 0. They keep plan dates, status and dependencies, and their delays are attributed to them.</p>
        </div>

        <Field label="Remarks" htmlFor="act-remarks">
          <Textarea id="act-remarks" value={f.remarks} onChange={(e) => setF({ ...f, remarks: e.target.value })} />
        </Field>
      </fieldset>
    </Drawer>
  );
}
