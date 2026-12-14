import { useEffect, useMemo, useRef, useState } from 'react';
import { parseISO, fmtDate } from '../../lib/dates';

const H = 280;
const M = { top: 16, right: 92, bottom: 28, left: 40 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(720);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const pct = (v) => (v == null ? '—' : `${v.toFixed(1)}%`);

/**
 * Planned vs actual cumulative progress. Hover or arrow keys move a
 * crosshair that snaps to the nearest week; the tooltip lists both series.
 */
export default function SCurve({ points, today, cods = [] }) {
  const [wrap, width] = useWidth();
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  const geo = useMemo(() => {
    if (!points.length) return null;
    const t0 = parseISO(points[0].date);
    const t1 = parseISO(points.at(-1).date);
    const iw = width - M.left - M.right;
    const ih = H - M.top - M.bottom;
    const x = (iso) => M.left + ((parseISO(iso) - t0) / Math.max(1, t1 - t0)) * iw;
    const y = (v) => M.top + ih - (v / 100) * ih;
    const line = (key) =>
      points
        .filter((p) => p[key] != null)
        .map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p[key]).toFixed(1)}`)
        .join('');
    const act = points.filter((p) => p.actual != null);
    const area = act.length ? `${line('actual')}L${x(act.at(-1).date).toFixed(1)},${y(0)}L${x(act[0].date).toFixed(1)},${y(0)}Z` : '';

    // Month ticks: first of each month inside the domain.
    const ticks = [];
    const d0 = new Date(t0);
    let m = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1);
    while (m <= t1) {
      const d = new Date(m);
      ticks.push({ x: M.left + ((m - t0) / Math.max(1, t1 - t0)) * iw, label: d.getUTCMonth() === 0 ? `${MONTHS[0]} ${d.getUTCFullYear()}` : MONTHS[d.getUTCMonth()] });
      m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    }
    return { x, y, iw, ih, plannedPath: line('planned'), actualPath: line('actual'), area, ticks, lastActual: act.at(-1), lastPlanned: points.at(-1) };
  }, [points, width]);

  if (!geo) return <div ref={wrap} className="grid h-[280px] place-items-center text-[13px] text-ink-3">No dated plan yet.</div>;

  const todayIdx = points.findIndex((p) => p.date === today);
  const nearest = (clientX) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = clientX - r.left;
    let best = 0;
    let bd = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(geo.x(p.date) - px);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };

  const h = hover != null ? points[hover] : null;
  const hx = h ? geo.x(h.date) : 0;
  const tipLeft = h ? Math.min(Math.max(hx + 12, 0), width - 188) : 0;
  const flip = h && hx + 200 > width;

  return (
    <div ref={wrap} className="relative">
      <svg
        ref={svgRef}
        width={width}
        height={H}
        role="img"
        tabIndex={0}
        aria-label={`Cumulative progress. Today planned ${pct(points[todayIdx]?.planned)}, actual ${pct(points[todayIdx]?.actual)}. Use the arrow keys to read each week.`}
        className="block touch-none outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded-md"
        onPointerMove={(e) => setHover(nearest(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover((v) => v ?? Math.max(0, todayIdx))}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setHover((v) => Math.max(0, (v ?? todayIdx) - 1));
          else if (e.key === 'ArrowRight') setHover((v) => Math.min(points.length - 1, (v ?? todayIdx) + 1));
          else return;
          e.preventDefault();
        }}
      >
        {/* Grid and axes: hairlines, recessive */}
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={M.left} x2={M.left + geo.iw} y1={geo.y(v)} y2={geo.y(v)} stroke={v === 0 ? 'var(--color-axis)' : 'var(--color-grid)'} />
            <text x={M.left - 8} y={geo.y(v)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular-nums">
              {v}%
            </text>
          </g>
        ))}
        {geo.ticks.map((t) => (
          <text key={t.x} x={t.x} y={H - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">
            {t.label}
          </text>
        ))}

        {/* Target COD markers */}
        {cods.map((c) => {
          const cx = geo.x(c.date);
          if (cx < M.left || cx > M.left + geo.iw) return null;
          return (
            <g key={c.label + c.date}>
              <line x1={cx} x2={cx} y1={M.top} y2={geo.y(0)} stroke="var(--color-line-2)" />
              <text x={cx} y={M.top - 4} textAnchor="middle" className="fill-ink-3 text-[10px] font-medium">
                {c.label}
              </text>
            </g>
          );
        })}

        {/* Today */}
        {todayIdx >= 0 && (
          <g>
            <line x1={geo.x(today)} x2={geo.x(today)} y1={M.top} y2={geo.y(0)} stroke="var(--color-ink-3)" strokeOpacity="0.55" />
            <text x={geo.x(today) + 4} y={geo.y(100) + 10} className="fill-ink-2 text-[10px] font-semibold tracking-wide uppercase">
              Today
            </text>
          </g>
        )}

        <path d={geo.area} fill="var(--color-viz-actual)" fillOpacity="0.1" />
        <path d={geo.plannedPath} fill="none" stroke="var(--color-viz-plan)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d={geo.actualPath} fill="none" stroke="var(--color-viz-actual)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {/* End labels: text in ink, identity from the dot beside it */}
        {geo.lastActual && (
          <g>
            <circle cx={geo.x(geo.lastActual.date)} cy={geo.y(geo.lastActual.actual)} r="4.5" fill="var(--color-viz-actual)" stroke="#fff" strokeWidth="2" />
            <text x={geo.x(geo.lastActual.date) + 9} y={geo.y(geo.lastActual.actual)} dy="0.32em" className="fill-ink text-[12px] font-semibold">
              {pct(geo.lastActual.actual)}
            </text>
          </g>
        )}
        <g>
          <circle cx={geo.x(geo.lastPlanned.date)} cy={geo.y(geo.lastPlanned.planned)} r="4.5" fill="var(--color-viz-plan)" stroke="#fff" strokeWidth="2" />
          <text x={geo.x(geo.lastPlanned.date) + 9} y={geo.y(geo.lastPlanned.planned)} dy="0.32em" className="fill-ink-2 text-[11px]">
            Plan end
          </text>
        </g>

        {/* Crosshair */}
        {h && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={M.top} y2={geo.y(0)} stroke="var(--color-ink)" strokeOpacity="0.35" />
            <circle cx={hx} cy={geo.y(h.planned)} r="4.5" fill="var(--color-viz-plan)" stroke="#fff" strokeWidth="2" />
            {h.actual != null && <circle cx={hx} cy={geo.y(h.actual)} r="4.5" fill="var(--color-viz-actual)" stroke="#fff" strokeWidth="2" />}
          </g>
        )}
      </svg>

      {h && (
        <div
          className="pointer-events-none absolute top-3 z-10 w-[176px] rounded-lg border border-line bg-white px-3 py-2.5 text-[12px] shadow-pop"
          style={flip ? { left: Math.max(0, hx - 188) } : { left: tipLeft }}
          role="status"
        >
          <div className="mb-1.5 text-[11px] font-medium text-ink-3">
            {h.date === today ? 'Today · ' : ''}
            {fmtDate(h.date)}
          </div>
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-3 rounded bg-viz-actual" aria-hidden />
            <span className="font-semibold text-ink tabular-nums">{pct(h.actual)}</span>
            <span className="text-ink-3">actual</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="h-0.5 w-3 rounded bg-viz-plan" aria-hidden />
            <span className="font-semibold text-ink tabular-nums">{pct(h.planned)}</span>
            <span className="text-ink-3">planned</span>
          </div>
          {h.actual != null && (
            <div className="mt-1.5 border-t border-line pt-1.5 text-ink-2">
              <span className="font-semibold text-ink tabular-nums">
                {h.actual - h.planned >= 0 ? '+' : '−'}
                {Math.abs(h.actual - h.planned).toFixed(1)} pts
              </span>{' '}
              vs plan
            </div>
          )}
        </div>
      )}
    </div>
  );
}
