import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/store';
import { newCommonUnit, newSite } from '../store/factory';
import { capacityCheck } from '../lib/validation';
import { diffDays, todayISO } from '../lib/dates';
import { cx, uid } from '../lib/util';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, CardHeader, Input, LabeledInput, LabeledSelect } from '../components/ui';

const TYPES = ['Solar ground mount', 'Solar rooftop', 'Other'];

function blankSite(i, start = '') {
  return { key: uid('row'), code: `S${i + 1}`, name: `Site ${i + 1}`, location: '', acMW: '', dcMWp: '', planStart: start, targetCod: '' };
}

export default function NewProject() {
  const { act } = useStore();
  const navigate = useNavigate();

  const [p, setP] = useState({ name: '', client: '', type: TYPES[0], acMW: '', dcMWp: '', code: '' });
  const [mode, setMode] = useState('multi');
  const [rows, setRows] = useState(() => [blankSite(0, todayISO()), blankSite(1, todayISO())]);
  const [withCommon, setWithCommon] = useState(true);
  const [common, setCommon] = useState({ planStart: todayISO(), targetCod: '', weight: 10 });
  const [tried, setTried] = useState(false);

  const setCount = (n) => {
    const count = Math.max(1, Math.min(20, Number(n) || 1));
    setRows((r) => (count > r.length ? [...r, ...Array.from({ length: count - r.length }, (_, i) => blankSite(r.length + i, r[0]?.planStart))] : r.slice(0, count)));
  };

  const switchMode = (m) => {
    setMode(m);
    if (m === 'single') {
      setRows((r) => [{ ...r[0], acMW: p.acMW, dcMWp: p.dcMWp }]);
    } else if (rows.length < 2) setCount(2);
  };

  const patchRow = (key, patch) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const cap = useMemo(() => capacityCheck(p, rows), [p, rows]);

  const errors = useMemo(() => {
    const e = {};
    if (!p.name.trim()) e.name = 'Give the project a name';
    if (!(Number(p.acMW) > 0)) e.acMW = 'Required';
    if (!(Number(p.dcMWp) > 0)) e.dcMWp = 'Required';
    const codes = new Set();
    rows.forEach((r) => {
      const c = r.code.trim().toUpperCase();
      if (!c) e[`${r.key}.code`] = 'Code';
      else if (codes.has(c) || c === 'COM') e[`${r.key}.code`] = 'Duplicate';
      codes.add(c);
      if (!r.name.trim()) e[`${r.key}.name`] = 'Name';
      if (!(Number(r.acMW) > 0)) e[`${r.key}.acMW`] = 'AC';
      if (!(Number(r.dcMWp) > 0)) e[`${r.key}.dcMWp`] = 'DC';
      if (!r.planStart) e[`${r.key}.planStart`] = 'Start';
      if (!r.targetCod || diffDays(r.planStart, r.targetCod) <= 0) e[`${r.key}.targetCod`] = 'COD after start';
    });
    if (withCommon && (!common.targetCod || diffDays(common.planStart, common.targetCod) <= 0)) e.commonDates = 'Common unit needs a start and a COD after it';
    if (withCommon && !(Number(common.weight) >= 0 && Number(common.weight) < 100)) e.commonWeight = '0 to 99';
    return e;
  }, [p, rows, withCommon, common]);

  const complete = Object.keys(errors).length === 0 && cap.ok;
  const err = (k) => (tried ? errors[k] : undefined);

  const build = () => {
    const projectId = uid('prj');
    const code = (p.code || p.name.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'PRJ').toUpperCase();
    const project = {
      id: projectId,
      code,
      name: p.name.trim(),
      client: p.client.trim(),
      type: p.type,
      acMW: Number(p.acMW) || 0,
      dcMWp: Number(p.dcMWp) || 0,
      siteMode: mode,
      commonWeight: withCommon ? Number(common.weight) || 0 : 0,
      createdAt: todayISO(),
    };
    const sites = rows.map((r) =>
      newSite(projectId, {
        code: r.code.trim().toUpperCase(),
        name: r.name.trim(),
        location: r.location.trim(),
        acMW: Number(r.acMW) || '',
        dcMWp: Number(r.dcMWp) || '',
        planStart: r.planStart,
        targetCod: r.targetCod,
      }),
    );
    if (withCommon) sites.push(newCommonUnit(projectId, { planStart: common.planStart, targetCod: common.targetCod }));
    return { project, sites };
  };

  const create = (openSite) => {
    setTried(true);
    if (openSite && !complete) return;
    if (!openSite && !p.name.trim()) return;
    const payload = build();
    act('project/create', payload);
    navigate(openSite ? `/p/${payload.project.id}/sites/${payload.sites[0].id}` : `/p/${payload.project.id}`);
  };

  const capMsg = cap.ok
    ? `Sites add up to the project: ${cap.pac} MW AC, ${cap.pdc} MWp DC`
    : !cap.acOk
      ? `Sites add up to ${cap.ac} MW AC; project is ${cap.pac || 0} MW`
      : `Sites add up to ${cap.dc} MWp DC; project is ${cap.pdc || 0} MWp`;

  const grid = 'grid grid-cols-[84px_1.1fr_1.3fr_96px_104px_148px_148px_32px] gap-2.5';

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader crumbs={[{ label: 'Projects', to: '/projects' }, { label: 'New project' }]} title="New project">
        Only the project details are needed to save a shell. Everything stays Draft until a site's baseline is set.
      </PageHeader>

      <div className="grid gap-5">
        <div className="grid grid-cols-[1fr_340px] gap-5">
          <Card>
            <CardHeader title="1 · Project details" />
            <div className="grid grid-cols-2 gap-4 px-5 pb-5">
              <LabeledInput label="Project name" placeholder="e.g. Kumhari Solar Park" value={p.name} error={err('name')} onChange={(e) => setP({ ...p, name: e.target.value })} />
              <LabeledInput label="Client" placeholder="Client company" value={p.client} onChange={(e) => setP({ ...p, client: e.target.value })} />
              <LabeledSelect label="Project type" value={p.type} onChange={(e) => setP({ ...p, type: e.target.value })}>
                {TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </LabeledSelect>
              <div className="grid grid-cols-[1fr_1fr_88px] gap-3">
                <LabeledInput
                  label="Total AC (MW)"
                  inputMode="decimal"
                  value={p.acMW}
                  error={err('acMW')}
                  onChange={(e) => {
                    setP({ ...p, acMW: e.target.value });
                    if (mode === 'single') patchRow(rows[0].key, { acMW: e.target.value });
                  }}
                />
                <LabeledInput
                  label="Total DC (MWp)"
                  inputMode="decimal"
                  value={p.dcMWp}
                  error={err('dcMWp')}
                  onChange={(e) => {
                    setP({ ...p, dcMWp: e.target.value });
                    if (mode === 'single') patchRow(rows[0].key, { dcMWp: e.target.value });
                  }}
                />
                <LabeledInput label="Code" placeholder="KUM" maxLength={5} value={p.code} onChange={(e) => setP({ ...p, code: e.target.value.toUpperCase() })} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="2 · Sites" />
            <div className="grid gap-2 px-5 pb-5">
              {[
                { k: 'single', t: 'Single site', d: 'One site carries the whole capacity' },
                { k: 'multi', t: 'Multi-site', d: 'Capacity is split across sites' },
              ].map((o) => (
                <label key={o.k} className={cx('flex cursor-pointer gap-3 rounded-lg border px-3 py-2.5 transition-colors', mode === o.k ? 'border-brand bg-brand-tint' : 'border-line hover:border-line-2')}>
                  <input type="radio" name="sitemode" className="mt-1 accent-[var(--color-brand)]" checked={mode === o.k} onChange={() => switchMode(o.k)} />
                  <span>
                    <span className="block text-sm font-medium">{o.t}</span>
                    <span className="block text-xs text-ink-2">{o.d}</span>
                  </span>
                </label>
              ))}
              {mode === 'multi' && (
                <div className="mt-1 flex items-center gap-3 pl-1">
                  <label htmlFor="nsites" className="text-[13px] text-ink-2">How many sites?</label>
                  <Input id="nsites" type="number" min={2} max={20} className="w-20" value={rows.length} onChange={(e) => setCount(e.target.value)} />
                </div>
              )}
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader
            title="3 · Site master"
            sub="One row per site. Each site has its own day 0 and target COD."
            action={
              <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium', cap.ok ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')} role="status">
                {cap.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                {capMsg}
              </span>
            }
          />
          <div className="px-5 pb-4">
            <div className={cx(grid, 'border-b border-line pb-2 text-xs font-medium text-ink-2')}>
              <div>Code</div>
              <div>Site name</div>
              <div>Location</div>
              <div className="text-right">AC (MW)</div>
              <div className="text-right">DC (MWp)</div>
              <div>Plan start (day 0)</div>
              <div>Target COD</div>
              <div />
            </div>
            {rows.map((r) => (
              <div key={r.key} className={cx(grid, 'items-start border-b border-line/60 py-2')}>
                <Input aria-label="Site code" className="code uppercase" value={r.code} aria-invalid={!!err(`${r.key}.code`)} title={err(`${r.key}.code`)} onChange={(e) => patchRow(r.key, { code: e.target.value })} />
                <Input aria-label="Site name" value={r.name} aria-invalid={!!err(`${r.key}.name`)} onChange={(e) => patchRow(r.key, { name: e.target.value })} />
                <Input aria-label="Location" placeholder="Village, district" value={r.location} onChange={(e) => patchRow(r.key, { location: e.target.value })} />
                <Input aria-label="AC capacity in MW" inputMode="decimal" className="text-right" value={r.acMW} disabled={mode === 'single'} aria-invalid={!!err(`${r.key}.acMW`)} onChange={(e) => patchRow(r.key, { acMW: e.target.value })} />
                <Input aria-label="DC capacity in MWp" inputMode="decimal" className="text-right" value={r.dcMWp} disabled={mode === 'single'} aria-invalid={!!err(`${r.key}.dcMWp`)} onChange={(e) => patchRow(r.key, { dcMWp: e.target.value })} />
                <Input aria-label="Plan start" type="date" value={r.planStart} aria-invalid={!!err(`${r.key}.planStart`)} onChange={(e) => patchRow(r.key, { planStart: e.target.value })} />
                <Input aria-label="Target COD" type="date" value={r.targetCod} aria-invalid={!!err(`${r.key}.targetCod`)} title={err(`${r.key}.targetCod`)} onChange={(e) => patchRow(r.key, { targetCod: e.target.value })} />
                {mode === 'multi' && rows.length > 2 ? (
                  <button type="button" aria-label={`Remove ${r.name}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="grid size-9 place-items-center rounded-lg text-ink-3 hover:bg-bad-soft hover:text-bad">
                    <Trash2 size={15} />
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}

            {/* Common unit: no capacity, its own dates and weight */}
            <div className={cx(grid, 'mt-2 items-center rounded-lg py-2', withCommon ? 'bg-panel' : 'opacity-60')}>
              <div className="code pl-3 font-medium text-ink-2">COM</div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="accent-[var(--color-brand)]" checked={withCommon} onChange={(e) => setWithCommon(e.target.checked)} />
                Common unit
              </label>
              <div className="text-[13px] text-ink-2">PSS, GSS, transmission line</div>
              <div className="col-span-2 flex items-center justify-end gap-2 text-[13px] text-ink-2">
                Weight
                <Input aria-label="Common unit weight %" inputMode="decimal" className="w-16 text-right" disabled={!withCommon} value={common.weight} aria-invalid={!!err('commonWeight')} onChange={(e) => setCommon({ ...common, weight: e.target.value })} />%
              </div>
              <Input aria-label="Common unit plan start" type="date" disabled={!withCommon} value={common.planStart} onChange={(e) => setCommon({ ...common, planStart: e.target.value })} />
              <Input aria-label="Common unit target COD" type="date" disabled={!withCommon} value={common.targetCod} aria-invalid={!!err('commonDates')} onChange={(e) => setCommon({ ...common, targetCod: e.target.value })} />
              <span />
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-ink-2">
              <span>
                {tried && errors.commonDates ? <span className="text-bad">{errors.commonDates}. </span> : null}
                The common unit carries no capacity; sites share the rest of the project weight in proportion to AC MW.
              </span>
              {mode === 'multi' && (
                <Button variant="link" size="sm" icon={Plus} onClick={() => setCount(rows.length + 1)}>
                  Add site
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-3 gap-5 rounded-xl border border-dashed border-line-2 px-5 py-4 text-[13px] text-ink-2">
          {[
            ['Capacity rule', 'AC and DC of all sites must each add up to the project totals. The common unit carries no capacity.'],
            ['Dates', 'Each site has its own plan start (day 0) and target COD. Activity dates are calculated from these.'],
            ['What happens next', "Each site opens its own setup, pre-filled from the default library. Nothing locks until that site's baseline is set."],
          ].map(([h, b]) => (
            <div key={h} className="flex gap-2.5">
              <Info size={15} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <div className="font-medium text-ink">{h}</div>
                {b}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2">
          {tried && !complete && <span className="mr-auto text-[13px] text-bad">Fix the highlighted fields to create the project. You can still save it as a draft.</span>}
          <Button onClick={() => navigate('/projects')}>Cancel</Button>
          <Button onClick={() => create(false)} disabled={!p.name.trim()}>
            Save as draft
          </Button>
          <Button variant="primary" onClick={() => create(true)} disabled={tried && !complete}>
            Create project and open {rows[0]?.name || 'Site 1'}
          </Button>
        </div>
      </div>
    </div>
  );
}
