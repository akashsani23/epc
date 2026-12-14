import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useStore } from '../store/store';
import { useProject } from '../store/selectors';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, LabeledInput, Modal } from '../components/ui';
import NotFound from './NotFound';

function AddPerson({ onClose }) {
  const { act } = useStore();
  const [f, setF] = useState({ name: '', email: '', phone: '' });
  const ok = f.name.trim().length > 1;
  return (
    <Modal
      open
      onClose={onClose}
      title="Add a person"
      sub="They can then be made responsible for activities on any site."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!ok}
            onClick={() => {
              act('person/add', { person: { ...f, name: f.name.trim() } });
              onClose();
            }}
          >
            Add person
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <LabeledInput label="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <LabeledInput label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <LabeledInput label="Phone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}

export default function Team() {
  const { projectId } = useParams();
  const { state } = useStore();
  const { project, activities } = useProject(projectId);
  const [adding, setAdding] = useState(false);
  if (!project) return <NotFound />;

  const load = new Map();
  for (const a of activities) if (a.ownerId) load.set(a.ownerId, (load.get(a.ownerId) ?? 0) + 1);
  const unassigned = activities.filter((a) => a.scopeOwner === 'our' && !a.ownerId).length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        crumbs={[{ label: 'Projects', to: '/projects' }, { label: project.name, to: `/p/${projectId}` }, { label: 'People' }]}
        title="People"
        actions={<Button icon={UserPlus} onClick={() => setAdding(true)}>Add person</Button>}
      >
        Everyone who can be made responsible for an activity. Pick the person on each activity row in site setup.
        {unassigned > 0 && <span className="text-warn"> {unassigned} in-scope activities on this project have no one yet.</span>}
      </PageHeader>

      <Card>
        <div className="grid grid-cols-[1.4fr_1.2fr_1fr_110px] gap-3 border-b border-line bg-panel px-5 py-2 text-[11px] font-semibold tracking-wide text-ink-2 uppercase">
          <span>Name</span>
          <span>Email</span>
          <span>Phone</span>
          <span className="text-right">Activities</span>
        </div>
        {state.people.map((p) => (
          <div key={p.id} className="grid grid-cols-[1.4fr_1.2fr_1fr_110px] items-center gap-3 border-b border-line/70 px-5 py-2 text-[13px] last:border-0">
            <span className="flex items-center gap-2.5 font-medium">
              <span className="grid size-7 place-items-center rounded-full bg-ink/[0.06] text-[11px] font-semibold text-ink-2">
                {p.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}
              </span>
              {p.name}
            </span>
            <span className="truncate text-ink-2">{p.email || '—'}</span>
            <span className="text-ink-2 tabular-nums">{p.phone || '—'}</span>
            <span className="text-right text-ink-2 tabular-nums">{load.get(p.id) ?? 0}</span>
          </div>
        ))}
      </Card>

      {adding && <AddPerson onClose={() => setAdding(false)} />}
    </div>
  );
}
