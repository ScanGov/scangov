// Text and JSON-LD for profile, org, and rankings pages. Pure functions so
// the directory data files (content/*/*.11tydata.js) stay small and testable.
// scangov.org scans homepages only; wording here must not claim a site scan.
//
// The topic list comes from audits.json (scripts/topics.js): every function
// that names topics takes the `audits` object, and falls back to the four
// long-standing topics when it is not given.

import { topicKeysFrom, topicSentence, topicName } from './topics.js';
import { shortName } from './standard-name.js';

const DATASET_URL = 'https://data.scangov.org/datasets/homepage-audits/';
const CATALOG = { '@type': 'DataCatalog', name: 'ScanGov Data', url: 'https://data.scangov.org/' };
const LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
// "Accessibility, botability, security, and usability"
function topicsCapitalized(audits) {
  const s = topicSentence(audits);
  return s[0].toUpperCase() + s.slice(1);
}

// isPartOf points at the parent dataset, which is fully described at DATASET_URL.
// It carries @id so Google treats it as that same entity rather than a new one on
// every profile page, and a description because Dataset requires one - without it
// Search Console flags one invalid Dataset per page.
function parentDataset(audits) {
  return {
    '@type': 'Dataset',
    '@id': DATASET_URL,
    name: 'ScanGov homepage audits',
    description: `${topicsCapitalized(audits)} scan results for the homepage of every site on the ScanGov list, published as open data by ScanGov.`,
    url: DATASET_URL,
  };
}

export function gradeThis(score) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

export function formatDate(ms) {
  if (!ms) return '';
  return new Date(ms).toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'long', day: 'numeric' });
}

export function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function scanned(domain) {
  return domain && domain.status === 200 && typeof domain.overallScore === 'number';
}

function topicGrade(domain, topic) {
  const score = domain.scores?.[topic]?.score;
  return typeof score === 'number' ? gradeThis(score) : '-';
}

// One sentence per profile view so the three indexable subpages are not
// near-duplicates of each other.
export function describeProfile(domain, view, audits, stateNames = {}) {
  const name = domain.urlkey || domain.url;
  const date = formatDate(domain.time);
  const when = date ? ` Homepage scanned ${date}.` : '';
  if (!scanned(domain)) {
    const status = domain.status ? ` (HTTP ${domain.status})` : '';
    return `${name} could not be scanned by Project ScanGov${status}.${when} Grades return when the homepage responds.`;
  }
  const overall = gradeThis(domain.overallScore);
  const topics = topicSentence(audits);
  // Only the topics this record was graded on, in topic order.
  const grades = topicKeysFrom(audits)
    .filter((t) => typeof domain.scores?.[t]?.score === 'number')
    .map((t) => `${topicGrade(domain, t)} ${((audits?.[t] && audits[t].displayName) || t).toLowerCase()}`)
    .join(', ');
  switch (view) {
    case 'pulse':
      return `How ${name} ${topics} grades have changed over time on Project ScanGov. Currently ${overall} overall.${when}`;
    case 'changelog':
      return `Standards ${name} started passing or failing between Project ScanGov scans, newest first. Currently ${overall} overall.${when}`;
    case 'details':
      return `Every ${topics} standard ${name} passes or fails on Project ScanGov, with how to fix each one. ${overall} overall.${when}`;
    case 'report':
      return `Printable Project ScanGov report card for ${name}: ${overall} overall, ${grades}.${when}`;
    default:
      // Matches the first sentence of the summary box on the page.
      return `${leadSentence(domain, stateNames)} on Project ScanGov.${when}`;
  }
}

export function describeOrg(org, view, audits) {
  const domains = org.domains || [];
  const scoredDomains = domains.filter(scanned);
  const avg = scoredDomains.length ? Math.round(scoredDomains.reduce((sum, d) => sum + d.overallScore, 0) / scoredDomains.length) : null;
  const count = `${domains.length} website${domains.length === 1 ? '' : 's'}`;
  const grade = avg === null ? '' : `, average grade ${gradeThis(avg)}`;
  const examples = domains.slice(0, 3).map((d) => d.urlkey).join(', ');
  if (view === 'pulse') {
    return `How the ${count} managed by ${org.name} have changed over time on Project ScanGov${grade}. Includes ${examples}.`;
  }
  return `${count} managed by ${org.name} on Project ScanGov${grade}: ${examples}. ${topicsCapitalized(audits)} grades for each.`;
}

// Median overallScore across a list of domains, ignoring unscanned ones.
export function medianScore(domains) {
  const scores = domains.filter(scanned).map((d) => d.overallScore).sort((a, b) => a - b);
  if (!scores.length) return null;
  const mid = Math.floor(scores.length / 2);
  return scores.length % 2 ? scores[mid] : Math.round((scores[mid - 1] + scores[mid]) / 2);
}

