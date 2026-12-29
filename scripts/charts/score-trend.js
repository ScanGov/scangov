// The Pulse score trend, drawn at build time to look like the Chart.js line
// chart on my.scangov.com (public/js/scorechart.js and
// src/shared/pulsesection.mjs / scoretable.mjs there): same series, colors,
// order, line widths, points, curve tension, y range, date labels, legend and
// data table. No chart script: lines are one SVG, labels and grid are HTML.
//
// points: [{ d: <ms>, o, a, b, s, u, r }], oldest first (scripts/score-history.js).

import { esc } from './format.js';
import { accordionTable } from './table.js';

// Overall first, readability last, the rest alphabetical (scorechart.js).
const SERIES = [
    { name: 'overall', key: 'o', label: 'Overall', width: 5 },
    { name: 'accessibility', key: 'a', label: 'Accessibility', width: 3.5 },
    { name: 'botability', key: 'b', label: 'Botability', width: 3.5 },
    { name: 'security', key: 's', label: 'Security', width: 3.5 },
    { name: 'usability', key: 'u', label: 'Usability', width: 3.5 },
    { name: 'readability', key: 'r', label: 'Readability', width: 3.5 },
];
const TENSION = 0.2;
const POINT_RADIUS = 3;
const Y_MAX = 102;
// viewBox in about the plot's shape on a desktop dashboard, so the curve
// control points come out as Chart.js computes them in pixels.
const W = 1000;
const H = 320;

// Chart.js shows dates as toLocaleDateString(undefined, { year: '2-digit',
// month: 'numeric', day: 'numeric' }); the build has no reader locale, so
// en-US in UTC.
const shortDate = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', year: '2-digit', month: 'numeric', day: 'numeric' });
const isoDate = ms => new Date(ms).toISOString().slice(0, 10);

// Y range as in scorechart.js: up to 102 so a point at 100 clears the top,
// down to the lowest score of every series rounded down to 10, so a
// single-series chart keeps the same scale as the dashboard's.
export function yRange(points) {
    const values = [];
    for (const p of points) for (const s of SERIES) if (Number.isFinite(p[s.key])) values.push(p[s.key]);
    const lowest = values.length ? Math.min(...values) : 0;
    return { min: Math.max(0, Math.floor(lowest / 10) * 10), max: Y_MAX };
}

// Chart.js linear ticks: about 10 spaces at a 1, 2, 5 or 10 step; ticks over
// 100 are dropped (afterBuildTicks in scorechart.js).
export function yTicks({ min, max }) {
    const raw = (max - min) / 10;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / mag;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
    const ticks = [];
    for (let t = Math.ceil(min / step) * step; t <= 100; t += step) ticks.push(Math.round(t * 1000) / 1000);
    return ticks;
}

// Chart.js splineCurve: control points for a smooth line through each point.
function controlPoints(prev, cur, next) {
    const d01 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const d12 = Math.hypot(next.x - cur.x, next.y - cur.y);
    let s01 = d01 / (d01 + d12);
    let s12 = d12 / (d01 + d12);
    s01 = Number.isFinite(s01) ? s01 : 0;
    s12 = Number.isFinite(s12) ? s12 : 0;
    const fa = TENSION * s01;
    const fb = TENSION * s12;
    const clamp = y => Math.min(Math.max(y, 0), H);
    return {
        before: { x: cur.x - fa * (next.x - prev.x), y: clamp(cur.y - fa * (next.y - prev.y)) },
        after: { x: cur.x + fb * (next.x - prev.x), y: clamp(cur.y + fb * (next.y - prev.y)) },
    };
}

const n1 = v => v.toFixed(1);

// One run of points with no gap: a curve through them, and a zero-length
// segment at each point that the round cap draws as a dot.
function runPath(run) {
    if (run.length === 1) return '';
    const cps = run.map((p, i) => controlPoints(run[i - 1] || p, p, run[i + 1] || p));
    let d = `M${n1(run[0].x)} ${n1(run[0].y)}`;
    for (let i = 1; i < run.length; i++) {
        const a = cps[i - 1].after;
        const b = cps[i].before;
        d += `C${n1(a.x)} ${n1(a.y)} ${n1(b.x)} ${n1(b.y)} ${n1(run[i].x)} ${n1(run[i].y)}`;
    }
    return d;
}

