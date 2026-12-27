// The quarterly "State of government websites" editions, newest first: one entry
// per snapshot file in data/reports/ (scripts/report-snapshot.js, run by hand once
// a quarter). _data/reportEditions.js returns loadEditions(), and
// content/reports/edition.html paginates it. Everything here
// comes from the snapshot alone, never from the live scan data, so an edition
// reads the same on every build after it is published.
//
// Each edition carries a summary in the shape of scripts/group-summary.js (counts,
// averages, grade counts, failures and chart specs), so the page can use the shared
// report body (_includes/report-body.html), plus the intro sentences
// (scripts/narrative.js editionIntro), the groups compared, and the CSV rows.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { editionIntro } from './narrative.js';
import { areaSpec, gradeDistributionSpec, topFailuresSpec, rankedGroupsSpec } from './charts/specs.js';
import { failuresSubtitle, failuresCaveat, emptyBins, binIndex } from './group-summary.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'reports');
const GRADES = ['A', 'B', 'C', 'D', 'F'];
const numberFormat = new Intl.NumberFormat('en-US');
const letter = score => (score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F');

export function readEditions(dir = DIR) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
        .filter(f => /^\d{4}-q[1-4]\.json$/.test(f))
        .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
        .sort((a, b) => b.year - a.year || b.quarter - a.quarter);
}

// Each score from 0 to 100 as many times as sites earned it: the curve's points.
function pointsFrom(scoreCounts) {
    const points = [];
    scoreCounts.forEach((n, score) => { for (let i = 0; i < n; i++) points.push({ value: score }); });
    return points;
}

function binsFrom(scoreCounts) {
    const bins = emptyBins();
    scoreCounts.forEach((n, score) => { bins[binIndex(score)].count += n; });
    return bins;
}

// A snapshot group as a group summary: what report-body.html and the narrative
// filters read.
export function summaryFrom(ed, group) {
    const idBase = `edition-${ed.edition}-${group.key}`;
    const topics = ['overall', ...ed.indicators.map(i => i.key)];
    const labelOf = t => (t === 'overall' ? 'overall' : ed.indicators.find(i => i.key === t).name.toLowerCase());
    const respondingText = `${numberFormat.format(group.scoredCount)} scanned ${group.noun}`;
    const s = {
        count: group.count,
        scoredCount: group.scoredCount,
        respondingCount: group.respondingCount,
        partialCount: group.partialCount,
        scanWindow: group.scanWindow ? { from: group.scanWindow.fromMs, to: group.scanWindow.toMs } : null,
        averages: {},
        gradeDistribution: {},
        topFailures: {},
        charts: { area: {}, grades: {}, failures: {} },
    };
    for (const t of topics) {
        const f = group.topics[t];
        s.averages[t] = f.average;
        s.gradeDistribution[t] = Object.fromEntries(GRADES.map(g => [g, f.grades[g].count]));
        s.charts.area[t] = areaSpec({
            id: `${idBase}-area-${t}`,
            title: `How ${labelOf(t)} scores were distributed`,
            subtitle: `How the ${respondingText} scored, from 0 to 100.`,
            points: pointsFrom(f.scoreCounts),
            bins: binsFrom(f.scoreCounts),
            markers: [{ label: 'Average', value: f.average }],
        });
        s.charts.grades[t] = gradeDistributionSpec({
            id: `${idBase}-grades-${t}`,
            title: `All sites by ${labelOf(t)} grade`,
            subtitle: `Share of the ${respondingText} in each grade.`,
            groups: [{ key: idBase, label: `All ${group.noun}`, distribution: s.gradeDistribution[t], total: group.scoredCount }],
        });
        if (t === 'overall') continue;
        s.topFailures[t] = f.failures.map(x => ({ ...x, issueUrl: null }));
        s.charts.failures[t] = topFailuresSpec({
            id: `${idBase}-fails-${t}`,
            title: `Most common ${labelOf(t)} failures`,
            subtitle: failuresSubtitle(respondingText),
            caveat: failuresCaveat(s.topFailures[t]),
            failures: s.topFailures[t],
            respondingCount: group.scoredCount,
        });
    }
    return s;
}

