// Computed metadata for the education group pages (group.html). Every branch
// falls back to the page's own value, or to the topicRankings chunk on
// topic.html (see ../rankings.11tydata.js, whose computed values these
// override), so index.html and topic.html in this directory are unaffected.
//
// Titles follow the query-bearing pattern from ../notes/plans/06 and stay
// short; a long system or conference name is the one thing that can push a
// title past 60 characters, and the name cannot be cut.

import { rankingCrumbs } from '../../../scripts/ranking-nav.js';
import { reportSchema } from '../../../scripts/report-schema.js';
import { rankingsPageSchema } from '../../../scripts/ranking-report.js';
import { pageMember, pageTitle } from '../../../scripts/topic-rankings.js';

const crumbs = [
  { title: 'Rankings', url: '/rankings/' },
  { title: 'Education', url: '/rankings/edu/' },
];

const fmt = new Intl.NumberFormat('en-US');

function groupOf(data) {
  return data.gp ? data.gp.group : null;
}

function topicName(data) {
  return data.gp && data.gp.topicInfo ? data.gp.topicInfo.displayName.toLowerCase() : null;
}

function titleBase(g) {
  return {
    state: `${g.name} college websites`,
    system: `${g.name} websites`,
    metro: `${g.shortName} research university websites`,
    research: `${g.shortName} research university websites`,
    list: g.titleBase || `${g.name} websites`,
    conference: `${g.name} websites`,
  }[g.kind] || `${g.name} websites`;
}

// The h1, like the other report pages: "Alabama college website scores",
// "HBCU website accessibility scores".
function groupTitle(g, topic) {
  const base = titleBase(g).replace(/websites$/, 'website');
  return `${base} ${topic ? `${topic} ` : ''}scores`;
}

// The browser title adds how many sites the page ranks.
function groupSeoTitle(g, topic) {
  const n = g.scoredCount;
  return `${groupTitle(g, topic)}: how ${fmt.format(n)} ${n === 1 ? 'site ranks' : 'sites rank'}`;
}

// Groups that are places get spatialCoverage in the structured data.
function placeOf(g) {
  if (g.kind === 'state' || g.kind === 'research') return `${g.shortName}, United States`;
  if (g.kind === 'metro') return g.shortName;
  return null;
}

function groupDescription(g, topic, data) {
  const what = topic ? `${topic[0].toUpperCase()}${topic.slice(1)} scores, grades, and the most common failures` : 'Rankings, grades, and the most common failures';
  const scope = g.kind === 'state'
    ? `${fmt.format(g.headlineCount)} public and ${fmt.format(g.count - g.headlineCount)} private college and university websites in ${g.name}`
    : `${fmt.format(g.count)} ${g.headlineNoun.replace(/ sites$/, ' websites')}`;
  return `${what} for ${scope}, from ScanGov homepage scans.`;
}

// Rows for the Dataset and ItemList schema: the headline sections' rows for this view.
function groupMember(g, topic) {
  const key = topic || 'overall';
  return g.sections.filter(s => s.inHeadline).flatMap(s => s.byTopic[key]);
}

export default {
  eleventyComputed: {
    title: (data) => {
      const g = groupOf(data);
      return g ? groupTitle(g, topicName(data)) : pageTitle(data);
    },
    seoTitle: (data) => {
      const g = groupOf(data);
      return g ? groupSeoTitle(g, topicName(data)) : data.seoTitle;
    },
    description: (data) => {
      const g = groupOf(data);
      return g ? groupDescription(g, topicName(data), data) : data.description;
    },
    breadcrumbParent: (data) => {
      const g = groupOf(data);
      if (!g) { const c = rankingCrumbs(data); return c ? c.parents : data.breadcrumbParent; }
      return data.gp.topic ? [...crumbs, { title: g.name, url: g.url }] : crumbs;
    },
    breadcrumbCurrent: (data) => {
      const g = groupOf(data);
      if (!g) { const c = rankingCrumbs(data); return c ? c.current : data.breadcrumbCurrent; }
      return data.gp.topic ? data.gp.topicInfo.displayName : g.name;
    },
    siteCountOverride: (data) => {
      const g = groupOf(data);
      return g ? g.count : data.siteCountOverride;
    },
    member: (data) => {
      const g = groupOf(data);
      return g ? groupMember(g, data.gp.topic) : pageMember(data);
    },
    // Group pages: the report structured data (scripts/report-schema.js), like Pulse
    // and the indicator pages: the scan results as a Dataset, the breadcrumb, and the
    // highest-scoring headline sites. Other pages in this directory keep the rankings
    // Dataset + ItemList from ../rankings.11tydata.js, declared here too because this
    // file's computed values replace the parent's.
    schema: (data) => {
      const g = groupOf(data);
      if (g) {
        const topic = topicName(data);
        const label = data.gp.topic ? data.gp.topicInfo.displayName : null;
        const crumbs2 = [
          { name: data.site.title, path: '/' },
          { name: 'Rankings', path: '/rankings/' },
          { name: 'Education', path: '/rankings/edu/' },
          { name: g.name, path: g.url },
        ];
        if (data.gp.topic) crumbs2.push({ name: label, path: data.page.url });
        const variables = data.gp.topic
          ? [`${label} score`, `${label} grade`]
          : ['Overall score', 'Grade', ...((data.topics && data.topics.names) || []).map(v => `${v} score`)];
        const place = placeOf(g);
        const rows = groupMember(g, data.gp.topic).filter(d => Number.isFinite(d.score)).sort((a, b) => b.score - a.score);
        return reportSchema({
          site: data.site,
          updated: data.updatedTime && data.updatedTime.iso ? data.updatedTime.iso.slice(0, 10) : undefined,
          name: groupSeoTitle(g, topic),
          description: groupDescription(g, topic, data),
          path: data.page.url,
          keywords: ['college websites', 'university websites', `${g.shortName} websites`, 'website scores', ...(topic ? [topic, `website ${topic}`] : [])],
          scanWindow: g.scanWindow,
          variables: variables.map(v => ({ '@type': 'PropertyValue', name: v })),
          measurementTechnique: data.gp.topic ? `https://standards.scangov.org/${data.gp.topic}/` : 'https://standards.scangov.org/',
          spatialCoverage: place ? { '@type': 'Place', name: place } : undefined,
          breadcrumbs: crumbs2,
          topRows: rows,
          listName: `Highest ${topic || 'overall'} scores among ${g.headlineNoun}`,
        });
      }
      return rankingsPageSchema(data);
    },
  },
};
