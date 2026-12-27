// The rankings table pages (/rankings/, /rankings/{group}/, /rankings/{topic}/,
// /rankings/{group}/{topic}/, and their numbered pages): the table stays first, with
// a date line and one sentence above it (_includes/sortcontent.html) and the report
// structured data. Every number comes from the matching report page's summary
// (_data/pulsePages.js, _data/indicatorPages.js), so the two cannot disagree. Not
// for the county state pages or the education group pages, which are reports.

import { where, rankingCrumbs, isRankingList } from './ranking-nav.js';
import { rankingSentence } from './narrative.js';
import { reportSchema } from './report-schema.js';
import { rankingsSchema, toJsonLd } from './profile-summary.js';
import { pageMember, pageTitle, pageDescriptionHtml } from './topic-rankings.js';

const plainText = html => String(html || '').replace(/<[^>]+>/g, '');

export function tablePage(data) {
  if (!isRankingList(data) || data.st || data.item || data.gp) return null;
  const { group, topic } = where(data);
  const key = group || 'all';
  const pp = (data.pulsePages || []).find(p => p.key === key);
  if (!pp || !pp.summary) return null;
  const info = topic && data.audits ? data.audits[topic] : null;
  const lower = info ? info.displayName.toLowerCase() : '';
  const ip = topic ? (data.indicatorPages || []).find(p => p.key === key && p.topic === topic) : null;
  // A topic chunk page counts its own pages; a member page uses Eleventy's pagination.
  const pageNumber = data.chunk ? data.chunk.pageNumber : (data.pagination ? data.pagination.pageNumber : 0);
  return {
    key,
    topic,
    lower,
    noun: pp.noun,
    summary: pp.summary,
    sentence: rankingSentence(pp.summary, { topic: topic || 'overall', topicName: lower, population: pp.noun }),
    // The report with the charts and failures for the same sites and indicator.
    report: { href: ip ? ip.permalink : pp.permalink, title: topic ? `${pp.prefix} ${lower} scores` : pp.title },
    firstPage: !pageNumber,
  };
}

// Structured data for a rankings list page. Table pages get the report schema
// (Dataset with the scan dates, BreadcrumbList, the first ten rows of page 1);
// other list pages keep the rankings Dataset + ItemList.
export function rankingsPageSchema(data) {
  const member = pageMember(data);
  const title = pageTitle(data);
  if (!Array.isArray(member) || !title) return undefined;
  const description = data.description || plainText(pageDescriptionHtml(data));
  const t = tablePage(data);
  if (!t) return toJsonLd(rankingsSchema(member, title, description, data.site.url, data.page.url, data.updatedTime?.iso, data.audits));
  const crumbs = rankingCrumbs(data);
  const label = t.topic ? data.audits[t.topic].displayName : null;
  return reportSchema({
    site: data.site,
    updated: data.updatedTime && data.updatedTime.iso ? data.updatedTime.iso.slice(0, 10) : undefined,
    name: title,
    description,
    path: data.page.url,
    keywords: ['website rankings', t.noun, ...(t.topic ? [t.lower, `website ${t.lower}`] : [])],
    scanWindow: t.summary.scanWindow,
    variables: (t.topic ? ['Rank', `${label} score`, `${label} grade`] : ['Rank', 'Overall score', 'Grade']).map(v => ({ '@type': 'PropertyValue', name: v })),
    measurementTechnique: t.topic ? `https://standards.scangov.org/${t.topic}/` : 'https://standards.scangov.org/',
    downloadKey: t.key,
    // Only the groups whose list is U.S. by definition, as on Pulse.
    spatialCoverage: t.key === 'states' || t.key === 'counties' ? 'United States' : undefined,
    breadcrumbs: [
      { name: data.site.title, path: '/' },
      ...crumbs.parents.map(c => ({ name: c.title, path: c.url })),
      { name: crumbs.current, path: data.page.url },
    ],
    topRows: t.firstPage ? member : [],
    listName: title,
  });
}
