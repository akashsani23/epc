import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { produce } from 'immer';
import { buildSeed } from './seed';
import { instantiateSite, snapshotSite } from './factory';
import { uid } from '../lib/util';
import { buildProgressCtx } from '../lib/progress';
import { liveSnapshot, sameSnapshot } from '../lib/snapshots';
import { todayISO } from '../lib/dates';

const KEY = 'epc-platform/state';
const SCHEMA = 6;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s?.schema === SCHEMA) return s;
    }
  } catch {
    /* fall through to seed */
  }
  return buildSeed();
}

function audit(d, state, action, detail, extra = {}) {
  d.audit.unshift({
    id: uid('au'),
    at: new Date().toISOString(),
    by: state.session.personId,
    action,
    detail,
    ...extra,
  });
}

function siteActs(d, siteId) {
  return d.activities.filter((a) => a.siteId === siteId);
}

function stampRevision(d, state, site, note, crIds) {
  site.revision = (site.revision ?? 0) + 1;
  d.baselines.push({
    id: uid('bl'),
    siteId: site.id,
    revision: site.revision,
    label: `R${site.revision}`,
    at: new Date().toISOString(),
    by: state.session.personId,
    note,
    crIds,
    snapshot: snapshotSite(site, siteActs(d, site.id), d.dependencies.filter((x) => x.siteId === site.id)),
  });
}

/** Apply an approved change request to the plan. */
function applyChange(d, cr) {
  if (cr.kind === 'add') {
    d.activities.push({ ...cr.payload });
    return;
  }
  if (cr.kind === 'remove') {
    d.activities = d.activities.filter((a) => a.id !== cr.activityId);
    d.dependencies = d.dependencies.filter((x) => x.predId !== cr.activityId && x.succId !== cr.activityId);
    return;
  }
  const a = d.activities.find((x) => x.id === cr.activityId);
  if (!a) return;
  if (cr.field === 'currentQty') {
    a.proc.currentQty = cr.newValue;
    a.proc.qtyRevision = (a.proc.qtyRevision ?? 0) + 1;
  } else {
    a[cr.field] = cr.newValue;
    if (cr.field === 'scopeOwner' && cr.newValue !== 'our') a.weight = 0;
  }
}

