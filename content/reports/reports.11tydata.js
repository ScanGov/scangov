// Computed metadata for the quarterly editions (edition.html paginates
// _data/reportEditions.js with alias `ed`). Every value comes from the snapshot,
// so the title, description, dates and structured data stay fixed once the
// edition is published.
import { reportSchema } from '../../scripts/report-schema.js';

// The list page: a CollectionPage of the editions, newest first, and its breadcrumb.
function listSchema(data) {
  const url = `${data.site.url}/reports/`;
  const editions = data.reportEditions || [];
  const graph = [
    {
      '@type': 'CollectionPage',
      '@id': `${url}#page`,
      name: data.title,
      description: data.description,
      url,
      mainEntity: {
        '@type': 'ItemList',
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        numberOfItems: editions.length,
        itemListElement: editions.map((ed, i) => ({ '@type': 'ListItem', position: i + 1, name: ed.title, url: `${data.site.url}${ed.url}` })),
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [{ name: data.site.title, path: '/' }, { name: 'Reports', path: '/reports/' }]
        .map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: `${data.site.url}${b.path}` })),
    },
  ];
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

export default {
  eleventyComputed: {
    title: (data) => (data.ed ? data.ed.title : data.title),
    // Optional chaining: Eleventy probes these with placeholder data first.
    seoTitle: (data) => (data.ed ? `State of government websites in ${data.ed.quarterName}: how ${Number(data.ed.summary?.count).toLocaleString('en-US')} sites scored` : data.seoTitle),
    description: (data) => (data.ed ? (data.ed.intro || []).slice(0, 2).join(' ') : data.description),
    // The sitemap's lastmod: the day the edition was published, not the data refresh.
    // The list's lastmod is the newest edition's publish date.
    modified: (data) => {
      if (data.ed) return data.ed.published;
      if (data.permalink === '/reports/' && data.reportEditions && data.reportEditions.length) return data.reportEditions[0].published;
      return data.modified;
    },
    schema: (data) => {
      const ed = data.ed;
      if (!ed && data.permalink === '/reports/') return listSchema(data);
      if (!ed || !ed.raw) return data.schema;
      const all = ed.raw.groups.find(g => g.key === 'all');
      return reportSchema({
        site: data.site,
        updated: ed.published,
        datePublished: ed.published,
        name: ed.title,
        description: ed.intro.join(' '),
        path: ed.url,
        keywords: ['website scores', 'government websites', 'website accessibility', 'website security', 'website usability', 'website readability', 'bot access', ed.quarterName],
        temporalCoverage: ed.scanWindow ? `${ed.scanWindow.from}/${ed.scanWindow.to}` : undefined,
        variables: ['Overall score', 'Grade', ...ed.indicators.map(i => `${i.name} score`)].map(v => ({ '@type': 'PropertyValue', name: v })),
        measurementTechnique: 'https://standards.scangov.org/',
        distribution: ['csv', 'json'].map(ext => `${data.site.url}/reports/${ed.edition}.${ext}`),
        breadcrumbs: [{ name: data.site.title, path: '/' }, { name: 'Reports', path: '/reports/' }, { name: ed.quarterName, path: ed.url }],
        topRows: all.topics.overall.top,
        listName: `Highest overall scores in ${ed.quarterName}`,
      });
    },
  },
};
