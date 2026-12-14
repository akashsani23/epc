import { Fragment, useState } from 'react';
import { ChevronRight, GripVertical, MoreHorizontal } from 'lucide-react';
import { useStore } from '../../store/store';
import { ownerOf } from '../../store/selectors';
import { SCOPE_OWNERS, UNITS } from '../../config/ladders';
import { plannedDates } from '../../lib/schedule';
import { fmtDate } from '../../lib/dates';
import { sectionWeightTotal } from '../../lib/validation';
import { cx, fmtNum, orderBetween, round1 } from '../../lib/util';
import { ScopeChip } from '../../components/ui';
import { LockedCell, NumCell, ReadCell, SelectCell, TextCell } from './cells';

const COLS = {
  execution: '22px 78px minmax(220px,1fr) 70px 84px 62px 58px 94px 94px 148px 74px 112px 30px',
  procurement: '22px 78px minmax(220px,1fr) 70px 92px 62px 58px 94px 94px 148px 74px 112px 30px',
  documentation: '22px 78px minmax(240px,1fr) 78px 62px 58px 94px 94px 148px 74px 112px 30px',
};

const SCOPE_OPTIONS = SCOPE_OWNERS.map((s) => ({ value: s.key, label: s.label.replace(' scope', '') }));

function groupKey(a) {
  return a.section === 'execution' ? a.phase : a.group;
}

