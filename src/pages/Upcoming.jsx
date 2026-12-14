import { useParams } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { useProject } from '../store/selectors';
import { PageHeader } from '../components/PageHeader';
import { Card, Empty } from '../components/ui';

const COPY = {
  dashboard: ['Project dashboard', 'Planned vs actual S-curve, progress by site and section, external dependencies, delay attribution and the site watch-list.'],
  plan: ['Plan view', 'Gantt per site with baseline ghost bars, today line, dependency arrows drawn bar to bar, conflict warnings, approval gate and auto-schedule preview.'],
  procurement: ['Procurement', 'Items by stage (derived from the data), PO and delivery lots, quantity change control, PO values and payments.'],
  documents: ['Documents', 'Drawing and document register with revisions, status ladder, health and Not Applicable handling.'],
  logs: ['Site logs', 'Daily progress, manpower, material in/out and stock, issues, NCR, safety and sub-vendors, with approvals.'],
  'client-link': ['Client link', 'A signed, expiring, revocable view-only dashboard for the client, served from its own limited data set.'],
};

export default function Upcoming({ which }) {
  const { projectId } = useParams();
  const { project } = useProject(projectId);
  const [title, body] = COPY[which];
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader crumbs={[{ label: 'Projects', to: '/projects' }, { label: project?.name ?? 'Project', to: `/p/${projectId}` }, { label: title }]} title={title} />
      <Card>
        <Empty icon={Hammer} title="Being built next">
          {body}
        </Empty>
      </Card>
    </div>
  );
}