// A snapshot site row as a rankings table row (_includes/rankingtable.html).
const tableRow = r => ({ rankingPosition: r.rank, urlkey: r.urlkey, name: r.name, status: 200, overallScore: r.score });

// One row per group and topic, for the CSV download.
export const CSV_COLUMNS = ['edition', 'group', 'indicator', 'sites', 'scanned', 'average', 'grade', 'a', 'b', 'c', 'd', 'f'];
export function csvRows(ed) {
    const rows = [];
    for (const g of ed.groups) {
        for (const t of ['overall', ...ed.indicators.map(i => i.key)]) {
            const f = g.topics[t];
            const row = { edition: ed.edition, group: g.key, indicator: t, sites: g.count, scanned: g.scoredCount, average: f.average, grade: Number.isFinite(f.average) ? letter(Math.round(f.average)) : '' };
            for (const grade of GRADES) row[grade.toLowerCase()] = f.grades[grade].count;
            rows.push(row);
        }
    }
    return rows;
}

export function buildEdition(ed, previous = null) {
    const all = ed.groups.find(g => g.key === 'all');
    const groups = ed.groups.filter(g => g.key !== 'all');
    const url = `/reports/${ed.edition}/`;
    const ranked = groups.filter(g => g.scoredCount && Number.isFinite(g.topics.overall.average))
        .sort((a, b) => b.topics.overall.average - a.topics.overall.average);
    return {
        ...ed,
        raw: ed,
        url,
        quarterName: `Q${ed.quarter} ${ed.year}`,
        // Noon Pacific, so the date filters (Pacific time) show the same day.
        publishedMs: Date.parse(`${ed.published}T12:00:00-08:00`),
        intro: editionIntro(ed, previous),
        previous: previous ? { edition: previous.edition, title: previous.title, url: `/reports/${previous.edition}/` } : null,
        summary: summaryFrom(ed, all),
        noun: all.noun,
        scope: all.scope,
        indicatorKeys: ed.indicators.map(i => i.key),
        indicatorSentence: ed.indicators.map(i => i.name.toLowerCase()).join(', ').replace(/, ([^,]+)$/, ', and $1'),
        top: all.topics.overall.top.map(tableRow),
        bottom: all.topics.overall.bottom.map(tableRow),
        groups: ranked.map(g => ({
            key: g.key,
            label: g.label,
            count: g.count,
            scoredCount: g.scoredCount,
            average: Math.round(g.topics.overall.average),
            grade: letter(Math.round(g.topics.overall.average)),
            aShare: Math.round(g.topics.overall.grades.A.share * 100),
        })),
        groupsChart: rankedGroupsSpec({
            id: `edition-${ed.edition}-groups`,
            title: 'Average overall score by group',
            subtitle: 'The average of each group\'s scanned sites, from 0 to 100.',
            headingLevel: 3,
            groups: ranked.map(g => ({ key: g.key, label: g.label, value: g.topics.overall.average })),
        }),
        groupsGrades: gradeDistributionSpec({
            id: `edition-${ed.edition}-groups-grades`,
            title: 'Groups by overall grade',
            subtitle: 'The share of each group\'s scanned sites in each grade.',
            headingLevel: 3,
            groups: ranked.map(g => ({ key: g.key, label: g.label, distribution: Object.fromEntries(GRADES.map(x => [x, g.topics.overall.grades[x].count])), total: g.scoredCount })),
        }),
        csvColumns: CSV_COLUMNS,
        csvRows: csvRows(ed),
    };
}

export function loadEditions(dir = DIR) {
    const editions = readEditions(dir);
    return editions.map((ed, i) => buildEdition(ed, editions[i + 1] || null));
}
