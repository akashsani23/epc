import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Card, Empty } from '../components/ui';

export default function NotFound() {
  return (
    <Card className="mx-auto max-w-xl">
      <Empty
        icon={Compass}
        title="That page does not exist"
        action={
          <Link to="/projects" className="text-sm font-medium text-brand hover:underline">
            Back to projects
          </Link>
        }
      >
        The project or site may have been removed, or the link is wrong.
      </Empty>
    </Card>
  );
}
