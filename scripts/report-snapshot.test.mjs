import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quarterOf, editionTitle, topicFigures } from './report-snapshot.js';

test('quarterOf puts a results date in its quarter', () => {
    assert.deepEqual(quarterOf(Date.UTC(2026, 10, 8)), { year: 2026, quarter: 4 });
    assert.deepEqual(quarterOf(Date.UTC(2027, 0, 1)), { year: 2027, quarter: 1 });
    assert.deepEqual(quarterOf(Date.UTC(2027, 5, 30)), { year: 2027, quarter: 2 });
});

test('editionTitle', () => {
    assert.equal(editionTitle(2026, 4), 'State of government websites: Q4 2026');
});

const helpers = {
    isScored: d => d.scored,
    scoreOf: (d, t) => d.s[t],
    gradeOf: s => (s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'F'),
    domainKey: d => d.urlkey,
};

const records = Array.from({ length: 25 }, (_, i) => ({ urlkey: `site${i}.gov`, name: `Site ${i}`, scored: i !== 24, s: { overall: 50 + i * 2, accessibility: 100 - i } }));
const summary = {
    scoredCount: 24,
    averages: { overall: 73.04, accessibility: 88.5 },
    gradeDistribution: { overall: { A: 0, B: 5, C: 5, D: 5, F: 9 }, accessibility: { A: 11, B: 10, C: 3, D: 0, F: 0 } },
    topFailures: {
        accessibility: [{ key: 'alt', label: 'Image alt', description: 'Images have alt text.', standardsUrl: 'https://standards.scangov.org/alt', failCount: 6 }],
        security: [{ key: 'hsts', label: 'HSTS', description: 'Browsers use HTTPS.', standardsUrl: 'https://standards.scangov.org/hsts', failCount: 12 }],
    },
};

test('topicFigures: average, grade shares, failures, top and bottom', () => {
    const f = topicFigures(summary, records, 'overall', helpers);
    assert.equal(f.average, 73);
    assert.deepEqual(f.grades.F, { count: 9, share: 0.375 });
    // Overall merges every indicator's failures, most first.
    assert.deepEqual(f.failures.map(x => x.key), ['hsts', 'alt']);
    assert.equal(f.failures[0].share, 0.5);
    assert.equal(f.top.length, 10);
    assert.equal(f.top[0].urlkey, 'site23.gov');
    assert.equal(f.bottom[0].urlkey, 'site0.gov');
    // Unscanned sites are left out of the lists.
    assert.ok(!f.top.concat(f.bottom).some(r => r.urlkey === 'site24.gov'));
    // One count per score from 0 to 100, scanned sites only.
    assert.equal(f.scoreCounts.length, 101);
    assert.equal(f.scoreCounts.reduce((a, b) => a + b, 0), 24);
    assert.equal(f.scoreCounts[50], 1);
    // Tied scores share a rank, the way the rankings pages count.
    assert.equal(f.top[0].rank, 1);
    assert.ok(f.top.every((r, i) => i === 0 || r.rank >= f.top[i - 1].rank));
});

test('topicFigures: one indicator uses its own failures', () => {
    const f = topicFigures(summary, records, 'accessibility', helpers);
    assert.deepEqual(f.failures.map(x => x.key), ['alt']);
    assert.equal(f.top[0].score, 100);
    assert.equal(f.top[0].grade, 'A');
});