// Up to `limit` failing standards, highest impact first (topic order breaks
// ties), with display names and plain descriptions from audits.json and a
// link to the standard's page.
export function failingStandards(domain, audits, limit = 3) {
  const out = [];
  for (const topic of topicKeysFrom(audits)) {
    const attrs = domain.scores?.[topic]?.attributes || {};
    for (const [key, passed] of Object.entries(attrs)) {
      if (passed) continue;
      const def = (audits?.[topic]?.attributes || []).find((a) => a.key === key || a.scorekey === key);
      out.push({
        key,
        topic,
        name: shortName(def) || key,
        description: def?.description || '',
        impact: def?.impact || 0,
        url: `https://standards.scangov.org/${slugify(key)}/`,
      });
    }
  }
  // Array.prototype.sort is stable, so equal impacts keep topic order.
  return out.sort((a, b) => b.impact - a.impact).slice(0, limit);
}

export function compareWord(score, median) {
  if (median === null || median === undefined) return '';
  if (score > median) return 'higher than';
  if (score < median) return 'lower than';
  return 'the same as';
}

// "the typical county website": the site's ranking group, in plain words.
const GROUP_SITE = { states: 'state website', cities: 'city website', counties: 'county website', edu: 'college website', federal: 'federal website' };

// The organization name without a trailing state ("Santa Cruz County, CA" and
// "Johnson County, Kansas" both lose the state). `stateNames` is
// _data/stateNames.json; without it only two-letter codes are dropped.
export function orgName(domain, stateNames = {}) {
  const name = String(domain?.name || '').trim();
  const m = name.match(/^(.+),\s*([^,]+)$/);
  if (!m) return name;
  const states = Object.values(stateNames || {}).map((s) => s.name);
  return /^[A-Z]{2}$/.test(m[2]) || states.includes(m[2]) ? m[1].trim() : name;
}

// "County's", "Courts'", "Texas's": a plain s on a word ending in a
// consonant or e reads as a plural and takes only the apostrophe.
export function possessive(name) {
  return /[^aiosu]s$/i.test(name) ? `${name}'` : `${name}'s`;
}

// "Santa Cruz County's homepage, santacruzcountyca.gov, gets a B, with a score
// of 81 out of 100", or "example.gov gets a B, ..." when there is no org name.
// The lead sentence in parts, so the page can link the domain:
// orgPrefix ("Santa Cruz County's homepage, " or ""), key, and rest
// ("gets a B, with a score of 81 out of 100"). rest starts with a comma
// when there is an org name, closing the phrase around the domain.
export function leadParts(domain, stateNames = {}) {
  const key = String(domain.urlkey || domain.url);
  const org = orgName(domain, stateNames);
  const hasOrg = !!org && org.toLowerCase() !== key.toLowerCase();
  const grade = gradeThis(domain.overallScore);
  return {
    orgPrefix: hasOrg ? `${possessive(org)} homepage, ` : '',
    key,
    rest: `${hasOrg ? ',' : ''} gets ${grade === 'A' || grade === 'F' ? 'an' : 'a'} ${grade}, with a score of ${domain.overallScore} out of 100`,
  };
}

export function leadSentence(domain, stateNames = {}) {
  const p = leadParts(domain, stateNames);
  return `${p.orgPrefix}${p.key}${p.rest}`;
}

// Data for the summary box on the profile overview page. Text comes back as
// plain strings (the template escapes them); links stay in the template.
export function summarizeProfile(domain, audits, medians, category, stateNames = {}) {
  if (!scanned(domain)) return null;
  // Only the topics this record was graded on, in topic order.
  const topics = topicKeysFrom(audits).filter((t) => typeof domain.scores?.[t]?.score === 'number');
  const passed = topics.reduce((n, t) => n + (domain.scores?.[t]?.correct || 0), 0);
  const total = topics.reduce((n, t) => n + (domain.scores?.[t]?.all || 0), 0);
  const score = domain.overallScore;
  const categoryMedian = medians?.[category] ?? null;
  const nationalMedian = medians?.all ?? null;
  const parts = [];
  if (categoryMedian !== null) parts.push(`${compareWord(score, categoryMedian)} the typical ${GROUP_SITE[category] || 'website in its group'} (${categoryMedian})`);
  if (nationalMedian !== null) parts.push(`${compareWord(score, nationalMedian)} the typical site on Project ScanGov (${nationalMedian})`);
  const date = formatDate(domain.time);
  const standards = `${passed} of ${total} standards for ${topicSentence(audits, topics)}`;
  const passes = `It passes ${passed} of ${total} standards for`;
  return {
    // Linked versions of `lead` and `checked`: the template links the domain
    // and each topic (to its standards.scangov.org page).
    leadParts: { ...leadParts(domain, stateNames), url: `https://${domain.urlkey || domain.url}/` },
    checkedIntro: date ? `We checked its homepage on ${date}. ${passes}` : `Its homepage passes ${passed} of ${total} standards for`,
    topicLinks: topics.map((t) => ({ name: topicName(audits, t).toLowerCase(), url: `https://standards.scangov.org/${t}/` })),
    grade: gradeThis(score),
    score,
    passed,
    total,
    category,
    categoryMedian,
    nationalMedian,
    lead: `${leadSentence(domain, stateNames)}.`,
    compare: parts.length ? `That is ${parts.join(' and ')}.` : '',
    checked: date ? `We checked its homepage on ${date}. It passes ${standards}.` : `Its homepage passes ${standards}.`,
    failing: failingStandards(domain, audits, 3),
    date,
  };
}

