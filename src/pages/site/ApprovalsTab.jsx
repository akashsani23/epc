import { ShieldCheck } from 'lucide-react';
import { useStore } from '../../store/store';
import { ownerOf } from '../../store/selectors';
import { APPROVAL_STATUS } from '../../config/ladders';
import { addDays, diffDays, fmtDate, todayISO } from '../../lib/dates';
import { plannedDates } from '../../lib/schedule';
import { cx } from '../../lib/util';
import { Chip, Empty } from '../../components/ui';

export function approvalAlert(site, a, today = todayISO()) {
  const ap = a.approval ?? {};
  if (ap.status === 'approved') {
    if (!ap.validUntil) return { tone: 'good', label: 'Approved' };
    const left = diffDays(today, ap.validUntil);
    if (left < 0) return { tone: 'bad', label: `Expired ${-left}d ago` };
    if (left <= 30) return { tone: 'warn', label: `Expires in ${left}d` };
    return { tone: 'good', label: 'Valid' };
  }
  const due = plannedDates(site, a).finish;
  const late = diffDays(due, today);
  if (late > 0) return { tone: 'bad', label: `Overdue ${late}d` };
  if (late > -7) return { tone: 'warn', label: 'Due this week' };
  return { tone: 'neutral', label: ap.status === 'not_applied' ? 'Not applied' : 'In process' };
}

const cell = 'h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-[13px] hover:border-line-2 hover:bg-white focus:border-brand focus:bg-white focus:outline-none disabled:hover:border-transparent disabled:hover:bg-transparent';

export default function ApprovalsTab({ site, activities, editable }) {
  const { act, state } = useStore();
  const rows = activities.filter((a) => a.approval).sort((x, y) => x.order - y.order);
  const today = todayISO();

  const patch = (a, p) => {
    const next = { ...a.approval, ...p };
    if (p.status === 'approved' && !next.approvalDate) next.approvalDate = today;
    if (p.status === 'approved' || p.approvalDate) {
      if (next.approvalDate && next.validityDays && (!a.approval.validUntil || p.approvalDate)) next.validUntil = addDays(next.approvalDate, Number(next.validityDays));
    }
    if (p.status && p.status !== 'not_applied' && !next.applicationDate) next.applicationDate = today;
    act('activity/update', { id: a.id, patch: { approval: next } });
  };

  if (!rows.length) {
    return (
      <Empty icon={ShieldCheck} title="No statutory approvals on this site">
        Approvals sit in their own phase inside Execution. Add them from the library on the Execution tab.
      </Empty>
    );
  }

  const cols = 'minmax(220px,1.3fr) minmax(170px,1fr) 128px 130px minmax(160px,1fr) 128px 128px 120px 140px';

  return (
    <div className="scroll-thin overflow-x-auto">
      <div className="min-w-[1260px]">
        <div className="grid items-center gap-2 border-b border-line bg-panel px-4 py-2 text-[11px] font-semibold tracking-wide text-ink-2 uppercase" style={{ gridTemplateColumns: cols }}>
          <span>Approval</span>
          <span>Authority</span>
          <span>Applied on</span>
          <span>Status</span>
          <span>Query</span>
          <span>Approved on</span>
          <span>Valid until</span>
          <span>Alert</span>
          <span>Responsible</span>
        </div>
        {rows.map((a) => {
          const ap = a.approval;
          const alert = approvalAlert(site, a, today);
          const person = ownerOf(state, a);
          const due = plannedDates(site, a).finish;
          return (
            <div key={a.id} className="grid items-center gap-2 border-b border-line/70 px-4 py-2 text-[13px]" style={{ gridTemplateColumns: cols }}>
              <div className="min-w-0">
                <div className="truncate font-medium">{a.name}</div>
                <div className="text-[11px] text-ink-3">
                  <span className="code">{a.code}</span> · plan by {fmtDate(due)}
                </div>
              </div>
              <input key={`au-${ap.authority}`} aria-label={`Authority for ${a.name}`} className={cell} disabled={!editable} defaultValue={ap.authority} onBlur={(e) => e.target.value !== ap.authority && patch(a, { authority: e.target.value })} />
              <input aria-label={`Application date for ${a.name}`} type="date" className={cell} disabled={!editable} value={ap.applicationDate ?? ''} onChange={(e) => patch(a, { applicationDate: e.target.value })} />
              <select aria-label={`Status of ${a.name}`} className={cx(cell, 'font-medium', ap.status === 'approved' ? 'text-good' : ap.status === 'under_query' ? 'text-warn' : '')} disabled={!editable} value={ap.status} onChange={(e) => patch(a, { status: e.target.value })}>
                {APPROVAL_STATUS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input key={`q-${ap.queryStatus}`} aria-label={`Query status for ${a.name}`} placeholder={ap.status === 'under_query' ? 'What was asked?' : '—'} className={cell} disabled={!editable} defaultValue={ap.queryStatus} onBlur={(e) => e.target.value !== ap.queryStatus && patch(a, { queryStatus: e.target.value })} />
              <input aria-label={`Approval date for ${a.name}`} type="date" className={cell} disabled={!editable || ap.status !== 'approved'} value={ap.approvalDate ?? ''} onChange={(e) => patch(a, { approvalDate: e.target.value })} />
              <input aria-label={`Valid until for ${a.name}`} type="date" className={cell} disabled={!editable || ap.status !== 'approved'} value={ap.validUntil ?? ''} onChange={(e) => patch(a, { validUntil: e.target.value })} />
              <Chip tone={alert.tone} dot>
                {alert.label}
              </Chip>
              <div className={cx('min-w-0 truncate', !person && 'text-warn')}>{person?.name ?? 'Unassigned'}</div>
            </div>
          );
        })}
        <p className="px-4 py-3 text-xs text-ink-3">
          Status ladder: Applied → Under query → Approved. Approving sets the validity from the authority's standard period; approvals can gate execution work through dependencies in the Plan view.
        </p>
      </div>
    </div>
  );
}
