import { test } from 'node:test';
import assert from 'node:assert/strict';
import { domainIssues } from './domain-issues.js';
import { indexAttributes } from './wcag.js';

const audits = {
    accessibility: { attributes: [
        { key: 'image-alt', displayName: 'Images have alternate text', shortName: 'Image text', description: 'Alt text.', wcag: { level: 'A' } },
        { key: 'color-contrast', displayName: 'Color contrast', description: 'Contrast.' },
    ] },
    botability: { attributes: [
        { key: 'xml', scorekey: 'xml_sitemap', displayName: 'XML sitemap', description: 'Sitemap.', sitewide: true },
    ] },
};
const index = indexAttributes(audits);
const keys = ['accessibility', 'botability', 'security'];
const domain = {
    status: 200,
    scores: { accessibility: { score: 50, correct: 1, all: 2 }, botability: { score: 0, correct: 0, all: 1 }, security: {} },
    accessibility: { 'image-alt': false, 'color-contrast': true },
    botability: { xml_sitemap: false },
    security: { https: false },
};

test('lists failing standards with names, in topic order', () => {
    const issues = domainIssues(domain, keys, index);
    assert.deepEqual(issues.map((i) => [i.topic, i.attribute, i.key, i.name]), [
        ['accessibility', 'image-alt', 'image-alt', 'Image text'],
        ['botability', 'xml_sitemap', 'xml', 'XML sitemap'],
    ]);
    assert.equal(issues[0].wcag.level, 'A');
    assert.equal(issues[1].sitewide, true);
});

test('skips indicators with no score', () => {
    assert.ok(!domainIssues(domain, keys, index).some((i) => i.topic === 'security'));
});

test('one indicator', () => {
    assert.deepEqual(domainIssues(domain, keys, index, 'botability').map((i) => i.attribute), ['xml_sitemap']);
});

test('a site that was not scanned has no issues', () => {
    assert.deepEqual(domainIssues({ ...domain, status: 403 }, keys, index), []);
    assert.deepEqual(domainIssues(undefined, keys, index), []);
});

test('an unknown standard keeps its key as the name', () => {
    const issues = domainIssues({ ...domain, accessibility: { mystery: false } }, ['accessibility'], index);
    assert.deepEqual(issues, [{ topic: 'accessibility', attribute: 'mystery', key: 'mystery', name: 'mystery', description: '', wcag: null, sitewide: false }]);
});
