import { useState } from 'react';
import { EXECUTION_PHASES, LIBRARY, LIBRARY_META } from '../data/library';
import { SECTIONS } from '../config/ladders';
import { fmtNum, round1 } from '../lib/util';
import { PageHeader } from '../components/PageHeader';
import { Card, Chip, Input, Tabs } from '../components/ui';

export default function Libraries() {
  const [tab, setTab] = useState('execution');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = LIBRARY[tab].filter((r) => !needle || `${r.code} ${r.name}`.toLowerCase().includes(needle));
  const phaseName = Object.fromEntries(EXECUTION_PHASES.map((p) => [p.code, `${p.code}. ${p.name}`]));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Activity libraries" meta={<Chip tone="brand">{LIBRARY_META.tier}</Chip>}>
        {LIBRARY_META.name} · basis {LIBRARY_META.basisMW} MW site · {LIBRARY.execution.length} execution activities in {EXECUTION_PHASES.length} phases, {LIBRARY.procurement.length} procurement items, {LIBRARY.documentation.length} documents
      </PageHeader>

      <div className="mb-5 grid grid-cols-5 gap-3">
        {EXECUTION_PHASES.map((p) => (
          <div key={p.code} className="rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-card">
            <div className="flex items-baseline justify-between">
              <span className="code text-ink-3">Phase {p.code}</span>
              <span className="text-sm font-semibold tabular-nums">{p.weight}%</span>
            </div>
            <div className="mt-0.5 truncate text-[13px] font-medium" title={p.name}>
              {p.name}
            </div>
            <div className="text-[11px] text-ink-3">{LIBRARY.execution.filter((a) => a.phase === p.code).length} activities</div>
          </div>
        ))}
      </div>

      <p className="mb-4 rounded-xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-[13px] text-warn">{LIBRARY_META.note} Quantities scale with each site's AC capacity when a site is set up.</p>

      <div className="flex items-end justify-between gap-4">
        <Tabs tabs={SECTIONS.map((s) => ({ key: s.key, label: s.label, badge: LIBRARY[s.key].length }))} value={tab} onChange={setTab} className="flex-1" />
        <Input aria-label="Search library" className="mb-2 h-8 w-56 text-[13px]" placeholder="Search code or name" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="grid grid-cols-[84px_1.6fr_1.2fr_70px_80px_64px_60px_1fr_70px] gap-3 border-b border-line bg-panel px-5 py-2 text-[11px] font-semibold tracking-wide text-ink-2 uppercase">
          <span>Code</span>
          <span>Name</span>
          <span>{tab === 'execution' ? 'Phase' : 'Group'}</span>
          <span>Unit</span>
          <span className="text-right">Qty @2MW</span>
          <span className="text-right">Offset</span>
          <span className="text-right">Days</span>
          <span className="text-right">Weight</span>
        </div>
        {rows.map((r) => (
          <div key={r.code} className="grid grid-cols-[84px_1.6fr_1.2fr_70px_80px_64px_60px_1fr_70px] items-center gap-3 border-b border-line/70 px-5 py-2 text-[13px] last:border-0">
            <span className="code text-ink-2">{r.code}</span>
            <span className="truncate font-medium">{r.name}</span>
            <span className="truncate text-ink-2">{tab === 'execution' ? phaseName[r.phase] : r.group}</span>
            <span className="text-ink-2">{r.unit}</span>
            <span className="text-right tabular-nums">{fmtNum(r.quantity)}</span>
            <span className="text-right tabular-nums">{r.offset}</span>
            <span className="text-right tabular-nums">{r.duration}</span>
            <span className="text-right font-medium tabular-nums">{round1(r.weight).toFixed(1)}%</span>
          </div>
        ))}
      </Card>
    </div>
  );
}
