// Structured data for the report pages (Pulse and the indicator pages): a Dataset
// for the scan results, a BreadcrumbList, and an ItemList of the top sites the page
// shows. One @graph, serialized safe for a <script> tag.

import { slugify } from './charts/format.js';

const LIST_SIZE = 10;
const isoDate = ms => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : undefined);

// A quarterly edition passes fixed dates: datePublished, temporalCoverage
// ("2026-09-30/2026-11-08", the scan window in the site's calendar days) and its
// own distribution (the edition's CSV and JSON URLs) in place of downloadKey.
// listOrder: the ItemList order, highest score first unless the page says otherwise
// (the issue pages list failing sites by state and name: ItemListUnordered).
export function reportSchema({ site, updated, name, description, path, keywords, scanWindow, variables, measurementTechnique, about, downloadKey, spatialCoverage, breadcrumbs, topRows, listName, datePublished, temporalCoverage, distribution, listOrder = 'https://schema.org/ItemListOrderDescending' }) {
    const url = `${site.url}${path}`;
    const from = scanWindow && isoDate(scanWindow.from);
    const to = scanWindow && isoDate(scanWindow.to);
    const dataset = {
        '@type': 'Dataset',
        '@id': `${url}#dataset`,
        name,
        description,
        url,
        creator: { '@type': 'Organization', name: site.org, url: site['org-url'] },
        keywords,
        variableMeasured: variables,
        measurementTechnique,
        temporalCoverage: temporalCoverage || (from && to ? `${from}/${to}` : undefined),
        datePublished,
        dateModified: updated || to,
        isAccessibleForFree: true,
        license: 'https://creativecommons.org/licenses/by/4.0/',
    };
    if (spatialCoverage) dataset.spatialCoverage = spatialCoverage;
    if (about) dataset.about = about;
    if (distribution) {
        dataset.distribution = distribution.map(contentUrl => ({
            '@type': 'DataDownload',
            encodingFormat: contentUrl.endsWith('.csv') ? 'text/csv' : 'application/json',
            contentUrl,
        }));
    } else if (downloadKey) {
        dataset.distribution = ['csv', 'json'].map(ext => ({
            '@type': 'DataDownload',
            encodingFormat: ext === 'csv' ? 'text/csv' : 'application/json',
            contentUrl: `${site.url}/data/rankings/${downloadKey}.${ext}`,
        }));
    }
    const graph = [dataset, {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: `${site.url}${b.path}` })),
    }];
    const rows = (topRows || []).slice(0, LIST_SIZE);
    if (rows.length) {
        graph.push({
            '@type': 'ItemList',
            name: listName,
            itemListOrder: listOrder,
            numberOfItems: rows.length,
            itemListElement: rows.map((r, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: r.name || r.urlkey,
                url: `${site.url}/profile/${slugify(r.urlkey)}/overall/`,
            })),
        });
    }
    return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}
