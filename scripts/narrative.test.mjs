import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSummary, topFailure, topFailures, gradeSentence, groupsSentence, indicatorPatternSentence, topFailureSentence, countNoun, singularNoun, rankingSentence, editionIntro, editionChanges } from './narrative.js';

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

test('scoreSummary leads with the gap to a wider average', () => {
    const compare = { average: 75.4, label: 'U.S. county average' };
    const s = summary({ averages: { overall: 73 } });
    assert.equal(scoreSummary(s, { population: 'Alaska county sites', compare }).lead,
        'Alaska county sites score 73 on average, 2 points below the U.S. county average of 75.');
    assert.equal(scoreSummary(summary({ averages: { overall: 76 } }), { population: 'Alaska county sites', compare }).lead,
        'Alaska county sites score 76 on average, 1 point above the U.S. county average of 75.');
    assert.equal(scoreSummary(summary({ averages: { overall: 75 } }), { population: 'Alaska county sites', compare }).lead,
        'Alaska county sites score 75 on average, the same as the U.S. county average of 75.');
    assert.equal(scoreSummary(summary({ averages: { overall: 70, accessibility: 72 } }), { topic: 'accessibility', topicName: 'accessibility', population: 'Alaska county sites', compare: { average: 80, label: 'U.S. county average' } }).lead,
        'Alaska county sites score 72 on average for accessibility, 8 points below the U.S. county average of 80.');
});

test('scoreSummary ignores a comparison with no average', () => {
    assert.match(scoreSummary(summary(), { compare: { average: undefined, label: 'U.S. county average' } }).lead, /get a C on average/);
});

test('scoreSummary uses the singular for one scanned site', () => {
    const one = summary({ scoredCount: 1, averages: { overall: 73 }, gradeDistribution: { overall: { A: 0 } } });
    const s = scoreSummary(one, { population: 'Alaska county sites', compare: { average: 75, label: 'U.S. county average' } });
    assert.equal(s.lead, 'The Alaska county site scores 73, 2 points below the U.S. county average of 75.');
    assert.equal(s.checkedIntro, 'We checked 1 homepage for');
    assert.equal(s.shareA, 'It does not earn an A.');
    const plain = scoreSummary(one, { population: 'Alaska county sites' });
    assert.equal(plain.lead, 'The Alaska county site on Project ScanGov gets a C, with a score of 73 out of 100.');
    const a = scoreSummary(summary({ scoredCount: 1, averages: { overall: 95 }, gradeDistribution: { overall: { A: 1 } } }), { population: 'Alaska county sites' });
    assert.equal(a.shareA, 'It earns an A.');
});

test('countNoun and singularNoun', () => {
    assert.equal(countNoun(1, 'Alaska county websites'), '1 Alaska county website');
    assert.equal(countNoun(27, 'Alaska county websites'), '27 Alaska county websites');
    assert.equal(countNoun(0, 'county sites'), '0 county sites');
    assert.equal(countNoun(3000, 'county sites'), '3,000 county sites');
    assert.equal(singularNoun('cities'), 'city');
    assert.equal(singularNoun('county sites'), 'county site');
});

test('scoreSummary says when a group is too small to average', () => {
    const three = summary({ scoredCount: 3, averages: { overall: 80 }, gradeDistribution: { overall: { A: 1 } } });
    assert.equal(scoreSummary(three, { population: 'Ivy League sites', noAverage: true }).lead, 'We scanned only 3 Ivy League sites, too few for an average.');
    const one = summary({ scoredCount: 1, averages: { overall: 80 }, gradeDistribution: { overall: { A: 0 } } });
    assert.equal(scoreSummary(one, { population: 'Ivy League sites', noAverage: true }).lead, 'We scanned only 1 Ivy League site, too few for an average.');
});

test('rankingSentence gives the average and grade', () => {
    assert.equal(rankingSentence(summary(), { population: 'county sites' }), 'County sites score 76 on average, a C.');
    assert.equal(rankingSentence(summary(), { topic: 'accessibility', topicName: 'accessibility', population: 'sites' }), 'Sites score 72 on average for accessibility, a C.');
    assert.equal(rankingSentence(summary({ averages: { overall: 91 } }), { population: 'state sites' }), 'State sites score 91 on average, an A.');
    assert.equal(rankingSentence(summary({ scoredCount: 1, averages: { overall: 80 } }), { population: 'state sites' }), 'The state site scores 80, a B.');
    assert.equal(rankingSentence(summary({ scoredCount: 0 }), {}), '');
});

function edition({ year = 2026, quarter = 4, avg = 80, aCount = 900, scored = 6000, groups = [['counties', 'county sites', 76], ['edu', 'education sites', 85]], failures = [['security', 'hsts', 'HSTS', 0.5], ['accessibility', 'alt', 'Image alt', 0.3]] } = {}) {
    const topic = (average, a, total) => ({ average, grades: { A: { count: a, share: a / total } }, failures: failures.map(([t, key, label, share]) => ({ topic: t, key, label, share, failCount: Math.round(share * total) })) });
    return {
        year, quarter,
        groups: [
            { key: 'all', noun: 'sites', scoredCount: scored, topics: { overall: topic(avg, aCount, scored) } },
            ...groups.map(([key, noun, a]) => ({ key, noun, scoredCount: 100, topics: { overall: topic(a, 10, 100) } })),
        ],
    };
}

test('editionIntro for the first edition', () => {
    assert.deepEqual(editionIntro(edition()), [
        'Websites on Project ScanGov scored 80 on average in Q4 2026, a B.',
        '15% earned an A.',
        'Education sites scored highest (85) and county sites lowest (76).',
        'The most common failure was HSTS, on 50% of scanned sites.',
    ]);
});

test('editionChanges compares with the edition before', () => {
    const before = edition({ quarter: 3, avg: 78, aCount: 850, groups: [['counties', 'county sites', 77], ['edu', 'education sites', 82]], failures: [['security', 'hsts', 'HSTS', 0.55], ['accessibility', 'alt', 'Image alt', 0.25]] });
    assert.deepEqual(editionChanges(edition(), before), [
        'The average rose 2 points from 78 in Q3 2026.',
        '50 more sites earned an A than in Q3 2026.',
        'Education sites gained the most, up 3 points.',
        'County sites dropped the most, down 1 point.',
        'Image alt failures grew from 25% to 30%.',
        'HSTS failures shrank from 55% to 50%.',
    ]);
    assert.equal(editionIntro(edition(), before).length, 10);
});

test('editionChanges when nothing moved', () => {
    assert.deepEqual(editionChanges(edition(), edition({ quarter: 3 })), ['The average held at 80, the same as in Q3 2026.']);
});
