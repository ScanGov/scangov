// Aggregates and chart specs for a group of sites (all counties, all state
// sites, ...). Shared by scripts/county-states.js (national county figures)
// and the group hub data files such as _data/stateSummary.js.
//
// Populations: `records` is every site in the group; a site is scanned
// (scored) when it responded and returned page content (see isScored). Every
// average, distribution, share and rank uses scanned sites only.

import { isResponding, isPartial, scoreOf, gradeOf, mean } from './counties.js';
import { topicKeysFrom, allTopicKeysFrom } from './topics.js';
import { gradeDistributionSpec, topFailuresSpec, areaSpec } from './charts/specs.js';
import { shortName } from './standard-name.js';

// Topics come from audits.json (scripts/topics.js); "overall" leads the
// all-topics list. Every function here takes the audits object or an
// attribute index built from it, so no topic list is hardcoded.
export const TOP_FAILURES = 5;

export const isScored = d => isResponding(d) && !isPartial(d);

export function emptyDistribution() {
    return { A: 0, B: 0, C: 0, D: 0, F: 0 };
}

export function emptyBins() {
    const bins = [];
    for (let i = 0; i < 10; i++) bins.push({ from: i * 10, to: i === 9 ? 100 : i * 10 + 9, count: 0 });
    return bins;
}

export function binIndex(score) {
    return Math.min(9, Math.max(0, Math.floor(score / 10)));
}

// Lookup from an attribute key or scorekey to its audits.json entry.
export function attributeIndex(audits) {
    const index = {};
    for (const topic of topicKeysFrom(audits)) {
        index[topic] = new Map();
        for (const attr of (audits[topic] && audits[topic].attributes) || []) {
            if (attr.key) index[topic].set(attr.key, attr);
            if (attr.scorekey) index[topic].set(attr.scorekey, attr);
        }
    }
    return index;
}

export function topicLabel(audits, topic) {
    return (audits[topic] && audits[topic].displayName) || topic[0].toUpperCase() + topic.slice(1);
}

// Earliest and latest scan time among a set of records.
export function scanWindow(records) {
    const times = records.map(d => d.time).filter(Number.isFinite);
    if (!times.length) return null;
    return { from: Math.min(...times), to: Math.max(...times) };
}

// Averages, grade distribution, histogram and most-failed checks over one
// list of scanned records.
export function summarize(scored, attrIndex) {
    const topics = Object.keys(attrIndex);
    const averages = {};
    const gradeDistribution = {};
    const histogram = {};
    for (const topic of ['overall', ...topics]) {
        const scores = scored.map(d => scoreOf(d, topic)).filter(Number.isFinite);
        averages[topic] = mean(scores);
        const dist = emptyDistribution();
        const bins = emptyBins();
        for (const s of scores) {
            dist[gradeOf(s)]++;
            bins[binIndex(s)].count++;
        }
        gradeDistribution[topic] = dist;
        histogram[topic] = bins;
    }

    const topFailures = {};
    for (const topic of topics) {
        const counts = new Map();
        for (const d of scored) {
            const results = d[topic];
            if (!results) continue;
            for (const [key, passed] of Object.entries(results)) {
                if (passed === false) counts.set(key, (counts.get(key) || 0) + 1);
            }
        }
        const list = [];
        for (const [key, failCount] of counts) {
            const attr = attrIndex[topic].get(key) || {};
            list.push({
                key,
                label: shortName(attr) || key.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' '),
                standardsUrl: `https://standards.scangov.org/${attr.key || key}`,
                description: attr.description || '',
                why: attr.why || '',
                risk: attr.risk || '',
                impact: attr.impact || 0,
                failCount,
                share: scored.length ? failCount / scored.length : 0,
            });
        }
        list.sort((a, b) => b.failCount - a.failCount || b.impact - a.impact || a.label.localeCompare(b.label));
        topFailures[topic] = list.slice(0, TOP_FAILURES);
    }

    return { averages, gradeDistribution, histogram, topFailures };
}

