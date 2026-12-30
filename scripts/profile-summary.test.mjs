import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareWord, orgName, possessive, leadSentence, failingStandards, summarizeProfile, describeProfile } from './profile-summary.js';

const audits = {
  botability: {
    displayName: 'Botability',
    attributes: [
      { key: 'link-text', displayName: 'Link text', description: 'Links use descriptive text.', impact: 1 },
      { key: 'schema-government-organization', displayName: 'GovernmentOrganization Schema.org type', shortName: 'Government schema', description: 'Homepage is marked up as an official government organization.', impact: 2 },
    ],
  },
  security: {
    displayName: 'Security',
    attributes: [
      { key: 'x-content-type-options', scorekey: 'xcontenttypeoptions', displayName: 'X-Content-Type-Options', shortName: 'File type protection', description: 'The site tells browsers not to guess the type of files it serves.', impact: 3 },
      { key: 'https', displayName: 'HTTPS', description: 'Uses HTTPS.', impact: 3 },
    ],
  },
};

const stateNames = { CA: { name: 'California', slug: 'ca' }, KS: { name: 'Kansas', slug: 'ks' } };

function site(overrides = {}) {
  return {
    urlkey: 'santacruzcountyca.gov',
    name: 'Santa Cruz County, CA',
    status: 200,
    overallScore: 81,
    time: Date.UTC(2026, 9, 28, 18),
    scores: {
      botability: { score: 50, correct: 2, all: 4, attributes: { 'link-text': false, 'schema-government-organization': false } },
      security: { score: 50, correct: 1, all: 2, attributes: { xcontenttypeoptions: false, https: true } },
    },
    ...overrides,
  };
}

test('compareWord uses plain words', () => {
  assert.equal(compareWord(81, 76), 'higher than');
  assert.equal(compareWord(70, 76), 'lower than');
  assert.equal(compareWord(81, 81), 'the same as');
  assert.equal(compareWord(81, null), '');
});

test('orgName drops a trailing state code or state name only', () => {
  assert.equal(orgName({ name: 'Santa Cruz County, CA' }, stateNames), 'Santa Cruz County');
  assert.equal(orgName({ name: 'Johnson County, Kansas' }, stateNames), 'Johnson County');
  assert.equal(orgName({ name: 'University of Maryland, Baltimore' }, stateNames), 'University of Maryland, Baltimore');
  assert.equal(orgName({ name: 'State of California' }, stateNames), 'State of California');
  assert.equal(orgName({}, stateNames), '');
});

test('possessive', () => {
  assert.equal(possessive('Santa Cruz County'), "Santa Cruz County's");
  assert.equal(possessive('U.S. Courts'), "U.S. Courts'");
  assert.equal(possessive('State of Texas'), "State of Texas's");
  assert.equal(possessive('State of Illinois'), "State of Illinois's");
});

test('leadSentence names the org, or falls back to the domain', () => {
  assert.equal(leadSentence(site(), stateNames), "Santa Cruz County's homepage, santacruzcountyca.gov, gets a B, with a score of 81 out of 100");
  assert.equal(leadSentence(site({ name: '' }), stateNames), 'santacruzcountyca.gov gets a B, with a score of 81 out of 100');
  assert.equal(leadSentence(site({ overallScore: 95 }), stateNames), "Santa Cruz County's homepage, santacruzcountyca.gov, gets an A, with a score of 95 out of 100");
  assert.equal(leadSentence(site({ overallScore: 40 }), stateNames), "Santa Cruz County's homepage, santacruzcountyca.gov, gets an F, with a score of 40 out of 100");
});

test('failingStandards sorts by impact, then topic order, names each by its short name, and carries descriptions', () => {
  const list = failingStandards(site(), audits, 3);
  assert.deepEqual(list.map((f) => f.name), ['File type protection', 'Government schema', 'Link text']);
  assert.equal(list[0].description, 'The site tells browsers not to guess the type of files it serves.');
  assert.equal(list[0].url, 'https://standards.scangov.org/xcontenttypeoptions/');
  assert.equal(failingStandards(site(), audits, 1).length, 1);
});

test('summarizeProfile builds the summary text', () => {
  const s = summarizeProfile(site(), audits, { all: 81, counties: 76 }, 'counties', stateNames);
  assert.equal(s.lead, "Santa Cruz County's homepage, santacruzcountyca.gov, gets a B, with a score of 81 out of 100.");
  assert.equal(s.compare, 'That is higher than the typical county website (76) and the same as the typical site on Project ScanGov (81).');
  assert.equal(s.checked, 'We checked its homepage on October 28, 2026. It passes 3 of 6 standards for botability and security.');
  assert.equal(s.failing.length, 3);
  const p = s.leadParts;
  assert.equal(`${p.orgPrefix}${p.key}${p.rest}.`, s.lead);
  assert.equal(p.url, 'https://santacruzcountyca.gov/');
  assert.equal(s.checkedIntro, 'We checked its homepage on October 28, 2026. It passes 3 of 6 standards for');
  assert.deepEqual(s.topicLinks, [
    { name: 'botability', url: 'https://standards.scangov.org/botability/' },
    { name: 'security', url: 'https://standards.scangov.org/security/' },
  ]);
  const noOrg = summarizeProfile(site({ name: '' }), audits, {}, 'counties', stateNames).leadParts;
  assert.equal(`${noOrg.orgPrefix}${noOrg.key}${noOrg.rest}`, 'santacruzcountyca.gov gets a B, with a score of 81 out of 100');
});

test('summarizeProfile edge cases', () => {
  assert.equal(summarizeProfile(site({ status: 500 }), audits, {}, 'counties'), null);
  const noMedians = summarizeProfile(site({ time: null }), audits, {}, 'counties', stateNames);
  assert.equal(noMedians.compare, '');
  assert.equal(noMedians.checked, 'Its homepage passes 3 of 6 standards for botability and security.');
  const nationalOnly = summarizeProfile(site(), audits, { all: 90 }, 'counties', stateNames);
  assert.equal(nationalOnly.compare, 'That is lower than the typical site on Project ScanGov (90).');
  const allPass = site({
    scores: {
      botability: { score: 100, correct: 2, all: 2, attributes: { 'link-text': true, 'schema-government-organization': true } },
      security: { score: 100, correct: 2, all: 2, attributes: { xcontenttypeoptions: true, https: true } },
    },
  });
  assert.deepEqual(summarizeProfile(allPass, audits, {}, 'counties').failing, []);
});

test('overview meta description matches the first summary sentence', () => {
  assert.equal(
    describeProfile(site(), 'overview', audits, stateNames),
    "Santa Cruz County's homepage, santacruzcountyca.gov, gets a B, with a score of 81 out of 100 on Project ScanGov. Homepage scanned October 28, 2026.",
  );
});