export default function ActivityGrid({ site, section, rows, allInSection, groups, editable, locked, collapsed, onToggle, onOpen, onRequest, filtered }) {
  const { act, state } = useStore();
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);

  const total = sectionWeightTotal(allInSection);
  const isDocs = section === 'documentation';
  const isProc = section === 'procurement';
  const cols = COLS[section];

  const personOptions = [{ value: '', label: 'Unassigned' }, ...state.people.map((p) => ({ value: p.id, label: p.name }))];

  const update = (a, patch) => act('activity/update', { id: a.id, patch });

  const commitWeight = (a, n) => {
    const next = round1(total - (Number(a.weight) || 0) + (Number(n) || 0));
    if (next > 100.05) return `Section would total ${next}%. Above 100% cannot be saved.`;
    if (a.scopeOwner === 'our' && !(Number(n) > 0)) return 'In-scope activities need a weight above 0. Mark it out of scope instead.';
    update(a, { weight: Number(n) });
  };

  // Rows by group, in their stored order.
  const byGroup = new Map(groups.map((g) => [g.key, []]));
  for (const a of rows) {
    const k = groupKey(a);
    if (!byGroup.has(k)) byGroup.set(k, []);
    byGroup.get(k).push(a);
  }
  for (const list of byGroup.values()) list.sort((x, y) => x.order - y.order);

  const groupTotals = new Map();
  for (const a of allInSection) groupTotals.set(groupKey(a), round1((groupTotals.get(groupKey(a)) ?? 0) + (Number(a.weight) || 0)));
  const groupCounts = new Map();
  for (const a of allInSection) groupCounts.set(groupKey(a), (groupCounts.get(groupKey(a)) ?? 0) + 1);

  /** Move a row to sit before/after another row of the same group: one write. */
  const moveTo = (id, targetId, after) => {
    const a = allInSection.find((x) => x.id === id);
    const t = allInSection.find((x) => x.id === targetId);
    if (!a || !t || a.id === t.id || groupKey(a) !== groupKey(t)) return;
    const list = allInSection.filter((x) => groupKey(x) === groupKey(t) && x.id !== id).sort((x, y) => x.order - y.order);
    const i = list.findIndex((x) => x.id === targetId);
    const before = after ? list[i] : list[i - 1];
    const next = after ? list[i + 1] : list[i];
    update(a, { order: orderBetween(before?.order, next?.order) });
  };

  const moveBy = (a, dir) => {
    const list = allInSection.filter((x) => groupKey(x) === groupKey(a)).sort((x, y) => x.order - y.order);
    const i = list.findIndex((x) => x.id === a.id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    moveTo(a.id, list[j].id, dir > 0);
  };

  const canDrag = editable;

  return (
    <div className="scroll-thin overflow-x-auto">
      <div className="min-w-[1180px]" role="table" aria-label={`${section} activities`}>
        <div role="row" className="sticky top-0 z-10 grid items-center gap-2 border-b border-line bg-panel px-3 py-2 text-[11px] font-semibold tracking-wide text-ink-2 uppercase" style={{ gridTemplateColumns: cols }}>
          <span />
          <span className="px-2">Code</span>
          <span className="px-2">{isDocs ? 'Document' : isProc ? 'Item' : 'Activity'}</span>
          {isDocs ? <span className="px-2">Priority</span> : <span className="px-2">Unit</span>}
          {!isDocs && <span className="px-2 text-right">{isProc ? 'BOQ qty' : 'Quantity'}</span>}
          <span className="px-2 text-right">Offset</span>
          <span className="px-2 text-right">Days</span>
          <span className="px-2">Start</span>
          <span className="px-2">Finish</span>
          <span className="px-2">Responsible</span>
          <span className="px-2 text-right">Weight</span>
          <span className="px-2">Scope</span>
          <span />
        </div>

        {groups.map((g) => {
          const list = byGroup.get(g.key) ?? [];
          if (filtered && list.length === 0) return null;
          const open = !collapsed.has(g.key);
          return (
            <Fragment key={g.key}>
              <button
                type="button"
                onClick={() => onToggle(g.key)}
                aria-expanded={open}
                className="flex w-full items-center gap-2 border-b border-line bg-ground/60 px-3 py-2 text-left text-[13px] hover:bg-ground"
              >
                <ChevronRight size={15} className={cx('text-ink-3 transition-transform', open && 'rotate-90')} />
                <span className="font-semibold">{g.label}</span>
                <span className="text-xs text-ink-3">
                  {filtered ? `${list.length} of ${groupCounts.get(g.key) ?? 0}` : groupCounts.get(g.key) ?? 0} {isDocs ? 'documents' : isProc ? 'items' : 'activities'}
                </span>
                <span className="ml-auto text-xs text-ink-2">
                  subtotal <span className="font-semibold text-ink tabular-nums">{fmtNum(groupTotals.get(g.key) ?? 0, 1)}%</span>
                </span>
              </button>

              {open &&
                list.map((a) => {
                  const d = plannedDates(site, a);
                  const ext = a.scopeOwner !== 'our';
                  const person = ownerOf(state, a);
                  const qty = isProc ? a.proc?.currentQty ?? a.quantity : a.quantity;
                  const qtyChanged = isProc && a.proc && Number(a.proc.currentQty) !== Number(a.quantity);
                  const naDoc = isDocs && a.doc?.status === 'na';
                  const isDragging = drag === a.id;
                  return (
                    <div
                      key={a.id}
                      role="row"
                      onDragOver={(e) => {
                        if (!drag) return;
                        e.preventDefault();
                        const r = e.currentTarget.getBoundingClientRect();
                        setOver({ id: a.id, after: e.clientY > r.top + r.height / 2 });
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (drag && over) moveTo(drag, over.id, over.after);
                        setDrag(null);
                        setOver(null);
                      }}
                      className={cx(
                        'relative grid items-center gap-2 border-b border-line/70 px-3 py-1 text-[13px] transition-colors hover:bg-brand-tint/40',
                        ext && 'bg-ext-soft/25',
                        naDoc && 'opacity-55',
                        isDragging && 'opacity-40',
                      )}
                      style={{ gridTemplateColumns: cols }}
                    >
                      {over?.id === a.id && drag !== a.id && <span className={cx('pointer-events-none absolute right-3 left-3 h-0.5 rounded bg-brand', over.after ? '-bottom-px' : '-top-px')} />}
                      {ext && <span className="absolute top-0 bottom-0 left-0 w-[3px] bg-ext/60" aria-hidden />}

                      {canDrag ? (
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            setDrag(a.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragEnd={() => {
                            setDrag(null);
                            setOver(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              moveBy(a, -1);
                            }
                            if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              moveBy(a, 1);
                            }
                          }}
                          aria-label={`Reorder ${a.name}. Use arrow keys to move.`}
                          title="Drag to reorder, or focus and use the arrow keys"
                          className="grid h-7 cursor-grab place-items-center rounded text-ink-3/70 hover:bg-ink/5 hover:text-ink active:cursor-grabbing"
                        >
                          <GripVertical size={14} />
                        </button>
                      ) : (
                        <span />
                      )}

                      <span className="code truncate px-2 text-ink-2" title={a.libraryCode ? `Library ${a.libraryCode}` : 'Custom activity'}>
                        {a.code}
                      </span>

                      <div className="min-w-0">
                        {editable ? (
                          <TextCell label={`Name of ${a.code}`} value={a.name} onCommit={(v) => update(a, { name: v })} className="font-medium" />
                        ) : (
                          <ReadCell className="font-medium">{a.name}</ReadCell>
                        )}
                        <div className="flex items-center gap-1.5 truncate px-2 text-[11px] text-ink-3">
                          {a.discipline}
                          {a.duration === 0 && <span className="rounded bg-ink/[0.06] px-1 text-[10px] font-semibold tracking-wide text-ink-2 uppercase">Milestone</span>}
                          {naDoc && <span className="font-medium text-ink-2">· Not applicable</span>}
                        </div>
                      </div>

                      {isDocs ? (
                        <ReadCell muted>{a.doc?.priority}</ReadCell>
                      ) : !editable ? (
                        <ReadCell>{a.unit}</ReadCell>
                      ) : locked ? (
                        <LockedCell align="left" onRequest={() => onRequest({ kind: 'field', field: 'unit', activity: a })}>
                          {a.unit}
                        </LockedCell>
                      ) : (
                        <SelectCell label={`Unit of ${a.code}`} value={a.unit} options={UNITS} onChange={(v) => update(a, { unit: v })} />
                      )}

                      {!isDocs &&
                        (!editable ? (
                          <ReadCell align="right">{fmtNum(qty)}</ReadCell>
                        ) : locked ? (
                          <LockedCell onRequest={() => onRequest({ kind: 'field', field: isProc ? 'currentQty' : 'quantity', activity: a })} title={qtyChanged ? `Baseline ${fmtNum(a.quantity)}; changed through a request` : undefined}>
                            <span className={cx(qtyChanged && 'font-semibold text-warn')}>
                              {fmtNum(qty)}
                              {qtyChanged && '*'}
                            </span>
                          </LockedCell>
                        ) : (
                          <NumCell label={`Quantity of ${a.code}`} value={qty} min={0} onCommit={(n) => update(a, isProc ? { quantity: n, proc: { currentQty: n } } : { quantity: n })} />
                        ))}

                      {!editable ? (
                        <ReadCell align="right">{a.offset}</ReadCell>
                      ) : locked ? (
                        <LockedCell onRequest={() => onRequest({ kind: 'field', field: 'offset', activity: a })}>{a.offset}</LockedCell>
                      ) : (
                        <NumCell label={`Offset of ${a.code}`} value={a.offset} integer onCommit={(n) => update(a, { offset: n === '' ? 0 : n })} />
                      )}

                      {!editable ? (
                        <ReadCell align="right">{a.duration}</ReadCell>
                      ) : locked ? (
                        <LockedCell onRequest={() => onRequest({ kind: 'field', field: 'duration', activity: a })}>{a.duration}</LockedCell>
                      ) : (
                        <NumCell label={`Duration of ${a.code}`} value={a.duration} integer onCommit={(n) => update(a, { duration: n === '' ? 0 : n })} />
                      )}

                      <ReadCell muted className="rounded-md bg-ink/[0.03] py-1 text-xs">{fmtDate(d.start)}</ReadCell>
                      <ReadCell muted className="rounded-md bg-ink/[0.03] py-1 text-xs">{a.duration === 0 ? '◆ same day' : fmtDate(d.finish)}</ReadCell>

                      <div className="min-w-0">
                        {editable ? (
                          <SelectCell label={`Responsible person for ${a.code}`} value={a.ownerId ?? ''} options={personOptions} onChange={(v) => update(a, { ownerId: v || null })} className={cx('text-[13px]', !person && 'text-warn')} />
                        ) : (
                          <ReadCell className={cx(!person && 'text-warn')}>{person?.name ?? 'Unassigned'}</ReadCell>
                        )}
                      </div>

                      {ext ? (
                        <ReadCell align="right" muted className="text-xs" title="Locked at 0 for items not in our scope">
                          0 · locked
                        </ReadCell>
                      ) : !editable ? (
                        <ReadCell align="right">{fmtNum(a.weight, 1)}</ReadCell>
                      ) : locked ? (
                        <LockedCell onRequest={() => onRequest({ kind: 'field', field: 'weight', activity: a })}>{fmtNum(a.weight, 1)}</LockedCell>
                      ) : (
                        <NumCell label={`Weight of ${a.code}`} value={a.weight} step={0.1} onCommit={(n) => commitWeight(a, n)} />
                      )}

                      {editable && !locked ? (
                        <SelectCell label={`Scope of ${a.code}`} value={a.scopeOwner} options={SCOPE_OPTIONS} onChange={(v) => update(a, { scopeOwner: v })} className={cx('text-xs font-medium', ext ? 'text-ext' : 'text-brand-700')} />
                      ) : (
                        <div className="px-1">
                          <ScopeChip owner={a.scopeOwner} party={a.externalParty} />
                        </div>
                      )}

                      <button type="button" onClick={() => onOpen(a)} aria-label={`Details of ${a.name}`} className="grid h-7 place-items-center rounded text-ink-3 hover:bg-ink/5 hover:text-ink">
                        <MoreHorizontal size={16} />
                      </button>
                    </div>
                  );
                })}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
