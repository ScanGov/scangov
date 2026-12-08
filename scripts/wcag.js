// Which audits.json checks test a Web Content Accessibility Guidelines (WCAG)
// criterion, and how many of a site's checks fail WCAG 2.2 AA. One rule for the
// profile card and the WCAG table columns, so the two cannot disagree.
// Follows wcagInTarget in my.scangov.com's src/shared/wcaglevel.mjs.

const LEVELS = ['A', 'AA', 'AAA'];
const isText = (value) => typeof value === 'string' && value !== '';

// { topic: Map(key or scorekey -> attribute) }. The first attribute with a name wins.
export function indexAttributes(audits) {
    const index = new Map();
    for (const [topic, info] of Object.entries(audits || {})) {
        const attributes = new Map();
        for (const attr of info?.attributes || []) {
            for (const name of [attr.key, attr.scorekey]) {
                if (name !== undefined && !attributes.has(name)) attributes.set(name, attr);
            }
        }
        index.set(topic, attributes);
    }
    return index;
}

// The check's `wcag` field if a failure directly fails a criterion, or null.
// Related (hand-made) and incomplete mappings are not direct.
export function directWcag(wcag) {
    if (!wcag || wcag.related || !LEVELS.includes(wcag.level)) return null;
    if (!Array.isArray(wcag.criteria) || !wcag.criteria.length) return null;
    return wcag.criteria.every((c) => c && isText(c.num) && isText(c.name) && isText(c.id)) ? wcag : null;
}

// Does a failure of the check count as a WCAG 2.2 AA issue?
export function countsToward22AA(wcag) {
    if (!directWcag(wcag) || wcag.level === 'AAA' || !isText(wcag.version)) return false;
    const version = Number(wcag.version);
    return version >= 2 && version <= 2.2;
}

// How many of a site's results are WCAG 2.2 AA checks, and how many of those failed.
// `attributes` is one topic's Map from indexAttributes.
//
// Pass accessibility results only. The one direct mapping elsewhere, usability's
// `title`, is the same check as accessibility's `document-title`, so adding it
// would count one missing title twice.
export function wcagSummary(results, attributes) {
    let tested = 0;
    let failing = 0;
    for (const [key, passed] of Object.entries(results || {})) {
        if (!countsToward22AA(attributes?.get(key)?.wcag)) continue;
        tested++;
        if (!passed) failing++;
    }
    return { tested, failing };
}
