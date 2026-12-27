import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSummary, topFailure, topFailures, gradeSentence, groupsSentence, indicatorPatternSentence, topFailureSentence } from './narrative.js';

const audits = {
    accessibility: { displayName: 'Accessibility', attributes: [{}, {}, {}] },
    security: { displayName: 'Security', attributes: [{}, {}] },
};

function summary(overrides = {}) {
    return {
        scoredCount: 1000,
        averages: { overall: 76, accessibility: 72, security: 88 },
        gradeDistribution: { overall: { A: 180 }, accessibility: { A: 90 }, security: { A: 500 } },
        scanWindow: { from: Date.UTC(2026, 9, 14, 18), to: Date.UTC(2026, 10, 3, 18) },
        topFailures: {
            accessibility: [
                { label: 'Link text', standardsUrl: 'https://standards.scangov.org/link-text', issueUrl: '/issues/link-text/', description: 'Links use descriptive text.', failCount: 400 },
                { label: 'Contrast', standardsUrl: 'https://standards.scangov.org/contrast', issueUrl: null, description: 'Text is easy to read.', failCount: 100 },
            ],
            security: [{ label: 'HSTS', standardsUrl: 'https://standards.scangov.org/hsts', issueUrl: null, description: 'Browsers always use HTTPS.', failCount: 600 }],
        },
        ...overrides,
    };
}

const groups = [
    { label: 'States', singular: 'state', scoredCount: 50, averages: { overall: 85, accessibility: 94 } },
    { label: 'Counties', singular: 'county', scoredCount: 3000, averages: { overall: 72, accessibility: 87 } },
    { label: 'Cities', singular: 'city', scoredCount: 0, averages: { overall: 99 } },
];

test('lead gives the grade and score, like the profile summary', () => {
    const s = scoreSummary(summary(), { topic: 'accessibility', topicName: 'accessibility', audits });
    assert.equal(s.lead, 'Websites on Project ScanGov get a C on average for accessibility, with a score of 72 out of 100.');
});

test('overall lead for a group, and the highest and lowest group when given', () => {
    assert.equal(scoreSummary(summary(), { population: 'County sites' }).lead, 'County sites on Project ScanGov get a C on average, with a score of 76 out of 100.');
    assert.equal(scoreSummary(summary(), { groups }).lead, 'Websites on Project ScanGov get a C on average, with a score of 76 out of 100. State sites score highest (85) and county sites lowest (72).');
});

test('an A and an F take "an"', () => {
    assert.match(scoreSummary(summary({ averages: { overall: 92 } })).lead, /get an A on average/);
    assert.match(scoreSummary(summary({ averages: { overall: 40 } })).lead, /get an F on average/);
});

test('what we checked: count and topics', () => {
    const s = scoreSummary(summary(), { audits });
    assert.equal(s.checkedIntro, 'We checked 1,000 homepages for');
    assert.deepEqual(s.topicLinks.map(t => t.name), ['accessibility', 'security']);
    assert.equal(s.shareA, '18% earn an A.');
    const a = scoreSummary(summary(), { topic: 'accessibility', topicName: 'accessibility', audits });
    assert.equal(a.checkedIntro, 'We checked 1,000 homepages for');
    assert.deepEqual(a.topicLinks, [{ name: 'accessibility', url: 'https://standards.scangov.org/accessibility/' }]);
});

test('failures: most first across topics on the overall summary, one topic otherwise', () => {
    const all = scoreSummary(summary(), { audits }).failures;
    assert.deepEqual(all.map(f => f.label), ['HSTS', 'Link text', 'Contrast']);
    assert.equal(all[0].percent, 60);
    assert.equal(all[0].description, 'Browsers always use HTTPS.');
    assert.deepEqual(topFailures(summary(), 'accessibility').map(f => f.url), ['/issues/link-text/', 'https://standards.scangov.org/contrast']);
});

test('topFailure links the issue page when there is one, else the standard', () => {
    assert.equal(topFailure(summary(), 'accessibility').url, '/issues/link-text/');
    assert.equal(topFailure(summary(), 'security').url, 'https://standards.scangov.org/hsts');
    assert.equal(topFailure(summary(), 'accessibility').percent, 40);
});

test('no failures, no scanned sites', () => {
    const s = scoreSummary(summary({ topFailures: {}, scanWindow: null }), { audits });
    assert.deepEqual(s.failures, []);
    assert.equal(s.checkedIntro, 'We checked 1,000 homepages for');
    assert.equal(scoreSummary(summary({ scoredCount: 0 })), null);
    assert.equal(scoreSummary(summary({ gradeDistribution: { overall: { A: 0 } } })).shareA, 'None earn an A.');
});

test('gradeSentence leads with the largest grade band, in short sentences', () => {
    const s = { scoredCount: 100, averages: { overall: 79.6 }, gradeDistribution: { overall: { A: 31, B: 40, C: 20, D: 5, F: 4 } } };
    assert.equal(gradeSentence(s), 'Most sites earn a B or C (60%). 31% earn an A and 9% earn a D or F. The average score is 80.');
    const t = { scoredCount: 100, averages: { overall: 85 }, gradeDistribution: { overall: { A: 45, B: 20, C: 15, D: 10, F: 10 } } };
    assert.equal(gradeSentence(t), 'More sites earn an A than any other grade (45%). 35% earn a B or C and 20% earn a D or F. The average score is 85.');
});

test('gradeSentence says none for an empty band', () => {
    const s = { scoredCount: 100, averages: { overall: 90 }, gradeDistribution: { overall: { A: 56, B: 30, C: 14, D: 0, F: 0 } } };
    assert.equal(gradeSentence(s), 'Most sites earn an A (56%). 44% earn a B or C and none earn a D or F. The average score is 90.');
});

test('groupsSentence names the highest and lowest group and the gap', () => {
    assert.equal(groupsSentence(groups), 'State sites score highest, at 85. County sites score lowest, at 72. That is a gap of 13 points.');
});

test('indicatorPatternSentence uses two sentences', () => {
    const a = { accessibility: { displayName: 'Accessibility' }, security: { displayName: 'Security' } };
    const g = [
        { scoredCount: 1, averages: { accessibility: 70, security: 90 } },
        { scoredCount: 1, averages: { accessibility: 60, security: 80 } },
    ];
    assert.equal(indicatorPatternSentence(g, a), 'Every group scores lowest on accessibility. Every group scores highest on security.');
});

test('topFailureSentence names the check, then the share', () => {
    assert.equal(topFailureSentence(summary(), 'security', 'security'), 'Sites most often fail HSTS. 60% of scanned sites fail it.');
});
