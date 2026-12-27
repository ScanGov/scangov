import { topicPageComputed } from '../../scripts/topic-rankings.js';
import { tablePage, rankingsPageSchema } from '../../scripts/ranking-report.js';
import { rankingCrumbs, rankingFilters } from '../../scripts/ranking-nav.js';

// Computed data for every rankings page that paginates a domain list under the
// `member` alias, or a topicRankings chunk under the `chunk` alias (topic.html in
// this directory and each cohort directory; those pages also take their title,
// description, keywords, member and sitemap flag from the chunk). The table pages get
// the date line, the sentence and the report structured data (scripts/ranking-report.js).
// Redirect stubs in ./redirects have neither and get nothing.

export default {
  // The table pages show the date line above the table (sortcontent.html); the
  // county state and education group pages show it in the report body.
  hideResultsPublished: true,
  eleventyComputed: {
    // Listed one by one (not spread) so scripts/check-sitemap-completeness.js
    // can see that `sitemap` is decided per page here.
    title: topicPageComputed.title,
    descriptionHtml: topicPageComputed.descriptionHtml,
    keywords: topicPageComputed.keywords,
    member: topicPageComputed.member,
    sitemap: topicPageComputed.sitemap,
    // Shown above the h1 (see scripts/ranking-nav.js). The county state pages and the
    // education group pages replace the breadcrumb in their own data files.
    breadcrumbParent: (data) => { const c = rankingCrumbs(data); return c ? c.parents : data.breadcrumbParent; },
    breadcrumbCurrent: (data) => { const c = rankingCrumbs(data); return c ? c.current : data.breadcrumbCurrent; },
    rankingFilters: (data) => rankingFilters(data),
    // The Download menu in the row above the h1 (_includes/data-download.html): the national
    // group pages only; per-state and per-group pages carry their own scope.
    dataDownloadKey: (data) => { const f = rankingFilters(data); return f && !f.stateContext && !f.groupContext ? (f.currentsort || 'all') : undefined; },
    // The date line and the sentence above the table (_includes/sortcontent.html).
    rankingReport: (data) => {
      const t = tablePage(data);
      return t ? { sentence: t.sentence, report: t.report, scanWindow: t.summary.scanWindow } : undefined;
    },
    schema: (data) => rankingsPageSchema(data),
  },
};