function breadcrumb(siteUrl, crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: siteUrl + url })),
  };
}

// Home, then the page's visible breadcrumb (breadcrumbParent entries and
// breadcrumbCurrent, as _includes/breadcrumb-default.html renders them), as
// [name, url] pairs for breadcrumb(). The current page has no visible link,
// so it takes pageUrl.
export function visibleCrumbs(parents, current, pageUrl) {
  const crumbs = [['Home', '/']];
  for (const p of parents || []) crumbs.push([p.title, p.url]);
  if (current) crumbs.push([current, pageUrl]);
  return crumbs;
}

// A page whose only structured data is its breadcrumb (issue pages).
export function breadcrumbSchema(siteUrl, crumbs) {
  return { '@context': 'https://schema.org', '@graph': [breadcrumb(siteUrl, crumbs)] };
}

// `context` (scripts/site-context.js) adds the group hub and, for counties,
// the state page to the breadcrumb so it matches the visible links.
export function profileSchema(domain, view, siteUrl, pageUrl, context, audits) {
  const name = domain.urlkey || domain.url;
  const base = `/profile/${slugify(name)}/`;
  const crumbs = [['Home', '/'], ['Rankings', '/rankings/']];
  if (context?.hubUrl) crumbs.push([`${context.categoryLabel[0].toUpperCase()}${context.categoryLabel.slice(1)} rankings`, context.hubUrl]);
  if (context?.statePageUrl) crumbs.push([context.stateName, context.statePageUrl]);
  crumbs.push([name, `${base}overall/`]);
  if (view && view !== 'overview') crumbs.push([view.charAt(0).toUpperCase() + view.slice(1), pageUrl]);
  const graph = [breadcrumb(siteUrl, crumbs)];
  if (scanned(domain)) {
    graph.push({
      '@type': 'Dataset',
      name: `Project ScanGov scan results for ${name}`,
      description: describeProfile(domain, 'overview', audits),
      url: siteUrl + pageUrl,
      ...(domain.time ? { dateModified: new Date(domain.time).toISOString() } : {}),
      license: LICENSE,
      creator: { '@type': 'Organization', name: 'ScanGov', url: 'https://scangov.com' },
      includedInDataCatalog: CATALOG,
      isPartOf: parentDataset(audits),
      // Only the topics this record was graded on.
      variableMeasured: topicKeysFrom(audits)
        .filter((t) => typeof domain.scores?.[t]?.score === 'number')
        .map((t) => ({ '@type': 'PropertyValue', name: `${t} score`, value: domain.scores[t].score })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function orgSchema(org, view, siteUrl, pageUrl) {
  const domains = org.domains || [];
  const base = `/org/${slugify(org.name)}/`;
  const crumbs = [['Home', '/'], ['Rankings', '/rankings/'], [org.name, base]];
  if (view === 'pulse') crumbs.push(['Pulse', pageUrl]);
  const isEdu = domains.length > 0 && domains.every((d) => (d.urlkey || '').endsWith('.edu'));
  const first = domains[0];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(siteUrl, crumbs),
      {
        '@type': isEdu ? 'EducationalOrganization' : 'GovernmentOrganization',
        name: org.name,
        ...(first ? { url: first.redirect || first.requestedUrl || `https://${first.urlkey}/` } : {}),
        subjectOf: { '@type': 'WebPage', url: siteUrl + pageUrl },
      },
    ],
  };
}

// `crumbs` (optional, [name, url] pairs) replaces the default Home > Rankings >
// title trail, so a nested page (a state's county rankings) can match the
// breadcrumb it shows.
export function rankingsSchema(members, title, description, siteUrl, pageUrl, updatedIso, audits, crumbs = null) {
  const list = (members || []).slice(0, 100);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(siteUrl, crumbs || [['Home', '/'], ['Rankings', '/rankings/'], [title, pageUrl]]),
      {
        '@type': 'Dataset',
        name: `Project ScanGov ${title}`,
        description,
        url: siteUrl + pageUrl,
        ...(updatedIso ? { dateModified: updatedIso } : {}),
        license: LICENSE,
        creator: { '@type': 'Organization', name: 'ScanGov', url: 'https://scangov.com' },
        includedInDataCatalog: CATALOG,
        isPartOf: parentDataset(audits),
      },
      {
        '@type': 'ItemList',
        name: title,
        numberOfItems: list.length,
        itemListElement: list.map((d, i) => ({
          '@type': 'ListItem',
          position: d.rank || i + 1,
          name: d.urlkey,
          url: `${siteUrl}/profile/${slugify(d.urlkey)}/overall/`,
        })),
      },
    ],
  };
}

// JSON-LD is dropped straight into a <script> block, so keep "<" out of it.
export function toJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}