// Chart specs for a group hub: distribution curve, grade split, and the
// most-failed checks per indicator. `groupText` names the population in
// subtitles, e.g. "scanned county sites"; `groupTitle` names it
// in titles, e.g. "county". An empty `groupTitle` (the whole list, which
// is not a group) drops that slot: "How overall scores are distributed",
// "All sites by overall grade", "Most common usability failures".
const numberFormat = new Intl.NumberFormat('en-US');
const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);

// Subtitle and caveat for a failures chart. The subtitle says what the bars
// show; the caveat, under the bars, says how to read them. Bars link the issue
// page listing the sites failing that check (scripts/issues.js issueHrefFor)
// when one exists, else the standard, and the caveat says which.
export function failuresSubtitle(respondingText) {
    return `Share of the ${respondingText} that fail each check.`;
}

export function failuresCaveat(failures) {
    const anyIssue = (failures || []).some(f => f.issueUrl);
    const links = anyIssue
        ? 'Each check links to the sites that fail it, or to its standard.'
        : 'Each check links to its standard and how to fix it.';
    return `A site can fail more than one check. ${links}`;
}

// Adds `issueUrl` (or null) to every entry in summary.topFailures, from an
// issueHrefFor() function for the group the summary describes.
export function linkFailuresToIssues(topFailures, issueHref) {
    for (const [topic, list] of Object.entries(topFailures || {})) {
        for (const f of list) f.issueUrl = issueHref ? issueHref(topic, f.key) : null;
    }
    return topFailures;
}

export function buildGroupCharts(summary, scored, audits, { idBase, groupTitle, groupText, failuresHeadingLevel = 2, issueHref = null }) {
    linkFailuresToIssues(summary.topFailures, issueHref);
    const respondingText = `${numberFormat.format(summary.scoredCount)} ${groupText}`;
    const charts = { failures: {}, area: {}, grades: {} };
    for (const topic of allTopicKeysFrom(audits)) {
        const label = topic === 'overall' ? 'overall' : topicLabel(audits, topic).toLowerCase();
        const points = scored.map(d => ({ label: d.name, value: scoreOf(d, topic) })).filter(p => Number.isFinite(p.value));
        charts.area[topic] = areaSpec({
            id: `${idBase}-area-${topic}`,
            title: groupTitle ? `How ${groupTitle} ${label} scores are distributed` : `How ${label} scores are distributed`,
            subtitle: `How the ${respondingText} score, from 0 to 100.`,
            points, bins: summary.histogram[topic],
            markers: [{ label: 'Average', value: summary.averages[topic] }],
        });
        charts.grades[topic] = gradeDistributionSpec({
            id: `${idBase}-grades-${topic}`,
            title: groupTitle ? capitalize(`${groupTitle} sites by ${label} grade`) : `All sites by ${label} grade`,
            subtitle: `Share of the ${respondingText} in each grade.`,
            groups: [{ key: idBase, label: `All ${groupText.replace(/^scanned /, '')}`, distribution: summary.gradeDistribution[topic], total: summary.scoredCount }],
        });
    }
    for (const topic of topicKeysFrom(audits)) {
        const label = topicLabel(audits, topic).toLowerCase();
        charts.failures[topic] = topFailuresSpec({
            id: `${idBase}-fails-${topic}`,
            title: groupTitle ? `Most common ${label} failures among ${groupTitle} sites` : `Most common ${label} failures`,
            subtitle: failuresSubtitle(respondingText),
            caveat: failuresCaveat(summary.topFailures[topic]),
            headingLevel: failuresHeadingLevel,
            failures: summary.topFailures[topic],
            respondingCount: summary.scoredCount,
        });
    }
    return charts;
}

// Everything a group hub page needs, from the group's records.
export function buildGroupSummary(records, audits, { idBase, groupTitle, groupText, failuresHeadingLevel, issueHref }) {
    const attrIndex = attributeIndex(audits);
    const responding = records.filter(isResponding);
    const scored = records.filter(isScored);
    const summary = {
        count: records.length,
        respondingCount: responding.length,
        partialCount: responding.length - scored.length,
        scoredCount: scored.length,
        scanWindow: scanWindow(records),
        ...summarize(scored, attrIndex),
    };
    summary.charts = buildGroupCharts(summary, scored, audits, { idBase, groupTitle, groupText, failuresHeadingLevel, issueHref });
    return summary;
}