export const reducer = (state, action) =>
  produce(state, (d) => {
    const p = action.payload ?? {};
    switch (action.type) {
      case 'reset':
        return buildSeed();

      case 'project/create': {
        d.projects.push(p.project);
        for (const site of p.sites) {
          d.sites.push(site);
          d.activities.push(...instantiateSite(site));
        }
        audit(d, state, 'Project created', `${p.project.name}, ${p.sites.filter((s) => s.kind !== 'common').length} site(s)`, { projectId: p.project.id });
        return;
      }

      case 'project/update': {
        const pr = d.projects.find((x) => x.id === p.id);
        Object.assign(pr, p.patch);
        audit(d, state, 'Project updated', Object.keys(p.patch).join(', '), { projectId: p.id });
        return;
      }

      case 'site/update': {
        const s = d.sites.find((x) => x.id === p.id);
        Object.assign(s, p.patch);
        if (!p.silent) audit(d, state, 'Site updated', `${s.name}: ${Object.keys(p.patch).join(', ')}`, { projectId: s.projectId, siteId: s.id });
        return;
      }

      case 'activity/add': {
        d.activities.push(p.activity);
        const s = d.sites.find((x) => x.id === p.activity.siteId);
        audit(d, state, 'Activity added', `${p.activity.code} ${p.activity.name}`, { projectId: s.projectId, siteId: s.id });
        return;
      }

      case 'activity/update': {
        const a = d.activities.find((x) => x.id === p.id);
        if (!a) return;
        for (const [k, v] of Object.entries(p.patch)) {
          if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') Object.assign(a[k], v);
          else a[k] = v;
        }
        // Zero weight means not in our scope; out-of-scope is locked at 0.
        if (a.scopeOwner !== 'our') a.weight = 0;
        return;
      }

      case 'activity/remove': {
        const a = d.activities.find((x) => x.id === p.id);
        d.activities = d.activities.filter((x) => x.id !== p.id);
        d.dependencies = d.dependencies.filter((x) => x.predId !== p.id && x.succId !== p.id);
        const s = d.sites.find((x) => x.id === a?.siteId);
        if (a && s) audit(d, state, 'Activity removed', `${a.code} ${a.name}`, { projectId: s.projectId, siteId: s.id });
        return;
      }

      case 'activity/weights': {
        for (const { id, weight } of p.updates) {
          const a = d.activities.find((x) => x.id === id);
          if (a) a.weight = weight;
        }
        return;
      }

      case 'dep/add': {
        d.dependencies.push({ id: uid('dep'), ...p.dep });
        return;
      }

      case 'dep/remove': {
        d.dependencies = d.dependencies.filter((x) => x.id !== p.id);
        return;
      }

      case 'baseline/set': {
        const s = d.sites.find((x) => x.id === p.siteId);
        s.baselineState = 'baseline';
        s.revision = 0;
        d.baselines.push({
          id: uid('bl'),
          siteId: s.id,
          revision: 0,
          label: 'R0',
          at: new Date().toISOString(),
          by: state.session.personId,
          note: p.note || 'Original baseline',
          snapshot: snapshotSite(s, siteActs(d, s.id), d.dependencies.filter((x) => x.siteId === s.id)),
        });
        audit(d, state, 'Baseline set', `${s.name} moved from Draft to Baseline R0`, { projectId: s.projectId, siteId: s.id });
        return;
      }

      case 'cr/raise': {
        const s = d.sites.find((x) => x.id === p.cr.siteId);
        d.changeRequests.unshift({
          id: uid('cr'),
          status: 'pending',
          at: new Date().toISOString(),
          requestedBy: state.session.personId,
          ...p.cr,
        });
        audit(d, state, 'Change requested', p.summary ?? p.cr.note, { projectId: s.projectId, siteId: s.id });
        return;
      }

      case 'cr/decide': {
        const cr = d.changeRequests.find((x) => x.id === p.id);
        if (!cr || cr.status !== 'pending') return;
        cr.status = p.decision;
        cr.decidedAt = new Date().toISOString();
        cr.decidedBy = state.session.personId;
        cr.decisionNote = p.note ?? '';
        const s = d.sites.find((x) => x.id === cr.siteId);
        if (p.decision === 'approved') {
          applyChange(d, cr);
          stampRevision(d, state, s, cr.note, [cr.id]);
          cr.revision = s.revision;
        }
        audit(d, state, p.decision === 'approved' ? 'Change approved' : 'Change rejected', `${p.summary ?? cr.note}${p.decision === 'approved' ? ` · ${s.name} now R${s.revision}` : ''}`, { projectId: s.projectId, siteId: s.id });
        return;
      }

      case 'snapshot/upsert': {
        d.progressSnapshots = d.progressSnapshots.filter((x) => x.week !== p.week);
        d.progressSnapshots.push(p);
        d.progressSnapshots.sort((a, b) => a.week.localeCompare(b.week));
        return;
      }

      case 'person/add': {
        d.people.push({ id: uid('per'), ...p.person });
        return;
      }

      default:
        throw new Error(`Unknown action ${action.type}`);
    }
  });

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: the session still works in memory */
    }
  }, [state]);

  // Keep this week's progress snapshot in step with the live data, so the
  // S-curve's actual line grows week by week without anyone recording it.
  useEffect(() => {
    const snap = liveSnapshot(state, buildProgressCtx(state), todayISO());
    const stored = state.progressSnapshots.find((x) => x.week === snap.week);
    if (!sameSnapshot(snap, stored)) dispatch({ type: 'snapshot/upsert', payload: snap });
  }, [state]);

  const act = useCallback((type, payload) => dispatch({ type, payload }), []);
  const value = useMemo(() => ({ state, act }), [state, act]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore outside StoreProvider');
  return ctx;
}

/** The signed-in admin. */
export function useSession() {
  const { state } = useStore();
  return { person: state.people.find((x) => x.id === state.session.personId) };
}
