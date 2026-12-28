// The plain-language name for a standard in tables, lists, dropdowns and
// summaries: audits.json `shortName`, else `displayName`. Standards pages keep
// the full displayName. See ScanGov/data standards/ARCHITECTURE.md, "Short names".

export function shortName(attr) {
    return (attr && (attr.shortName || attr.displayName)) || '';
}

// A copy of a list of standards, sorted by the name it shows.
export function byShortName(attrs) {
    return [...(attrs || [])].sort((a, b) => shortName(a).localeCompare(shortName(b)));
}
