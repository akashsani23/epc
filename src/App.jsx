import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { StoreProvider } from './store/store';
import { AuthProvider, RequireAuth } from './auth/auth';
import Login from './pages/login/Login';
import AppShell from './components/layout/AppShell';
import Projects from './pages/Projects';
import NewProject from './pages/NewProject';
import SiteSetup from './pages/site/SiteSetup';
import Team from './pages/Team';
import ChangeRequests from './pages/ChangeRequests';
import Audit from './pages/Audit';
import Libraries from './pages/Libraries';
import Upcoming from './pages/Upcoming';
import Dashboard from './pages/dashboard/Dashboard';
import NotFound from './pages/NotFound';

/** The dashboard is the project home; keep old /dashboard links working. */
function ToProjectHome() {
  const { projectId } = useParams();
  const { search } = useLocation();
  return <Navigate to={{ pathname: `/p/${projectId}`, search }} replace />;
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <AuthProvider>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/projects" replace />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/new" element={<NewProject />} />
            <Route path="libraries" element={<Libraries />} />
            <Route path="p/:projectId">
              <Route index element={<Dashboard />} />
              <Route path="sites/:siteId" element={<SiteSetup />} />
              <Route path="team" element={<Team />} />
              <Route path="changes" element={<ChangeRequests />} />
              <Route path="audit" element={<Audit />} />
              <Route path="dashboard" element={<ToProjectHome />} />
              {['plan', 'procurement', 'documents', 'logs', 'client-link'].map((k) => (
                <Route key={k} path={k} element={<Upcoming which={k} />} />
              ))}
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </AuthProvider>
      </BrowserRouter>
    </StoreProvider>
  );
}
