import { readFileSync } from 'fs';

// Scores for the compare tool on scangov.com (/tools/compare/): one row per
// site, overall and topic scores only, as columns + rows to keep the file
// small. A site that could not be scanned has nulls for its scores; its
// `status` code (ScanGov/data status.json) says why. Reads the
// scan file directly, not the `domains` data, so the dev server's 50-domain
// cut does not shrink it.
const TOPICS = ['accessibility', 'botability', 'security', 'usability', 'readability'];

export default class {
  data() {
    return {
      permalink: '/data/compare.json',
      layout: false,
      eleventyExcludeFromCollections: true,
      sitemap: false,
    };
  }

  render() {
    const audits = JSON.parse(readFileSync('./public/data/myscangov_homepage_audits.json', 'utf8'));
    const score = (value) => (typeof value === 'number' ? value : null);
    const rows = audits
      .filter((d) => d.urlkey)
      .map((d) => {
        const scanned = d.status === 200 && typeof d.overallScore === 'number';
        return [
          d.urlkey,
          d.name || '',
          d.time ? new Date(d.time).toISOString().slice(0, 10) : null,
          typeof d.status === 'number' ? d.status : null,
          scanned ? d.overallScore : null,
          ...TOPICS.map((topic) => (scanned ? score(d.scores?.[topic]?.score) : null)),
        ];
      })
      .sort((a, b) => a[0].localeCompare(b[0]));
    return JSON.stringify({ columns: ['domain', 'name', 'scanned', 'status', 'overall', ...TOPICS], rows });
  }
}
