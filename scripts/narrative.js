// Sentences for Pulse, generated from summaries so the prose stays true after
// every scan. Each function states numbers and the standard behind them and
// nothing more: no intensifiers, no conclusions the data does not carry.
// Registered as Nunjucks filters in eleventy.config.js.

import { humanizeLabel } from './charts/format.js';
import { topicKeysFrom } from './topics.js';

const fmt = new Intl.NumberFormat('en-US');
const n = v => fmt.format(v);
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

function gradeCounts(summary, topic) {
    const d = summary.gradeDistribution[topic];
    return { a: d.A, bc: d.B + d.C, df: d.D + d.F, total: summary.scoredCount };
}

// "Most sites earn a B or C (60%). 31% earn an A and 9% earn a D or F.
// The average score is 79." The largest grade band leads.
export function gradeSentence(summary, topicName = 'overall score', topic = 'overall') {
    const g = gradeCounts(summary, topic);
    const bands = [
        { name: 'an A', share: pct(g.a, g.total) },
        { name: 'a B or C', share: pct(g.bc, g.total) },
        { name: 'a D or F', share: pct(g.df, g.total) },
    ].sort((x, y) => y.share - x.share);
    const [first, second, third] = bands;
    const lead = first.share > 50
        ? `Most sites earn ${first.name} (${first.share}%).`
        : `More sites earn ${first.name} than any other grade (${first.share}%).`;
    const share = b => (b.share ? `${b.share}%` : 'none');
    return `${lead} ${share(second)} earn ${second.name} and ${share(third)} earn ${third.name}. `
        + `The average score is ${Math.round(summary.averages[topic])}.`;
}

// "State sites score highest, at 85. County sites score lowest, at 76.
// That is a gap of 9 points."
export function groupsSentence(groups, topic = 'overall') {
    const noun = g => `${g.singular || g.label.toLowerCase()} sites`;
    const ranked = groups.filter(g => g.scoredCount > 0).map(g => ({ noun: noun(g), avg: Math.round(g.averages[topic]) })).sort((a, b) => b.avg - a.avg);
    if (ranked.length < 2) return '';
    const top = ranked[0], bottom = ranked[ranked.length - 1];
    const cap = s => s[0].toUpperCase() + s.slice(1);
    return `${cap(top.noun)} score highest, at ${top.avg}. ${cap(bottom.noun)} score lowest, at ${bottom.avg}. `
        + `That is a gap of ${top.avg - bottom.avg} points.`;
}

// "Every group scores lowest on usability. Every group scores highest on security."
export function indicatorPatternSentence(groups, audits) {
    const label = t => ((audits[t] && audits[t].displayName) || t).toLowerCase();
    const scored = groups.filter(g => g.scoredCount > 0);
    if (!scored.length) return '';
    // Only indicators every group has an average for: a topic the auditor
    // has not emitted yet (no sites carry it) has no average to compare.
    const topics = topicKeysFrom(audits).filter(t => scored.every(g => Number.isFinite(g.averages[t])));
    if (topics.length < 2) return '';
    const lows = new Map(), highs = new Map();
    for (const g of scored) {
        const sorted = [...topics].sort((a, b) => g.averages[a] - g.averages[b]);
        lows.set(sorted[0], (lows.get(sorted[0]) || 0) + 1);
        const highest = sorted[sorted.length - 1];
        highs.set(highest, (highs.get(highest) || 0) + 1);
    }
    const [lowTopic, lowCount] = [...lows.entries()].sort((a, b) => b[1] - a[1])[0];
    const [highTopic, highCount] = [...highs.entries()].sort((a, b) => b[1] - a[1])[0];
    // "every group scores" but "3 of 5 groups score"
    const clause = (c, what) => (c === scored.length ? `every group scores ${what}` : `${c} of ${scored.length} groups score ${what}`);
    const cap = c => `${c[0].toUpperCase()}${c.slice(1)}`;
    return `${cap(clause(lowCount, `lowest on ${label(lowTopic)}`))}. ${cap(clause(highCount, `highest on ${label(highTopic)}`))}.`;
}

// "Sites most often fail Links have a discernible name. 48% of scanned sites
// fail it." topicName is kept for callers; the heading above names the topic.
export function topFailureSentence(summary, topic, topicName) {
    const f = summary.topFailures[topic] && summary.topFailures[topic][0];
    if (!f) return '';
    return `Sites most often fail ${humanizeLabel(f.label)}. ${pct(f.failCount, summary.scoredCount)}% of scanned sites fail it.`;
}

