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

// "county sites" -> "county site", "websites" -> "website", "cities" -> "city".
export function singularNoun(noun) {
    const s = String(noun || '');
    if (/ies$/.test(s)) return s.replace(/ies$/, 'y');
    if (/s$/.test(s)) return s.replace(/s$/, '');
    return s;
}

// "1 Alaska county website", "27 Alaska county websites".
export function countNoun(count, noun) {
    const c = Number(count) || 0;
    return `${n(c)} ${c === 1 ? singularNoun(noun) : noun}`;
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
// for the overall score. compare: { average, label } to lead with the gap to a
// wider average instead of the grade: "Alaska county sites score 73 on average,
// 2 points below the U.S. county average of 75." With one scanned site the lead
// names it in the singular ("The Alaska county site scores 73, ..."). noAverage:
// a group too small to average (the education groups below 5 scanned sites):
// "We scanned only 3 Ivy League sites, too few for an average." Returns null
// when no site was scanned.
export function scoreSummary(summary, { topic = 'overall', topicName = '', population = 'Websites', groups = null, audits = null, compare = null, noAverage = false } = {}) {
    const total = summary.scoredCount;
    const avg = summary.averages && summary.averages[topic];
    if (!total || !Number.isFinite(avg)) return null;
    const score = Math.round(avg);
    const grade = letter(score);
    const what = topicName ? ` for ${topicName}` : '';
    const one = total === 1;
    const subject = one ? `The ${singularNoun(population).replace(/^The /i, '')}` : capFirst(population);
    let lead;
    if (noAverage) {
        lead = `We scanned only ${countNoun(total, population)}, too few for an average.`;
    } else if (compare && Number.isFinite(compare.average)) {
        const other = Math.round(compare.average);
        const gap = Math.abs(score - other);
        const points = `${gap} ${gap === 1 ? 'point' : 'points'}`;
        const relation = score === other ? 'the same as' : `${points} ${score > other ? 'above' : 'below'}`;
        lead = `${subject} ${one ? 'scores' : 'score'} ${score}${one ? '' : ' on average'}${what}, ${relation} the ${compare.label} of ${other}.`;
    } else {
        lead = one
            ? `${subject} on Project ScanGov gets ${article(grade)} ${grade}${what}, with a score of ${score} out of 100.`
            : `${subject} on Project ScanGov get ${article(grade)} ${grade} on average${what}, with a score of ${score} out of 100.`;
    }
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
    const shareA = one ? (a ? 'It earns an A.' : 'It does not earn an A.') : (a ? `${pct(a, total)}% earn an A.` : 'None earn an A.');
    return { lead, checkedIntro, topicLinks, shareA, failures: topFailures(summary, topic === 'overall' ? null : topic) };
}

// The one sentence above a rankings table: "County sites score 76 on average, a C."
// With a topic: "County sites score 72 on average for accessibility, a C." With one
// scanned site: "The state site scores 80, a B." population is the plural noun
// ("county sites", "sites"). Returns '' when no site was scanned.
export function rankingSentence(summary, { topic = 'overall', topicName = '', population = 'sites' } = {}) {
    const total = summary && summary.scoredCount;
    const avg = summary && summary.averages && summary.averages[topic];
    if (!total || !Number.isFinite(avg)) return '';
    const score = Math.round(avg);
    const grade = letter(score);
    const what = topicName ? ` for ${topicName}` : '';
    if (total === 1) return `The ${singularNoun(population)} scores ${score}${what}, ${article(grade)} ${grade}.`;
    return `${capFirst(population)} score ${score} on average${what}, ${article(grade)} ${grade}.`;
}

// The intro of a quarterly edition (content/reports/edition.html), in the past
// tense since an edition is frozen. ed and previous are snapshot files
// (scripts/report-snapshot.js); previous is the edition before, or null for the
// first one. Returns sentences:
//   "Websites on Project ScanGov scored 80 on average in Q4 2026, a B."
//   "15% earned an A."
//   "Education sites scored highest (85) and county sites lowest (76)."
//   "The most common failure was Open Graph image alt, on 93% of scanned sites."
// and, from the second edition on, what changed since the last one: the average,
// the number of sites earning an A, the biggest gain and drop among the groups,
// and the failures that grew and shrank the most.
const quarterName = ed => `Q${ed.quarter} ${ed.year}`;
const signed = d => (d > 0 ? `${d} ${d === 1 ? 'point' : 'points'}` : `${-d} ${d === -1 ? 'point' : 'points'}`);
const groupNoun = g => g.noun || 'sites';

export function editionIntro(ed, previous = null) {
    const all = ed.groups.find(g => g.key === 'all');
    if (!all || !all.scoredCount) return [];
    const o = all.topics.overall;
    const avg = Math.round(o.average);
    const grade = letter(avg);
    const out = [`Websites on Project ScanGov scored ${avg} on average in ${quarterName(ed)}, ${article(grade)} ${grade}.`];
    const aShare = Math.round(o.grades.A.share * 100);
    out.push(aShare ? `${aShare}% earned an A.` : 'None earned an A.');
    const ranked = ed.groups.filter(g => g.key !== 'all' && g.scoredCount > 0 && Number.isFinite(g.topics.overall.average))
        .map(g => ({ g, avg: Math.round(g.topics.overall.average) })).sort((a, b) => b.avg - a.avg);
    if (ranked.length > 1) {
        const top = ranked[0], bottom = ranked[ranked.length - 1];
        out.push(`${capFirst(groupNoun(top.g))} scored highest (${top.avg}) and ${groupNoun(bottom.g)} lowest (${bottom.avg}).`);
    }
    const f = o.failures[0];
    if (f) out.push(`The most common failure was ${humanizeLabel(f.label)}, on ${Math.round(f.share * 100)}% of scanned sites.`);
    if (previous) out.push(...editionChanges(ed, previous));
    return out;
}

export function editionChanges(ed, previous) {
    const now = ed.groups.find(g => g.key === 'all');
    const then = previous.groups.find(g => g.key === 'all');
    if (!now || !then || !then.scoredCount) return [];
    const out = [];
    const since = quarterName(previous);
    const a = Math.round(now.topics.overall.average), b = Math.round(then.topics.overall.average);
    out.push(a === b ? `The average held at ${a}, the same as in ${since}.` : `The average ${a > b ? 'rose' : 'fell'} ${signed(a - b)} from ${b} in ${since}.`);
    const aNow = now.topics.overall.grades.A.count, aThen = then.topics.overall.grades.A.count;
    if (aNow !== aThen) out.push(`${n(Math.abs(aNow - aThen))} ${aNow > aThen ? 'more' : 'fewer'} ${Math.abs(aNow - aThen) === 1 ? 'site' : 'sites'} earned an A than in ${since}.`);
    const moves = ed.groups.filter(g => g.key !== 'all').map(g => {
        const p = previous.groups.find(x => x.key === g.key);
        if (!p || !g.scoredCount || !p.scoredCount) return null;
        return { g, d: Math.round(g.topics.overall.average) - Math.round(p.topics.overall.average) };
    }).filter(Boolean).sort((x, y) => y.d - x.d);
    if (moves.length && moves[0].d > 0) out.push(`${capFirst(groupNoun(moves[0].g))} gained the most, up ${signed(moves[0].d)}.`);
    const last = moves[moves.length - 1];
    if (moves.length && last.d < 0 && last !== moves[0]) out.push(`${capFirst(groupNoun(last.g))} dropped the most, down ${signed(last.d)}.`);
    // Failures in both editions' top lists, by change in share.
    const before = new Map(then.topics.overall.failures.map(x => [`${x.topic}:${x.key}`, x]));
    const shifts = now.topics.overall.failures.filter(x => before.has(`${x.topic}:${x.key}`)).map(x => {
        const p = before.get(`${x.topic}:${x.key}`);
        return { x, from: Math.round(p.share * 100), to: Math.round(x.share * 100) };
    }).filter(s => s.from !== s.to).sort((s, t) => (t.to - t.from) - (s.to - s.from));
    const grew = shifts.find(s => s.to > s.from);
    const shrank = [...shifts].reverse().find(s => s.to < s.from);
    if (grew) out.push(`${humanizeLabel(grew.x.label)} failures grew from ${grew.from}% to ${grew.to}%.`);
    if (shrank) out.push(`${humanizeLabel(shrank.x.label)} failures shrank from ${shrank.from}% to ${shrank.to}%.`);
    return out;
}
