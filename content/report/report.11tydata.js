// Computed metadata for the Scores pages (once called Pulse) (index.html paginates _data/pulsePages.js
// with alias `pp`). The all-sites page keeps the state map unfurl image from
// scripts/og-map.js; the group pages use the site default.
import { reportSchema } from '../../scripts/report-schema.js';

export default {
  eleventyComputed: {
    // The h1 ("County website scores") and the longer browser title for search results.
    title: (data) => (data.pp ? data.pp.title : data.title),
    seoTitle: (data) => (data.pp ? data.pp.seoTitle : data.seoTitle),
    description: (data) => (data.pp ? data.pp.description : data.description),
    ogImage: (data) => (data.pp && data.pp.isAll ? 'pulse-map-og.png' : undefined),
    // The version query busts unfurl caches after each scan.
    ogImageCacheBust: (data) => !!(data.pp && data.pp.isAll),
    ogImageAlt: (data) => (data.pp && data.pp.isAll
      ? 'Map of the United States with each state colored by the overall grade of its main state site'
      : undefined),
    // Structured data for search: the scan results as a Dataset, the breadcrumb,
    // and the top sites the page lists (scripts/report-schema.js).
    schema: (data) => {
      const pp = data.pp;
      if (!pp) return data.schema;
      const crumbs = [{ name: data.site.title, path: '/' }, { name: 'Scores', path: '/scores/' }];
      if (!pp.isAll) crumbs.push({ name: pp.label, path: pp.permalink });
      return reportSchema({
        site: data.site,
        updated: data.updatedTime && data.updatedTime.iso ? data.updatedTime.iso.slice(0, 10) : undefined,
        name: pp.seoTitle,
        description: pp.description,
        path: pp.permalink,
        keywords: ['website scores', 'website accessibility', 'website security', 'website usability', 'website readability', 'bot access', pp.noun],
        scanWindow: pp.summary.scanWindow,
        // map, not concat: Eleventy's computed-data proxy breaks concat on its arrays.
        variables: ['Overall score', 'Grade', ...((data.topics && data.topics.names) || []).map(v => `${v} score`)].map(v => ({ '@type': 'PropertyValue', name: v })),
        measurementTechnique: 'https://standards.scangov.org/',
        downloadKey: pp.key,
        // Only the groups whose list is U.S. by definition.
        spatialCoverage: pp.key === 'states' || pp.key === 'counties' ? 'United States' : undefined,
        breadcrumbs: crumbs,
        topRows: pp.topRows,
        listName: `Top ${pp.noun} by overall score`,
      });
    },
    // The Download menu in the row above the h1 (_includes/data-download.html).
    dataDownloadKey: (data) => (data.pp ? data.pp.key : data.dataDownloadKey),
    // The group pills above the h1 (_includes/filters-bar.html).
    groupPills: (data) => (data.pp ? { base: '/scores/', active: data.pp.key, allSegment: '', suffix: '', available: false } : data.groupPills),
    // The "Sites: N" line in the jumbotron shows the group's list size.
    siteCountOverride: (data) => (data.pp && !data.pp.isAll ? data.pp.summary.count : data.siteCountOverride),
  },
};
