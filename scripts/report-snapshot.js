// Saves one quarterly edition of "State of government websites" as a frozen file,
// data/reports/{year}-q{n}.json, from the scan results in this checkout
// (public/data/myscangov_homepage_audits.json). The edition pages are built from
// that file only, never from live data, so an edition never changes once saved.
//
// Run it by hand once a quarter, after the quarter's results are in. Never from a
// build: nothing imports this file.
//
//   node scripts/report-snapshot.js                 the quarter of the results date
//   node scripts/report-snapshot.js 2026-q4         a named quarter
//   node scripts/report-snapshot.js --published 2027-01-05
//                                                   the edition's publish date
//                                                   (default: today)
//   node scripts/report-snapshot.js --exclude example.com
//                                                   leave a site out (repeatable),
//                                                   such as a test site in the scan
//                                                   data; the file lists what was left out
//
// It refuses to replace a saved edition. To redo one that has not been published
// yet, delete its file first.
//
// What it saves, for every site and for each rankings group, for the overall score
// and each indicator: the site count, the scanned count, the average, the grade
// counts and shares, the 5 most common failures, the 10 highest and 10 lowest
// scoring sites, and how many sites have each score from 0 to 100 (scoreCounts, so
// the edition can draw its score curve without the live data). The numbers come from the same summaries the Scores pages use
// (scripts/group-summary.js), so an edition matches the Scores page of its day.

import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'node:url';

const OUT_DIR = 'data/reports';
const DATA_FILE = 'public/data/myscangov_homepage_audits.json';
const LIST_SIZE = 10;

// Days on the site's calendar (Pacific time, as the date filters in eleventy.config.js).
const isoDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
const round1 = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
const share = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 1000 : 0);

export function quarterOf(ms) {
    const d = new Date(ms);
    return { year: d.getUTCFullYear(), quarter: Math.floor(d.getUTCMonth() / 3) + 1 };
}

export function editionTitle(year, quarter) {
    return `State of government websites: Q${quarter} ${year}`;
}

function parseArgs(argv) {
    const args = { edition: null, published: null, exclude: [] };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--published') args.published = argv[++i];
        else if (argv[i] === '--exclude') args.exclude.push(String(argv[++i] || '').toLowerCase());
        else if (/^\d{4}-q[1-4]$/i.test(argv[i])) args.edition = argv[i].toLowerCase();
        else throw new Error(`report-snapshot: unknown argument "${argv[i]}"`);
    }
    if (args.published && !/^\d{4}-\d{2}-\d{2}$/.test(args.published)) {
        throw new Error('report-snapshot: --published takes a date like 2027-01-05');
    }
    return args;
}

// One site row: enough to list and link it without the live data.
// rank: the site's place among the group's scanned sites, tied scores sharing a
// place, the way the rankings pages count (addRankingPosition in _data/variables.js).
function siteRow(d, topic, helpers, rankOf) {
    const { scoreOf, gradeOf, domainKey } = helpers;
    const score = scoreOf(d, topic);
    return { rank: rankOf.get(score), urlkey: domainKey(d), name: d.name || '', score, grade: gradeOf(score) };
}

// The figures for one population and one topic ("overall" or an indicator).
export function topicFigures(summary, records, topic, helpers) {
    const { isScored, scoreOf, gradeOf, domainKey } = helpers;
    const dist = summary.gradeDistribution[topic] || {};
    const grades = {};
    for (const g of ['A', 'B', 'C', 'D', 'F']) grades[g] = { count: dist[g] || 0, share: share(dist[g] || 0, summary.scoredCount) };
    // Overall: the most common failures across every indicator, as on the Scores pages.
    const pool = topic === 'overall'
        ? Object.entries(summary.topFailures).flatMap(([t, list]) => list.map(f => ({ ...f, topic: t })))
        : (summary.topFailures[topic] || []).map(f => ({ ...f, topic }));
    pool.sort((a, b) => b.failCount - a.failCount);
    const failures = pool.slice(0, 5).map(f => ({
        topic: f.topic,
        key: f.key,
        label: f.label,
        description: f.description || '',
        standardsUrl: f.standardsUrl,
        failCount: f.failCount,
        share: share(f.failCount, summary.scoredCount),
    }));
    const scored = records.filter(isScored).filter(d => Number.isFinite(scoreOf(d, topic)));
    const byScore = [...scored].sort((a, b) => scoreOf(b, topic) - scoreOf(a, topic) || domainKey(a).localeCompare(domainKey(b)));
    const rankOf = new Map([...new Set(byScore.map(d => scoreOf(d, topic)))].map((v, i) => [v, i + 1]));
    const scoreCounts = new Array(101).fill(0);
    for (const d of scored) scoreCounts[Math.max(0, Math.min(100, Math.round(scoreOf(d, topic))))]++;
    return {
        average: round1(summary.averages[topic]),
        scoreCounts,
        grades,
        failures,
        top: byScore.slice(0, LIST_SIZE).map(d => siteRow(d, topic, helpers, rankOf)),
        bottom: byScore.slice(-LIST_SIZE).reverse().map(d => siteRow(d, topic, helpers, rankOf)),
    };
}

