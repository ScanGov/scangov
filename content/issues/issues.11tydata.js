// Computed metadata for the issue pages (issue.html). Falls back to the
// page's own values so index.html in this directory is unaffected.
//
// Titles follow the query-bearing pattern from ../notes/plans/06: under 60
// characters before header.html appends the site name.

import { reportSchema } from '../../scripts/report-schema.js';
import { humanizeLabel } from '../../scripts/charts/format.js';

const fmt = new Intl.NumberFormat('en-US');

export default {
  eleventyComputed: {
    title: (data) => (data.item ? data.item.title : data.title),
    description: (data) => {
      const it = data.item;
      if (!it) return data.description;
      const shows = it.map ? 'A map, the share in each state, and every site listed'
        : it.byState ? 'The share in each state and every site listed'
        : 'Every site listed';
      return `${fmt.format(it.failCount)} of ${fmt.format(it.testedCount)} scanned ${it.group.descNoun} ${it.issue.failPhrase}. ${shows}, from ScanGov homepage scans.`;
    },
    breadcrumbParent: (data) => (data.item ? [{ title: 'Issues', url: '/issues/' }] : data.breadcrumbParent),
    // An unlisted issue page (scripts/issues.js `unlisted`) builds at its URL
    // but stays out of search results and the sitemap; the index, hubs and
    // Pulse skip it too.
    // Derived from the item only: a computed key that reads its own name
    // is circular to Eleventy and emptied the whole issues sitemap.
    noindex: (data) => !!(data.item && data.item.unlisted),
    sitemap: (data) => !(data.item && data.item.unlisted),
    breadcrumbCurrent: (data) => (data.item ? data.item.title : data.breadcrumbCurrent),
    // The report structured data (scripts/report-schema.js), like Pulse and the
    // indicator pages: the check's results as a Dataset, the breadcrumb it shows
    // (Issues > title), and the first failing sites the page lists. The index page
    // keeps whatever schema it declares itself.
    schema: (data) => {
      const it = data.item;
      if (!it) return data.schema;
      const checkName = it.issue.isFeature ? it.check.label : humanizeLabel(it.check.label);
      return reportSchema({
        site: data.site,
        updated: data.updatedTime && data.updatedTime.iso ? data.updatedTime.iso.slice(0, 10) : undefined,
        name: it.title,
        description: `How many scanned ${it.group.descNoun} fail the ${checkName} ${it.issue.isFeature ? 'checks' : 'check'}, by state where the group has one, with every failing site.`,
        path: data.page.url,
        keywords: [it.issue.label, checkName, it.check.topicLabel.toLowerCase(), it.group.descNoun],
        scanWindow: it.scanWindow,
        variables: [{ '@type': 'PropertyValue', name: `${checkName} result`, description: 'Pass or fail' }],
        measurementTechnique: it.check.standardsUrl,
        // Only the groups whose list is U.S. by definition, as on Pulse.
        spatialCoverage: it.group.key === 'states' || it.group.key === 'counties' ? 'United States' : undefined,
        breadcrumbs: [{ name: data.site.title, path: '/' }, { name: 'Issues', path: '/issues/' }, { name: it.title, path: data.page.url }],
        topRows: it.failing,
        listName: `${it.group.titleNoun} ${it.issue.titleSuffix}`,
        listOrder: 'https://schema.org/ItemListUnordered',
      });
    },
    // The group pills above the h1 (_includes/filters-bar.html).
    groupPills: (data) => (data.item
      ? { base: `/issues/${data.item.issue.slug}/`, active: data.item.group.key, allSegment: 'all/', suffix: '', available: data.item.availableGroups }
      : data.groupPills),
    // The "Sites: N" line in the jumbotron is rendered by the layout; show the
    // group's list size, not the whole dataset.
    siteCountOverride: (data) => (data.item ? data.item.count : data.siteCountOverride),
    // Unfurl image built by scripts/og-issue-map.js; the version query busts
    // link-preview caches after each scan, as on Pulse.
    ogImage: (data) => (data.item && data.item.map ? data.item.ogImage : data.ogImage),
    ogImageCacheBust: (data) => (data.item && data.item.map ? true : data.ogImageCacheBust),
    ogImageAlt: (data) => {
      const it = data.item;
      if (!it || !it.map) return data.ogImageAlt;
      return `Map of U.S. counties highlighting the ${fmt.format(it.failCount)} whose sites ${it.issue.failPhrase}`;
    },
  },
};
