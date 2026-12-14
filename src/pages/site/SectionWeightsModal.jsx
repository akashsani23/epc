import { useState } from 'react';
import { useStore } from '../../store/store';
import { SECTIONS } from '../../config/ladders';
import { cx, round1 } from '../../lib/util';
import { Button, LabeledInput, Modal } from '../../components/ui';

export default function SectionWeightsModal({ site, onClose }) {
  const { act } = useStore();
  const [w, setW] = useState({ ...site.sectionWeights });
  const total = round1(SECTIONS.reduce((t, s) => t + (Number(w[s.key]) || 0), 0));
  const ok = Math.abs(total - 100) < 0.05;
  return (
    <Modal
      open
      onClose={onClose}
      title="Section weights"
      sub={`${site.name}. The three sections must add up to 100%.`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!ok}
            onClick={() => {
              act('site/update', { id: site.id, patch: { sectionWeights: Object.fromEntries(SECTIONS.map((s) => [s.key, Number(w[s.key]) || 0])) } });
              onClose();
            }}
          >
            Save weights
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3">
        {SECTIONS.map((s) => (
          <LabeledInput key={s.key} label={`${s.label} %`} inputMode="decimal" value={w[s.key]} onChange={(e) => setW({ ...w, [s.key]: e.target.value })} />
        ))}
      </div>
      <div className={cx('mt-4 flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium', ok ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
        <span>Total</span>
        <span className="tabular-nums">{total}%</span>
      </div>
      <p className="mt-3 text-xs text-ink-3">Indicative defaults are Documentation 5, Procurement 30 and Execution 65. Testing and commissioning sits inside Execution.</p>
    </Modal>
  );
}