async function main() {
    // Read the saved copy of audits.json when there is one (scripts/getdata.js), so a
    // snapshot does not depend on the network.
    process.env.SKIP_DATA_PREP = process.env.SKIP_DATA_PREP || '1';
    const args = parseArgs(process.argv.slice(2));

    const [{ loadAudits }, { buildGroupSummary, isScored }, { scoreOf, gradeOf, domainKey }, { allTopicKeysFrom, topicKeysFrom }, { issueHrefFor }] = await Promise.all([
        import('./load-audits.js'),
        import('./group-summary.js'),
        import('./counties.js'),
        import('./topics.js'),
        import('./issues.js'),
    ]);
    const { default: domainData } = await import('../_data/domains.js');
    const groupModules = {
        states: (await import('../_data/states.js')).default,
        counties: (await import('../_data/counties.js')).default,
        cities: (await import('../_data/cities.js')).default,
        federal: (await import('../_data/federal.js')).default,
        edu: (await import('../_data/edu.js')).default,
    };
    const { default: pulsePages } = await import('../_data/pulsePages.js');

    const resultsMs = parseInt(fs.readFileSync('public/data/updated_time', 'utf8'), 10);
    if (!Number.isFinite(resultsMs)) throw new Error('report-snapshot: public/data/updated_time has no results date');
    const { year, quarter } = args.edition
        ? { year: parseInt(args.edition.slice(0, 4), 10), quarter: parseInt(args.edition.slice(-1), 10) }
        : quarterOf(resultsMs);
    const edition = `${year}-q${quarter}`;
    const outFile = path.join(OUT_DIR, `${edition}.json`);
    if (fs.existsSync(outFile)) {
        throw new Error(`report-snapshot: ${outFile} already exists. Editions never change once saved; delete it first only if it was never published.`);
    }

    const audits = await loadAudits();
    const topics = allTopicKeysFrom(audits);
    const helpers = { isScored, scoreOf, gradeOf, domainKey };
    const copy = Object.fromEntries((await pulsePages()).map(p => [p.key, p]));

    const keep = d => !args.exclude.includes(domainKey(d).toLowerCase());
    const populations = [
        { key: 'all', records: domainData().filter(keep) },
        ...['states', 'counties', 'cities', 'federal', 'edu'].map(key => ({ key, records: groupModules[key]().filter(keep) })),
    ];
    const groups = populations.map(({ key, records }) => {
        const summary = buildGroupSummary(records, audits, { idBase: `snapshot-${key}`, groupTitle: '', groupText: 'scanned sites', issueHref: issueHrefFor(key) });
        const c = copy[key] || {};
        return {
            key,
            label: c.label || key,
            prefix: c.prefix || '',
            noun: c.noun || 'sites',
            scope: c.scope || '',
            count: summary.count,
            scoredCount: summary.scoredCount,
            respondingCount: summary.respondingCount,
            partialCount: summary.partialCount,
            scanWindow: summary.scanWindow ? { from: isoDay(summary.scanWindow.from), to: isoDay(summary.scanWindow.to), fromMs: summary.scanWindow.from, toMs: summary.scanWindow.to } : null,
            topics: Object.fromEntries(topics.map(t => [t, topicFigures(summary, records, t, helpers)])),
        };
    });

    const all = groups[0];
    const snapshot = {
        edition,
        year,
        quarter,
        title: editionTitle(year, quarter),
        // Today on this computer's calendar, not UTC (an evening run in the U.S. is already tomorrow in UTC).
        published: args.published || new Date().toLocaleDateString('en-CA'),
        resultsPublished: isoDay(resultsMs),
        resultsPublishedMs: resultsMs,
        scanWindow: all.scanWindow,
        source: { file: DATA_FILE, records: all.count, excluded: args.exclude },
        indicators: topicKeysFrom(audits).map(t => ({ key: t, name: (audits[t] && audits[t].displayName) || t })),
        groups,
    };

    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(snapshot, null, 2) + '\n');
    console.log(`report-snapshot: wrote ${outFile} (${snapshot.title}; results ${snapshot.resultsPublished}; ${all.count} sites, ${all.scoredCount} scanned)`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(err => { console.error(err.message); process.exit(1); });
}
