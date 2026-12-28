// Computed metadata for the per-state county pages (state.html and
// state-topic.html). Every branch falls back to the page's own value, or to
// the topicRankings chunk on topic.html (see ../rankings.11tydata.js, whose
// computed values these override), so the other templates in this directory
// are unaffected.
//
// Titles follow the query-bearing pattern from ../notes/plans/06: under 60
// characters before header.html appends the site name.

import { rankingCrumbs } from '../../../scripts/ranking-nav.js';
import { reportSchema } from '../../../scripts/report-schema.js';
import { rankingsPageSchema } from '../../../scripts/ranking-report.js';
import { pageMember, pageTitle } from '../../../scripts/topic-rankings.js';
import { countNoun } from '../../../scripts/narrative.js';
import { topicSentence } from '../../../scripts/topics.js';

const crumbs = [
  { title: 'Rankings', url: '/rankings/' },
  { title: 'Counties', url: '/rankings/counties/' },
];

function stateOf(data) {
  return data.item ? data.item.state : data.st || null;
}

function topicName(data) {
  return data.item ? data.item.topicInfo.displayName.toLowerCase() : null;
}

// The h1, like the other report pages: "Alaska county website scores",
// "Alaska county website accessibility scores".
function heading(st, topic) {
  return `${st.name} county website ${topic ? `${topic} ` : ''}scores`;
}

// The scanned rows for the page's view, best first.
function scoredRows(data) {
  const st = stateOf(data);
  const rows = data.item ? st.byTopic[data.item.topic] : st.counties;
  return (rows || []).filter(d => Number.isFinite(d.score));
}

export default {
  eleventyComputed: {
    title: (data) => {
      const st = stateOf(data);
      if (!st) return pageTitle(data);
      return heading(st, topicName(data));
    },
    // The browser title adds how many sites the page ranks.
    seoTitle: (data) => {
      const st = stateOf(data);
      if (!st) return data.seoTitle;
      const n = st.scoredCount;
      return `${heading(st, topicName(data))}: how ${n.toLocaleString('en-US')} ${n === 1 ? 'site ranks' : 'sites rank'}`;
    },
    description: (data) => {
      const st = stateOf(data);
      if (!st) return data.description;
      const topic = topicName(data);
      return topic
        ? `${topic[0].toUpperCase()}${topic.slice(1)} scores, grades, and the most common failures for ${countNoun(st.count, `${st.name} county websites`)}, from ScanGov homepage scans.`
        : `Rankings, grades, and the most common failures for ${countNoun(st.count, `${st.name} county websites`)} across ${topicSentence(data.audits)}.`;
    },
    breadcrumbParent: (data) => {
      const st = stateOf(data);
      if (!st) { const c = rankingCrumbs(data); return c ? c.parents : data.breadcrumbParent; }
      return data.item
        ? [...crumbs, { title: st.name, url: `/rankings/counties/${st.slug}/` }]
        : crumbs;
    },
    breadcrumbCurrent: (data) => {
      const st = stateOf(data);
      if (!st) { const c = rankingCrumbs(data); return c ? c.current : data.breadcrumbCurrent; }
      return data.item ? data.item.topicInfo.displayName : st.name;
    },
    // The "Sites: N" line in the jumbotron is rendered by the layout, which
    // cannot see {% set %} calls in the page body, so the override lives here.
    siteCountOverride: (data) => {
      const st = stateOf(data);
      return st ? st.count : data.siteCountOverride;
    },
    // Lets content/rankings/rankings.11tydata.js emit Dataset + ItemList
    // JSON-LD for these pages the same way it does for the group pages.
    member: (data) => {
      if (data.item) return data.item.state.byTopic[data.item.topic];
      if (data.st) return data.st.counties;
      return pageMember(data);
    },
    // State pages: the report structured data (scripts/report-schema.js), like Pulse
    // and the indicator pages: the scan results as a Dataset for the state, the
    // breadcrumb, and the highest-scoring sites. Other pages in this directory keep the
    // rankings Dataset + ItemList from ../rankings.11tydata.js, declared here too
    // because this file's computed values replace the parent's.
    schema: (data) => {
      const st = stateOf(data);
      if (st) {
        const topic = topicName(data);
        const label = data.item ? data.item.topicInfo.displayName : null;
        const crumbs = [
          { name: data.site.title, path: '/' },
          { name: 'Rankings', path: '/rankings/' },
          { name: 'Counties', path: '/rankings/counties/' },
          { name: st.name, path: `/rankings/counties/${st.slug}/` },
        ];
        if (data.item) crumbs.push({ name: label, path: data.page.url });
        const variables = data.item
          ? [`${label} score`, `${label} grade`]
          : ['Overall score', 'Grade', ...((data.topics && data.topics.names) || []).map(v => `${v} score`)];
        return reportSchema({
          site: data.site,
          updated: data.updatedTime && data.updatedTime.iso ? data.updatedTime.iso.slice(0, 10) : undefined,
          name: `${heading(st, topic)}: how ${st.scoredCount.toLocaleString('en-US')} ${st.scoredCount === 1 ? 'site ranks' : 'sites rank'}`,
          description: data.description,
          path: data.page.url,
          keywords: ['county websites', `${st.name} county websites`, 'website scores', ...(topic ? [topic, `website ${topic}`] : [])],
          scanWindow: st.scanWindow,
          variables: variables.map(v => ({ '@type': 'PropertyValue', name: v })),
          measurementTechnique: data.item ? `https://standards.scangov.org/${data.item.topic}/` : 'https://standards.scangov.org/',
          spatialCoverage: { '@type': 'Place', name: `${st.name}, United States` },
          breadcrumbs: crumbs,
          topRows: scoredRows(data),
          listName: `Highest ${topic || 'overall'} scores among ${st.name} county sites`,
        });
      }
      return rankingsPageSchema(data);
    },
  },
};