const letter = score => (score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F');
const article = g => (g === 'A' || g === 'F' ? 'an' : 'a');
const capFirst = s => s[0].toUpperCase() + s.slice(1);

// The failure the most scanned sites share. With a topic, that topic's top
// failure; without one, the top failure across every topic (Pulse).
export function topFailure(summary, topic) {
    const topics = topic ? [topic] : Object.keys(summary.topFailures || {});
    let best = null;
    for (const t of topics) {
        const f = summary.topFailures[t] && summary.topFailures[t][0];
        if (f && (!best || f.failCount > best.failCount)) best = { ...f, topic: t };
    }
    if (!best) return null;
    return {
        topic: best.topic,
        label: humanizeLabel(best.label),
        url: best.issueUrl || best.standardsUrl,
        failCount: best.failCount,
        percent: pct(best.failCount, summary.scoredCount),
    };
}

// The failures the most scanned sites share, most first: one topic's, or every
// topic's merged (Pulse). Each with the plain description from audits.json.
export function topFailures(summary, topic, limit = 3) {
    const topics = topic ? [topic] : Object.keys(summary.topFailures || {});
    const all = [];
    for (const t of topics) for (const f of (summary.topFailures[t] || [])) all.push({ ...f, topic: t });
    all.sort((x, y) => y.failCount - x.failCount);
    return all.slice(0, limit).map(f => ({
        topic: f.topic,
        label: humanizeLabel(f.label),
        url: f.issueUrl || f.standardsUrl,
        description: f.description || '',
        percent: pct(f.failCount, summary.scoredCount),
    }));
}

// The summary note at the top of Pulse and the indicator pages, built like the
// profile summary (_includes/profile-summary.html): a grade sentence, what we
// checked, the failures to fix first, and a rankings link.
//   lead          "Websites on Project ScanGov get a C on average for accessibility,
//                  with a score of 72 out of 100. State sites score highest (94) and
//                  county sites lowest (87)."
//   checkedIntro  "We checked 29,000 homepages for" + topicLinks (the scan dates
//                  are in the dateline above, _includes/report-dateline.html)
//   shareA        "18% earn an A."
//   failures      top three, for "Most common failures:"
// population: "Websites" or "County sites"; topicName: "accessibility", or omit
// for the overall score. Returns null when no site was scanned.
export function scoreSummary(summary, { topic = 'overall', topicName = '', population = 'Websites', groups = null, audits = null } = {}) {
    const total = summary.scoredCount;
    const avg = summary.averages && summary.averages[topic];
    if (!total || !Number.isFinite(avg)) return null;
    const score = Math.round(avg);
    const grade = letter(score);
    const what = topicName ? ` for ${topicName}` : '';
    let lead = `${capFirst(population)} on Project ScanGov get ${article(grade)} ${grade} on average${what}, with a score of ${score} out of 100.`;
    if (groups) {
        const ranked = groups.filter(g => g.scoredCount > 0 && Number.isFinite(g.averages[topic]))
            .map(g => ({ noun: `${g.singular || g.label.toLowerCase()} sites`, avg: Math.round(g.averages[topic]) }))
            .sort((x, y) => y.avg - x.avg);
        if (ranked.length > 1) {
            const top = ranked[0], bottom = ranked[ranked.length - 1];
            lead += ` ${capFirst(top.noun)} score highest (${top.avg}) and ${bottom.noun} lowest (${bottom.avg}).`;
        }
    }
    const keys = topic === 'overall' ? (audits ? topicKeysFrom(audits) : []) : [topic];
    const homepages = total === 1 ? 'homepage' : 'homepages';
    const checkedIntro = `We checked ${n(total)} ${homepages} for`;
    const topicLinks = keys.map(t => ({ name: audits && audits[t] ? audits[t].displayName.toLowerCase() : t, url: `https://standards.scangov.org/${t}/` }));
    const dist = summary.gradeDistribution && summary.gradeDistribution[topic];
    const a = dist ? dist.A : 0;
    const shareA = a ? `${pct(a, total)}% earn an A.` : 'None earn an A.';
    return { lead, checkedIntro, topicLinks, shareA, failures: topFailures(summary, topic === 'overall' ? null : topic) };
}
