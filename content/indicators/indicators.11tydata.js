// Search and social metadata for the indicator pages (hub.html paginates
// _data/indicatorPages.js with alias `ip`): /{topic}/ for every site and
// /{topic}/{group}/ for one rankings group. The numbers in the title, description
// and structured data are the numbers on the page, from the same summary.
import { reportSchema } from '../../scripts/report-schema.js';

function facts(data) {
  const ip = data.ip;
  const topic = ip && ip.topic;
  const info = topic && data.audits && data.audits[topic];
  const summary = ip && ip.summary;
  if (!info || !summary) return null;
  const label = info.displayName;
  // "websites" or "county websites"; the h1 names the group on a group page.
  const population = ip.descNoun;
  // h1 "County website accessibility scores"; browser title adds the site count.
  const heading = `${ip.prefix} ${label.toLowerCase()} scores`;
  const seoTitle = `${heading}: how ${summary.scoredCount.toLocaleString('en-US')} sites rank`;
  return { ip, topic, info, summary, label, lower: label.toLowerCase(), population, seoTitle, heading };
}

export default {
  eleventyComputed: {
    // The h1 ("Website accessibility scores", "County website accessibility scores");
    // the <title> adds how many sites it ranks.
    title: (data) => { const f = facts(data); return f ? f.heading : data.title; },
    seoTitle: (data) => { const f = facts(data); return f ? f.seoTitle : data.seoTitle; },
    description: (data) => {
      const f = facts(data);
      if (!f) return data.description;
      // Also the lead under the h1: what the page covers, so it does not repeat the
      // summary note's numbers.
      const lead = `${f.label} scores, grades, and the most common failures for ${f.summary.count.toLocaleString('en-US')} ${f.population} on Project ScanGov.`;
      const about = String(f.info.description || '');
      return lead.length + about.length < 158 ? `${lead} ${about}` : lead;
    },
    breadcrumbCurrent: (data) => { const f = facts(data); return f ? (f.ip.isAll ? f.label : `${f.label}: ${f.ip.label}`) : data.breadcrumbCurrent; },
    // The group pills above the h1 (_includes/filters-bar.html): /{topic}/ and /{topic}/{group}/.
    groupPills: (data) => { const f = facts(data); return f ? { base: `/${f.topic}/`, active: f.ip.key, allSegment: '', suffix: '', available: false } : data.groupPills; },
    // The Download menu in the row above the h1 (_includes/data-download.html).
    dataDownloadKey: (data) => (data.ip ? data.ip.key : data.dataDownloadKey),
    // The "Sites: N" line in the jumbotron shows the group's list size.
    siteCountOverride: (data) => (data.ip && !data.ip.isAll ? data.ip.summary.count : data.siteCountOverride),
    schema: (data) => {
      const f = facts(data);
      if (!f) return data.schema;
      const crumbs = [{ name: data.site.title, path: '/' }, { name: f.label, path: `/${f.topic}/` }];
      if (!f.ip.isAll) crumbs.push({ name: f.ip.label, path: f.ip.permalink });
      return reportSchema({
        site: data.site,
        updated: data.updatedTime && data.updatedTime.iso ? data.updatedTime.iso.slice(0, 10) : undefined,
        name: f.seoTitle,
        description: `Scores for ${f.lower} across ${f.summary.scoredCount.toLocaleString('en-US')} scanned ${f.population}, with the most common failures.`,
        path: f.ip.permalink,
        keywords: [f.lower, `website ${f.lower}`, 'website scores', f.ip.noun],
        scanWindow: f.summary.scanWindow,
        variables: [`${f.label} score`, `${f.label} grade`].map(v => ({ '@type': 'PropertyValue', name: v })),
        measurementTechnique: `https://standards.scangov.org/${f.topic}/`,
        about: { '@type': 'DefinedTerm', name: f.label, description: String(f.info.description || ''), url: `https://standards.scangov.org/${f.topic}/` },
        downloadKey: f.ip.key,
        // Only the groups whose list is U.S. by definition.
        spatialCoverage: f.ip.key === 'states' || f.ip.key === 'counties' ? 'United States' : undefined,
        breadcrumbs: crumbs,
        topRows: f.ip.top,
        listName: `Highest ${f.lower} scores${f.ip.isAll ? '' : ` among ${f.ip.noun}`}`,
      });
    },
  },
};
