import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { COMMON_LIBRARY, LIBRARY } from '../../data/library';
import { activityFromLibrary } from '../../store/factory';
import { DISCIPLINES, SCOPE_OWNERS, SECTION_LABEL, UNITS } from '../../config/ladders';
import { useStore } from '../../store/store';
import { cx, uid } from '../../lib/util';
import { Button, Input, LabeledInput, LabeledSelect, Modal } from '../../components/ui';

function libraryFor(site, section) {
  if (site.kind === 'common') return COMMON_LIBRARY[section].map((x) => ({ ...x, section }));
  return LIBRARY[section];
}

/** Pick activities from the default library that this site does not have yet. */
export function AddFromLibraryModal({ site, section, activities, groups, nextOrder, onAdd, onClose }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(new Set());
  const have = new Set(activities.map((a) => a.libraryCode).filter(Boolean));
  const groupLabel = Object.fromEntries(groups.map((g) => [g.key, g.label]));

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return libraryFor(site, section).filter((x) => !have.has(x.code) && (!needle || `${x.code} ${x.name}`.toLowerCase().includes(needle)));
  }, [site, section, q, activities]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (code) => {
    const n = new Set(picked);
    if (n.has(code)) n.delete(code);
    else n.add(code);
    setPicked(n);
  };

  const add = () => {
    const chosen = rows.filter((r) => picked.has(r.code));
    onAdd(chosen.map((r, i) => activityFromLibrary(site, r, nextOrder(r) + i)));
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-2xl"
      title={`Add from library · ${SECTION_LABEL[section]}`}
      sub="Codes come from the library, never free text. Only activities this site does not have are listed."
      footer={
        <>
          <span className="mr-auto self-center text-[13px] text-ink-2">{picked.size} selected</span>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!picked.size} onClick={add}>
            Add {picked.size || ''} {picked.size === 1 ? 'activity' : 'activities'}
          </Button>
        </>
      }
    >
      <div className="relative mb-3">
        <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
        <Input className="pl-9" placeholder="Search code or name" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="scroll-thin max-h-[50vh] overflow-y-auto rounded-lg border border-line">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-ink-3">Every library activity for this section is already on the site. Use “Custom activity” for anything else.</p>
        ) : (
          rows.map((r) => (
            <label key={r.code} className={cx('flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2 text-[13px] last:border-0', picked.has(r.code) ? 'bg-brand-tint' : 'hover:bg-panel')}>
              <input type="checkbox" className="accent-[var(--color-brand)]" checked={picked.has(r.code)} onChange={() => toggle(r.code)} />
              <span className="code w-20 shrink-0 text-ink-3">{r.code}</span>
              <span className="flex-1 truncate font-medium">{r.name}</span>
              <span className="w-44 truncate text-xs text-ink-2">{groupLabel[r.phase ?? r.group] ?? r.group}</span>
              <span className="w-14 text-right text-xs text-ink-3 tabular-nums">{r.weight}%</span>
            </label>
          ))
        )}
      </div>
    </Modal>
  );
}

