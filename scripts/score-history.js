// A domain's score history, rebuilt from the change log
// (scripts/data/myscangov_changes.json) for the Pulse chart on its dashboard.
// The log keeps, per domain and date, each indicator whose score changed:
// { topic, oldScore, newScore, oldTotal, newTotal } (checks passed, checks run).
// It does not keep the scores themselves, so this starts from the domain's
// current scores and walks back through the changes, newest first.
//
// Points have the same shape as my.scangov.com's scoreHistory entries:
// { d: <ms>, o: <overall%>, a, b, s, u, r }, oldest first. An indicator with
// no score at a date is null.

import { readFileSync } from 'fs';

const KEY = { accessibility: 'a', botability: 'b', security: 's', usability: 'u', readability: 'r' };
const DAY = 24 * 60 * 60 * 1000;

// "20260625" -> ms at midnight UTC.
export function dateKeyToMs(key) {
    const s = String(key);
    return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
}

// Same rounding as the auditor: an indicator rounds down, overall rounds to
// the nearest (checked against every scanned record in the audit file).
const indicatorPercent = c => (c && c.all > 0 ? Math.floor((c.correct * 100) / c.all) : null);
function overallPercent(counts) {
    let correct = 0;
    let all = 0;
    for (const c of Object.values(counts)) {
        if (c && c.all > 0) { correct += c.correct; all += c.all; }
    }
    return all > 0 ? Math.round((correct * 100) / all) : null;
}

function pointFrom(d, counts) {
    const p = { d, o: overallPercent(counts) };
    for (const [topic, k] of Object.entries(KEY)) p[k] = indicatorPercent(counts[topic]);
    return p;
}

// domainChanges: the log's entry for this domain ({ YYYYMMDD: [change] }).
// trackingStart: ms of the earliest date in the whole log, when tracking began.
// Returns null for a domain that was not scanned.
export function scoreHistoryFor(domain, domainChanges, trackingStart) {
    if (!domain || domain.status !== 200 || !domain.scores) return null;
    const counts = {};
    for (const topic of Object.keys(KEY)) {
        const s = domain.scores[topic];
        counts[topic] = s && s.all > 0 ? { correct: s.correct, all: s.all } : null;
    }
    // The last point is the cards' own numbers, so the line ends where the
    // page's grades say it is.
    const now = { d: domain.time, o: domain.overallScore ?? overallPercent(counts) };
    for (const [topic, k] of Object.entries(KEY)) {
        const s = domain.scores[topic];
        now[k] = s && s.all > 0 && Number.isFinite(s.score) ? s.score : indicatorPercent(counts[topic]);
    }

    const dates = Object.keys(domainChanges || {}).sort();
    const points = [];
    // Each change date gets the scores after that day's changes. Walk newest
    // first, undoing each day's changes to get the scores before it.
    for (let i = dates.length - 1; i >= 0; i--) {
        const d = dateKeyToMs(dates[i]);
        points.unshift(pointFrom(d, counts));
        for (const c of domainChanges[dates[i]]) {
            if (!(c.topic in KEY)) continue;
            counts[c.topic] = c.oldTotal > 0 ? { correct: c.oldScore, all: c.oldTotal } : null;
        }
    }
    const firstChange = points.length ? points[0].d : Infinity;
    if (Number.isFinite(trackingStart) && trackingStart < firstChange && trackingStart < domain.time) {
        points.unshift(pointFrom(trackingStart, counts));
    }

    // The scan the cards show replaces a change point on the same day (or a
    // change dated after the scan, which the cards already include).
    while (points.length && points[points.length - 1].d > domain.time - DAY) points.pop();
    points.push(now);
    return points;
}

let cache = null;
function changeLog(path) {
    if (!cache || cache.path !== path) {
        const log = JSON.parse(readFileSync(path, 'utf8'));
        let first = Infinity;
        for (const byDate of Object.values(log)) {
            for (const key of Object.keys(byDate)) first = Math.min(first, dateKeyToMs(key));
        }
        cache = { path, log, trackingStart: first };
    }
    return cache;
}

// For templates: the domain's history from the committed change log.
export function domainScoreHistory(domain, path = './scripts/data/myscangov_changes.json') {
    const { log, trackingStart } = changeLog(path);
    return scoreHistoryFor(domain, domain && log[domain.urlkey], trackingStart);
}

export function trackingStartDate(path = './scripts/data/myscangov_changes.json') {
    return changeLog(path).trackingStart;
}
