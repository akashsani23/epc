import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Check, GitPullRequestArrow, X } from 'lucide-react';
import { useStore } from '../store/store';
import { personName, useProject } from '../store/selectors';
import { fmtDateTime } from '../lib/dates';
import { cx, fmtNum } from '../lib/util';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, Chip, Empty, Field, Modal, Segmented, Textarea } from '../components/ui';
import { FIELD_LABEL, displayValue } from './site/ChangeRequestModal';
import NotFound from './NotFound';

function Decide({ cr, decision, summary, onClose }) {
  const { act } = useStore();
  const [note, setNote] = useState('');
  const reject = decision === 'rejected';
  return (
    <Modal
      open
      onClose={onClose}
      title={reject ? 'Reject change request' : 'Approve change request'}
      sub={summary}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant={reject ? 'danger' : 'primary'}
            disabled={reject && note.trim().length < 3}
            onClick={() => {
              act('cr/decide', { id: cr.id, decision, note: note.trim(), summary });
              onClose();
            }}
          >
            {reject ? 'Reject' : 'Approve and stamp revision'}
          </Button>
        </>
      }
    >
      {!reject && (
        <p className="mb-4 rounded-lg bg-brand-tint px-3 py-2.5 text-[13px] text-brand-700">
          {cr.field === 'currentQty'
            ? 'Procurement quantity only. The baseline quantity is kept and shown side by side. Execution quantities are not touched; review them on the Execution tab.'
            : 'The plan changes now and the site gets a new revision number. The original baseline is kept, so variance can still be compared against R0.'}
        </p>
      )}
      <Field label={reject ? 'Reason (required)' : 'Note (optional)'} htmlFor="decide-note">
        <Textarea id="decide-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  );
}

export default function ChangeRequests() {
  const { projectId } = useParams();
  const { state } = useStore();
  const { project, sites } = useProject(projectId);
  const [filter, setFilter] = useState('pending');
  const [decide, setDecide] = useState(null);
  if (!project) return <NotFound />;

  const siteById = Object.fromEntries(sites.map((s) => [s.id, s]));
  const all = state.changeRequests.filter((c) => siteById[c.siteId]);
  const list = filter === 'all' ? all : all.filter((c) => c.status === filter);
  const count = (s) => all.filter((c) => c.status === s).length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader crumbs={[{ label: 'Projects', to: '/projects' }, { label: project.name, to: `/p/${projectId}` }, { label: 'Change requests' }]} title="Change requests">
        After a site is baselined, every change to a locked field, a procurement quantity or the activity list goes through here with a note, and waits for your approval.
      </PageHeader>

      <div className="mb-4">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'pending', label: `Pending · ${count('pending')}` },
            { key: 'approved', label: `Approved · ${count('approved')}` },
            { key: 'rejected', label: `Rejected · ${count('rejected')}` },
            { key: 'all', label: 'All' },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <Card>
          <Empty icon={GitPullRequestArrow} title={filter === 'pending' ? 'Nothing waiting for approval' : 'No requests here'}>
            Requests are raised from a locked cell on a baselined site.
          </Empty>
        </Card>
      ) : (
        <div className="grid gap-3">
          {list.map((c) => {
            const a = state.activities.find((x) => x.id === c.activityId) ?? c.payload;
            const s = siteById[c.siteId];
            const delta = typeof c.oldValue === 'number' && typeof c.newValue === 'number' ? c.newValue - c.oldValue : null;
            const summary =
              c.kind === 'field'
                ? `${a?.code} ${FIELD_LABEL[c.field]} ${displayValue(c.field, c.oldValue)} → ${displayValue(c.field, c.newValue)}`
                : `${c.kind === 'add' ? 'Add' : 'Remove'} ${a?.code} ${a?.name}`;
            return (
              <Card key={c.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
                      <Chip tone={c.status === 'pending' ? 'warn' : c.status === 'approved' ? 'good' : 'bad'} dot>
                        {c.status === 'pending' ? 'Pending approval' : c.status === 'approved' ? `Approved · R${c.revision}` : 'Rejected'}
                      </Chip>
                      <Link to={`/p/${projectId}/sites/${s.id}?tab=${a?.section ?? 'execution'}`} className="hover:text-ink">
                        <span className="code">{s.code}</span> {s.name}
                      </Link>
                      <span>· {fmtDateTime(c.at)}</span>
                    </div>
                    <div className="mt-1.5 text-[15px] font-semibold">
                      <span className="code mr-2 text-ink-3">{a?.code}</span>
                      {a?.name}
                    </div>
                  </div>
                  {c.status === 'pending' && (
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" variant="danger" icon={X} onClick={() => setDecide({ cr: c, decision: 'rejected', summary })}>
                        Reject
                      </Button>
                      <Button size="sm" variant="primary" icon={Check} onClick={() => setDecide({ cr: c, decision: 'approved', summary })}>
                        Approve
                      </Button>
                    </div>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-[1fr_1.4fr] gap-5">
                  {c.kind === 'field' ? (
                    <div className="flex items-center gap-3 rounded-lg bg-panel px-3 py-2.5">
                      <div>
                        <div className="text-[11px] text-ink-3">{FIELD_LABEL[c.field]}</div>
                        <div className="text-base font-semibold tabular-nums text-ink-2 line-through decoration-ink-3/60">{displayValue(c.field, c.oldValue)}</div>
                      </div>
                      <ArrowRight size={16} className="text-ink-3" />
                      <div>
                        <div className="text-[11px] text-ink-3">Requested</div>
                        <div className="text-base font-semibold text-warn tabular-nums">{displayValue(c.field, c.newValue)}</div>
                      </div>
                      {delta != null && (
                        <span className="ml-auto text-xs font-medium text-warn tabular-nums">
                          {delta >= 0 ? '+' : ''}
                          {fmtNum(delta, Number.isInteger(delta) ? 0 : 1)}
                          {c.oldValue ? ` (${((delta / c.oldValue) * 100).toFixed(1)}%)` : ''}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className={cx('rounded-lg px-3 py-2.5 text-[13px] font-medium', c.kind === 'add' ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
                      {c.kind === 'add' ? `Add to the plan · ${c.payload?.duration} days, weight ${c.payload?.weight}%` : 'Remove from the plan'}
                    </div>
                  )}
                  <div className="text-[13px]">
                    <p>“{c.note}”</p>
                    <p className="mt-1 text-xs text-ink-3">
                      Raised by {personName(state, c.requestedBy)}
                      {c.linkedDrawing ? ` · drawing ${c.linkedDrawing}` : ''}
                    </p>
                    {c.status !== 'pending' && (
                      <p className="mt-1 text-xs text-ink-3">
                        {c.status === 'approved' ? 'Approved' : 'Rejected'} by {personName(state, c.decidedBy)} · {fmtDateTime(c.decidedAt)}
                        {c.decisionNote ? ` · “${c.decisionNote}”` : ''}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {decide && <Decide {...decide} onClose={() => setDecide(null)} />}
    </div>
  );
}
