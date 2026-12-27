import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadEditions, summaryFrom, csvRows, CSV_COLUMNS } from './report-editions.js';

const grades = (a, b, c, d, f) => {
    const total = a + b + c + d + f;
    return Object.fromEntries(Object.entries({ A: a, B: b, C: c, D: d, F: f }).map(([k, n]) => [k, { count: n, share: n / total }]));
};
const counts = (scores) => { const c = new Array(101).fill(0); scores.forEach(s => c[s]++); return c; };
const topic = (average, scores) => ({
    average, scoreCounts: counts(scores), grades: grades(...[90, 80, 70, 60, 0].map((lo, i, a) => scores.filter(s => s >= lo && (i === 0 || s < a[i - 1])).length)),
    failures: [{ topic: 'security', key: 'hsts', label: 'HSTS', standardsUrl: 'https://standards.scangov.org/hsts', failCount: 2, share: 0.5 }],
    top: [{ rank: 1, urlkey: 'a.gov', name: 'A', score: 95, grade: 'A' }], bottom: [],
});
const group = (key, noun, avg) => ({
    key, label: key, noun, scope: 'every site', count: 5, scoredCount: 4, respondingCount: 4, partialCount: 0,
    scanWindow: { from: '2026-09-30', to: '2026-11-08', fromMs: 1, toMs: 2 },
    topics: { overall: topic(avg, [95, 85, 75, 65]), security: topic(avg, [95, 85, 75, 65]) },
});
const edition = (year, quarter) => ({
    edition: `${year}-q${quarter}`, year, quarter, title: `State of government websites: Q${quarter} ${year}`,
    published: `${year}-12-26`, resultsPublishedMs: 3, scanWindow: { from: '2026-09-30', to: '2026-11-08' },
    indicators: [{ key: 'security', name: 'Security' }],
    groups: [group('all', 'sites', 80), group('states', 'state sites', 85), group('counties', 'county sites', 76)],
});

test('summaryFrom gives the summary shape the report body reads', () => {
    const ed = edition(2026, 4);
    const s = summaryFrom(ed, ed.groups[0]);
    assert.equal(s.scoredCount, 4);
    assert.deepEqual(s.gradeDistribution.overall, { A: 1, B: 1, C: 1, D: 1, F: 0 });
    assert.equal(s.charts.area.overall.points.length, 4);
    assert.equal(s.charts.area.overall.bins.find(b => b.from === 90).count, 1);
    assert.equal(s.topFailures.security[0].key, 'hsts');
    assert.ok(s.charts.failures.security);
    assert.deepEqual(s.scanWindow, { from: 1, to: 2 });
});

test('csvRows has one row per group and topic', () => {
    const rows = csvRows(edition(2026, 4));
    assert.equal(rows.length, 6);
    assert.deepEqual(Object.keys(rows[0]), CSV_COLUMNS);
    assert.equal(rows[0].grade, 'B');
});

test('loadEditions reads snapshots newest first and links the one before', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editions-'));
    fs.writeFileSync(path.join(dir, '2026-q4.json'), JSON.stringify(edition(2026, 4)));
    fs.writeFileSync(path.join(dir, '2027-q1.json'), JSON.stringify(edition(2027, 1)));
    fs.writeFileSync(path.join(dir, 'notes.json'), '{}');
    const eds = loadEditions(dir);
    fs.rmSync(dir, { recursive: true });
    assert.deepEqual(eds.map(e => e.edition), ['2027-q1', '2026-q4']);
    assert.equal(eds[0].url, '/reports/2027-q1/');
    assert.equal(eds[0].previous.url, '/reports/2026-q4/');
    assert.equal(eds[1].previous, null);
    // The second edition's intro says what changed.
    assert.ok(eds[0].intro.length > eds[1].intro.length);
    assert.deepEqual(eds[1].groups.map(g => g.key), ['states', 'counties']);
});
