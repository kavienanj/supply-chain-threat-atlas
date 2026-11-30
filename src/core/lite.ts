/**
 * Browser entry for core: everything except validation (zod) and CSV parsing.
 * The app imports from here so the bundle stays small; the full `@/core` is for
 * Node scripts and tests.
 */
export * from './types'
export * from './meta'
export { RULES, GREY, type Rule, type RuleSet } from './rules'
export { computeCategories, COLOR_SLOTS, GREY_SLOT, type Categories } from './categories'
export { matches, hasFilter, searchText, emptyFilter, type FilterState } from './filter'
export { slug, short, firstMatch, allMatch, quarterOf } from './text'
