/**
 * @module core
 * Framework-free data library for the Threat Atlas. Runs in Node (build scripts, tests);
 * the browser uses the zod-free `./lite` entry. No DOM, no React.
 */
export * from './types'
export * from './schema'
export { RULES, GREY, type Rule, type RuleSet } from './rules'
export { parseCsv, formatCsv, type ParsedCsv } from './csv'
export { buildDataset, buildIncident, groupRows, campaignsOf, richestRow, matchTexts } from './build'
export { nearest, tagSet } from './similarity'
export { reach } from './reach'
export { computeCategories, COLOR_SLOTS, GREY_SLOT, type Categories } from './categories'
export { matches, hasFilter, searchText, emptyFilter, type FilterState } from './filter'
export { slug, short, firstMatch, allMatch, quarterOf } from './text'
export { validateRows, normUrl, type Issue, type ValidateOptions } from './validate'
export { explainTags, type TagReason } from './explain'
