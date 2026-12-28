// Data preparation that must happen exactly once per build, before any Eleventy
// process starts: refresh the audit data file from the auditor, append the
// changelog, write search.csv. The single-process `npm run build` runs this from
// the eleventy.before hook; the sharded deploy workflow runs it as its own job and
// hands the resulting files to every build job, which set SKIP_DATA_PREP=1.
//
// Usage: node scripts/prepare-data.js
import { pathToFileURL } from 'node:url';
import * as fs from 'fs';
import { fetchAuditorData } from './fetch-auditor-data.js';
import { appendChangelog } from './changelog.js';
import { normalizeAuditData } from './normalize-audit-data.js';
import { default as domainData } from '../_data/domains.js';
import { ciAnnotate } from './ci-annotate.js';
import { saveDataFiles, DATA_FILES, SAVED_DIR } from './getdata.js';
import { evaluateDistribution } from './distribution-guard.js';
import { loadAudits } from './load-audits.js';

export const DATA_FILE = './public/data/myscangov_homepage_audits.json';
export const ATTRIBUTE_RATES_FILE = './scripts/data/attribute-rates.json';

// Files a build job needs from this step (paths relative to the repo root).
export const PREPARED_FILES = [
  'public/data/myscangov_homepage_audits.json',
  'public/data/updated_time',
  'public/data/search.csv',
  'scripts/data/lastscan.json',
  'scripts/data/myscangov_changes.json',
  ...DATA_FILES.map((file) => SAVED_DIR + file),
];

// The homepages payload carries no timestamp of its own, so the last-scan
// date shown on every page (via _data/updates.js and _data/updatedTime.js) is
// the newest record time in the full data file. Reads the file directly
// because domains.js truncates the list on the dev server.
export function writeUpdatedTime() {
  const records = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const latest = records.reduce((max, d) => (Number.isFinite(d.time) && d.time > max ? d.time : max), 0);
  if (latest > 0) fs.writeFileSync('./public/data/updated_time', String(latest));
  return latest;
}

export async function prepareData({ serve = false } = {}) {
  // status.json, profilelinks.json and audits.json, downloaded once for every build job.
  if (!serve) await saveDataFiles();

  // In serve mode reuse the cached data file when there is one.
  if (!serve || !fs.existsSync(DATA_FILE)) {
    const auditData = await fetchAuditorData();
    if (auditData === null) {
      if (fs.existsSync(DATA_FILE)) {
        // Visible on the Actions run summary (scripts/ci-annotate.js), not only in this log.
        ciAnnotate('warning', 'New audit data failed validation; building with the previous data file', [
          `${DATA_FILE} is unchanged from the last commit (see the validation errors above)`,
        ]);
      } else {
        throw new Error('Audit data failed validation and no previous data file exists. Cannot build.');
      }
    } else {
      // Sites that returned no page content are not graded (see normalize-audit-data.js).
      const { records, reclassified, deduped } = normalizeAuditData(auditData);
      for (const d of deduped) console.log(`prepare-data: dropped duplicate record for ${d.urlkey} (${d.name}); keeping the newest scan`);
      console.log(`prepare-data: ${reclassified} sites returned no page content and are recorded as status 995`);
      fs.writeFileSync(DATA_FILE, JSON.stringify(records), 'utf8');
    }
  }
  writeUpdatedTime();

  const domainDataFilled = domainData();
  const olddata = JSON.parse(fs.readFileSync('./scripts/data/lastscan.json'));
  await appendChangelog(domainDataFilled, olddata);

  // Attribute distribution & recent-cohort drift guard (Plan 12 Part A + Layer 3).
  // Warns on run summaries rather than failing the deploy.
  if (!serve) {
    try {
      let auditsDefinition = fs.existsSync('../data/standards/audits.json')
        ? JSON.parse(fs.readFileSync('../data/standards/audits.json', 'utf8'))
        : await loadAudits();
      if (auditsDefinition && Object.keys(auditsDefinition).length === 0) auditsDefinition = null;
      let previousSnapshot = null;
      if (fs.existsSync(ATTRIBUTE_RATES_FILE)) {
        try { previousSnapshot = JSON.parse(fs.readFileSync(ATTRIBUTE_RATES_FILE, 'utf8')); } catch { /* ignore */ }
      }
      const distReport = evaluateDistribution(domainDataFilled, { auditsDefinition, previousSnapshot });
      fs.writeFileSync(ATTRIBUTE_RATES_FILE, JSON.stringify(distReport.snapshot, null, 2) + '\n', 'utf8');
      if (distReport.findings.length > 0) {
        ciAnnotate(
          'warning',
          `Attribute distribution guard flagged ${distReport.findings.length} item(s)`,
          distReport.findings.map((f) => `[${f.kind}] ${f.message}`)
        );
      }
    } catch (guardErr) {
      console.warn(`prepare-data: distribution guard skipped (${guardErr.message})`);
    }
  }

  // domain,agency are the original two columns; score,status are appended so the
  // search page can render grades without a second fetch. Agency stays quoted (3k+
  // names contain a comma) and the new columns go last, so anything reading only
  // the first two columns keeps working.
  const csvAgency = (name) => '"' + String(name ?? '').replaceAll('"', '""') + '"';
  fs.writeFileSync(
    './public/data/search.csv',
    'domain,agency,score,status\n' +
      domainDataFilled
        .map((d) => [d.urlkey, csvAgency(d.name), d.overallScore ?? '', d.status ?? ''].join(','))
        .join('\n')
  );
  console.log(`prepare-data: ${domainDataFilled.length} domains ready`);
}

const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  try {
    await prepareData();
  } catch (error) {
    console.error('prepare-data:', error.message);
    process.exit(1);
  }
}
