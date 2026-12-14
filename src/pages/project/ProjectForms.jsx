import { useState } from 'react';
import { useStore } from '../../store/store';
import { Button, Drawer, LabeledInput, Modal } from '../../components/ui';

// Editing forms for a project and its sites, opened from the project dashboard.

export function SiteForm({ site, onClose }) {
  const { act } = useStore();
  const [f, setF] = useState({ ...site });
  const locked = site.baselineState === 'baseline';
  const save = () => {
    const patch = { code: f.code.toUpperCase(), name: f.name, location: f.location };
    if (!locked) Object.assign(patch, { planStart: f.planStart, targetCod: f.targetCod });
    if (!locked && site.kind !== 'common') Object.assign(patch, { acMW: Number(f.acMW) || '', dcMWp: Number(f.dcMWp) || '' });
    act('site/update', { id: site.id, patch });
    onClose();
  };
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Edit ${site.name}`}
      sub={locked ? 'Baselined: capacity and dates are part of the plan and are locked.' : 'Draft: every field can change.'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>Save site</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid grid-cols-[100px_1fr] gap-3">
          <LabeledInput label="Code" value={f.code} disabled={site.kind === 'common'} onChange={(e) => setF({ ...f, code: e.target.value })} />
          <LabeledInput label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </div>
        <LabeledInput label="Location" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
        {site.kind !== 'common' && (
          <div className="grid grid-cols-2 gap-3">
            <LabeledInput label="AC (MW)" inputMode="decimal" disabled={locked} value={f.acMW} onChange={(e) => setF({ ...f, acMW: e.target.value })} />
            <LabeledInput label="DC (MWp)" inputMode="decimal" disabled={locked} value={f.dcMWp} onChange={(e) => setF({ ...f, dcMWp: e.target.value })} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <LabeledInput label="Plan start (day 0)" type="date" disabled={locked} value={f.planStart} onChange={(e) => setF({ ...f, planStart: e.target.value })} />
          <LabeledInput label="Target COD" type="date" disabled={locked} value={f.targetCod} onChange={(e) => setF({ ...f, targetCod: e.target.value })} />
        </div>
      </div>
    </Drawer>
  );
}

export function ProjectForm({ project, onClose }) {
  const { act } = useStore();
  const [f, setF] = useState({ ...project });
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit project"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              act('project/update', { id: project.id, patch: { name: f.name, client: f.client, acMW: Number(f.acMW) || 0, dcMWp: Number(f.dcMWp) || 0, commonWeight: Number(f.commonWeight) || 0 } });
              onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <LabeledInput label="Project name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <LabeledInput label="Client" value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} />
        <div className="grid grid-cols-3 gap-3">
          <LabeledInput label="Total AC (MW)" inputMode="decimal" value={f.acMW} onChange={(e) => setF({ ...f, acMW: e.target.value })} />
          <LabeledInput label="Total DC (MWp)" inputMode="decimal" value={f.dcMWp} onChange={(e) => setF({ ...f, dcMWp: e.target.value })} />
          <LabeledInput label="Common weight %" inputMode="decimal" value={f.commonWeight} hint="Suggest from the cost share of common work" onChange={(e) => setF({ ...f, commonWeight: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}