/** A site-only activity. Code is generated (CUS-…), never typed. */
export function CustomActivityModal({ site, section, activities, groups, nextOrder, onAdd, onClose }) {
  const { state } = useStore();
  const prefix = section === 'execution' ? 'CUS-' : section === 'procurement' ? 'CUS-P' : 'CUS-D';
  const used = activities.filter((a) => a.code.startsWith(prefix)).map((a) => Number(a.code.slice(prefix.length)) || 0);
  const code = `${prefix}${String((used.length ? Math.max(...used) : 0) + 1).padStart(section === 'execution' ? 3 : 2, '0')}`;

  const [f, setF] = useState({
    name: '',
    group: groups[0]?.key ?? '',
    discipline: 'Civil',
    unit: section === 'documentation' ? 'Doc' : 'Nos',
    quantity: section === 'documentation' ? 1 : '',
    offset: 0,
    duration: 1,
    ownerId: '',
    scopeOwner: 'our',
    externalParty: '',
    weight: '',
  });
  const [tried, setTried] = useState(false);
  const errors = {
    name: !f.name.trim() && 'Required',
    quantity: section !== 'documentation' && !(Number(f.quantity) > 0) && 'Above 0',
    offset: !(Number.isInteger(Number(f.offset)) && Number(f.offset) >= 0) && 'Whole days ≥ 0',
    duration: !(Number.isInteger(Number(f.duration)) && Number(f.duration) >= 0) && 'Whole days ≥ 0',
    weight: f.scopeOwner === 'our' && f.weight !== '' && !(Number(f.weight) >= 0) && 'Number',
  };
  const ok = !Object.values(errors).some(Boolean);

  const submit = () => {
    setTried(true);
    if (!ok) return;
    const base = activityFromLibrary(
      site,
      {
        code,
        section,
        name: f.name.trim(),
        phase: section === 'execution' ? f.group : null,
        group: section !== 'execution' ? f.group : null,
        discipline: f.discipline,
        unit: f.unit,
        quantity: Number(f.quantity) || 1,
        offset: Number(f.offset),
        duration: Number(f.duration),
        weight: f.scopeOwner === 'our' ? Number(f.weight) || 0 : 0,
        progressMethod: section === 'execution' ? (['Lot', 'Job', 'Set'].includes(f.unit) ? 'status' : 'quantity') : 'status',
        scales: false,
      },
      nextOrder({ phase: f.group, group: f.group }),
    );
    onAdd([{ ...base, id: uid('act'), libraryCode: null, ownerId: f.ownerId || null, scopeOwner: f.scopeOwner, externalParty: f.externalParty }]);
    onClose();
  };

  const e = (k) => (tried ? errors[k] || undefined : undefined);
  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-xl"
      title={`Custom activity · ${SECTION_LABEL[section]}`}
      sub={`Gets code ${code}. Edits here affect only ${site.name}.`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>
            Add activity
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <LabeledInput label="Name" value={f.name} error={e('name')} onChange={(ev) => setF({ ...f, name: ev.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <LabeledSelect label={section === 'execution' ? 'Phase' : 'Group'} value={f.group} onChange={(ev) => setF({ ...f, group: ev.target.value })}>
            {groups.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </LabeledSelect>
          <LabeledSelect label="Discipline" value={f.discipline} onChange={(ev) => setF({ ...f, discipline: ev.target.value })}>
            {DISCIPLINES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </LabeledSelect>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {section !== 'documentation' && (
            <>
              <LabeledSelect label="Unit" value={f.unit} onChange={(ev) => setF({ ...f, unit: ev.target.value })}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </LabeledSelect>
              <LabeledInput label="Quantity" inputMode="decimal" value={f.quantity} error={e('quantity')} onChange={(ev) => setF({ ...f, quantity: ev.target.value })} />
            </>
          )}
          <LabeledInput label="Offset (days)" inputMode="numeric" value={f.offset} error={e('offset')} onChange={(ev) => setF({ ...f, offset: ev.target.value })} />
          <LabeledInput label="Duration (days)" inputMode="numeric" value={f.duration} error={e('duration')} hint="0 = milestone" onChange={(ev) => setF({ ...f, duration: ev.target.value })} />
        </div>
        <div className="grid grid-cols-[1fr_1fr_110px] gap-3">
          <LabeledSelect label="Responsible person" value={f.ownerId} onChange={(ev) => setF({ ...f, ownerId: ev.target.value })}>
            <option value="">Unassigned</option>
            {state.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </LabeledSelect>
          <LabeledSelect label="Scope owner" value={f.scopeOwner} onChange={(ev) => setF({ ...f, scopeOwner: ev.target.value })}>
            {SCOPE_OWNERS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </LabeledSelect>
          <LabeledInput label="Weight %" inputMode="decimal" disabled={f.scopeOwner !== 'our'} value={f.scopeOwner === 'our' ? f.weight : 0} error={e('weight')} onChange={(ev) => setF({ ...f, weight: ev.target.value })} />
        </div>
        {f.scopeOwner !== 'our' && <LabeledInput label="Responsible party" placeholder="Client, utility or vendor name" value={f.externalParty} onChange={(ev) => setF({ ...f, externalParty: ev.target.value })} />}
      </div>
    </Modal>
  );
}
