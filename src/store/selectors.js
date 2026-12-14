import { useMemo } from 'react';
import { useStore } from './store';
import { groupBy } from '../lib/util';
import { buildProgressCtx } from '../lib/progress';

export { buildProgressCtx };

export function useProgressCtx() {
  const { state } = useStore();
  return useMemo(() => buildProgressCtx(state), [state]);
}

export function useProject(projectId) {
  const { state } = useStore();
  return useMemo(() => {
    const project = state.projects.find((p) => p.id === projectId) ?? null;
    const sites = state.sites
      .filter((s) => s.projectId === projectId)
      .sort((a, b) => (a.kind === 'common') - (b.kind === 'common') || a.code.localeCompare(b.code));
    const siteIds = new Set(sites.map((s) => s.id));
    const activities = state.activities.filter((a) => siteIds.has(a.siteId));
    const activitiesBySite = groupBy(activities, 'siteId');
    return { project, sites, activities, activitiesBySite };
  }, [state.projects, state.sites, state.activities, projectId]);
}

/** The person responsible for an activity, or null when unassigned. */
export function ownerOf(state, activity) {
  return activity?.ownerId ? state.people.find((p) => p.id === activity.ownerId) ?? null : null;
}

export function personName(state, id) {
  return state.people.find((p) => p.id === id)?.name ?? '—';
}