function seriesMarks(points, s, x, y) {
    const runs = [];
    let run = [];
    points.forEach((p, i) => {
        if (Number.isFinite(p[s.key])) run.push({ x: x(i), y: y(p[s.key]) });
        else if (run.length) { runs.push(run); run = []; }
    });
    if (run.length) runs.push(run);
    const line = runs.map(runPath).join('');
    const dots = runs.flat().map(p => `M${n1(p.x)} ${n1(p.y)}L${n1(p.x)} ${n1(p.y)}`).join('');
    // Chart.js strokes each point with the dataset's border width around a
    // radius of 3, so a dot is 2r + width across.
    return (line ? `<path class="sg-trend-line sg-trend--${s.name}" d="${line}" style="stroke-width:${s.width}px"/>` : '')
        + `<path class="sg-trend-dot sg-trend--${s.name}" d="${dots}" style="stroke-width:${POINT_RADIUS * 2 + s.width}px"/>`;
}

// The numbers behind the chart, newest first, in the "Data table" accordion
// every scangov chart uses. Each column heading links to that series' page.
function dataTable({ id, points, series, slug, caption }) {
    const href = s => (s.name === 'overall' ? `/profile/${slug}/overall/` : `/profile/${slug}/details/?attr=${s.name}`);
    const cell = v => `<td class="sg-num">${Number.isFinite(v) ? `${v}%` : 'No score'}</td>`;
    const headerRow = `<tr><th scope="col">Date</th>${series.map(s => `<th scope="col"><a href="${esc(href(s))}">${s.label}</a></th>`).join('')}</tr>`;
    const body = points.slice().reverse().map(p => `<tr><th scope="row">${isoDate(p.d)}</th>${series.map(s => cell(p[s.key])).join('')}</tr>`).join('');
    // Under the h2 "Pulse", so the accordion heading is an h3.
    return `<div class="mb-3">${accordionTable({ id, caption: `${caption}, newest first`, headerRow, body, headingLevel: 3 })}</div>`;
}

// only: a series name to draw just that one (an indicator details page), or
// nothing for all of them (the dashboard).
export function renderScoreTrend({ points, slug, only }) {
    const series = SERIES.filter(s => (only ? s.name === only : true));
    const caption = series.length > 1 ? 'Score trends' : `${series[0].label} score trend`;
    const range = yRange(points);
    const ticks = yTicks(range);
    const n = points.length;
    const x = i => (n > 1 ? (i / (n - 1)) * W : W / 2);
    const y = v => H - ((v - range.min) / (range.max - range.min)) * H;
    const pct = v => `${Math.round(v * 100000) / 1000}%`;
    const top = t => pct((range.max - t) / (range.max - range.min));

    const hGrid = ticks.map(t => `<span class="sg-trend-hgrid" style="top:${top(t)}"></span>`).join('');
    const vGrid = points.map((p, i) => `<span class="sg-trend-vgrid" style="left:${pct(x(i) / W)}"></span>`).join('');
    const yLabels = ticks.map(t => `<span class="sg-trend-ytick" style="top:${top(t)}">${t}</span>`).join('');
    const xLabels = points.map((p, i) => `<span class="sg-trend-xtick" style="left:${pct(x(i) / W)}">${shortDate.format(new Date(p.d))}</span>`).join('');
    // Drawn last to first, so Overall ends up on top as in Chart.js.
    const marks = series.slice().reverse().map(s => seriesMarks(points, s, x, y)).join('');
    const legend = series.length > 1
        ? `<ul class="sg-trend-legend">${series.map(s => `<li><span class="sg-trend-box sg-trend--${s.name}"></span>${s.label}</li>`).join('')}</ul>`
        : '';

    return `<div class="mb-3 sg-trend" style="height: 400px;" role="img" aria-label="${esc(caption)}">
      <div class="sg-trend-body" aria-hidden="true">
        <div class="sg-trend-yaxis">${yLabels}</div>
        <div class="sg-trend-plot">${hGrid}${vGrid}<svg class="sg-trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" focusable="false">${marks}</svg></div>
        <div></div>
        <div class="sg-trend-xaxis">${xLabels}</div>
      </div>
      ${legend.replace('<ul', '<ul aria-hidden="true"')}
    </div>
    ${dataTable({ id: `pulse-${only || 'all'}`, points, series, slug, caption })}`;
}
