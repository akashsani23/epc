import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useStore } from '../store/store';
import { personName, useProject } from '../store/selectors';
import { fmtDateTime } from '../lib/dates';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, Input } from '../components/ui';
import NotFound from './NotFound';

export default function Audit() {
  const { projectId } = useParams();
  const { state } = useStore();
  const { project, sites } = useProject(projectId);
  const [q, setQ] = useState('');
  if (!project) return <NotFound />;

  const siteName = Object.fromEntries(sites.map((s) => [s.id, s.code]));
  const needle = q.trim().toLowerCase();
  const rows = state.audit.filter((e) => e.projectId === projectId && (!needle || `${e.action} ${e.detail} ${personName(state, e.by)}`.toLowerCase().includes(needle)));

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['When', 'Who', 'Site', 'Action', 'Detail'].join(',')];
    for (const e of rows) lines.push([e.at, personName(state, e.by), siteName[e.siteId] ?? '', e.action, e.detail].map(esc).join(','));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.code}-audit-log.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        crumbs={[{ label: 'Projects', to: '/projects' }, { label: project.name, to: `/p/${projectId}` }, { label: 'Audit log' }]}
        title="Audit log"
        actions={<Button icon={Download} onClick={exportCsv}>Export CSV</Button>}
      >
        Every change is logged with who, when and why. Baselines, revisions and approvals are always covered.
      </PageHeader>
      <Input aria-label="Search the log" className="mb-4 max-w-sm" placeholder="Search action, detail or person" value={q} onChange={(e) => setQ(e.target.value)} />
      <Card>
        <div className="grid grid-cols-[170px_160px_60px_1fr] gap-4 border-b border-line bg-panel px-5 py-2 text-[11px] font-semibold tracking-wide text-ink-2 uppercase">
          <span>When</span>
          <span>Who</span>
          <span>Site</span>
          <span>What</span>
        </div>
        {rows.map((e) => (
          <div key={e.id} className="grid grid-cols-[170px_160px_60px_1fr] gap-4 border-b border-line/70 px-5 py-2.5 text-[13px] last:border-0">
            <span className="text-ink-2 tabular-nums">{fmtDateTime(e.at)}</span>
            <span>
              <span className="block truncate">{personName(state, e.by)}</span>
            </span>
            <span className="code text-ink-3">{siteName[e.siteId] ?? '—'}</span>
            <span>
              <span className="font-medium">{e.action}</span> <span className="text-ink-2">· {e.detail}</span>
            </span>
          </div>
        ))}
        {rows.length === 0 && <p className="px-5 py-8 text-center text-[13px] text-ink-3">No entries.</p>}
      </Card>
    </div>
  );
}
