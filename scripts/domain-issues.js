// A domain's failing standards: the Tasklist view, the Issues table on each
// indicator view, the Tasks card and the Tasklist badge. Same rule as the
// #issues-data block in _includes/actions.html (the Download menu), so the
// counts agree: only a scanned site (status 200), only indicators with a score,
// every attribute whose result is false.
import { shortName } from './standard-name.js';

// attributeIndex: Map(topic -> Map(key or scorekey -> attribute)), from
// indexAttributes in scripts/wcag.js. topic: limit to one indicator.
export function domainIssues(domain, topicKeys, attributeIndex, topic) {
    if (!domain || Number(domain.status) !== 200) return [];
    const issues = [];
    for (const key of topicKeys || []) {
        if (topic && key !== topic) continue;
        const score = domain.scores?.[key];
        if (!score || !Object.keys(score).length) continue;
        for (const [attrKey, passed] of Object.entries(domain[key] || {})) {
            if (passed) continue;
            const attr = attributeIndex?.get(key)?.get(attrKey) || null;
            issues.push({
                topic: key,
                attribute: attrKey,
                key: attr?.key || attrKey,
                name: attr ? shortName(attr) : attrKey,
                description: attr?.description || '',
                wcag: attr?.wcag || null,
                sitewide: Boolean(attr?.sitewide),
            });
        }
    }
    return issues;
}
