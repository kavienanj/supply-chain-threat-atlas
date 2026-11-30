/**
 * Validate data/incidents.csv. Exits 1 on any error (used in CI).
 * Usage: npm run data:check [-- --strict]   (--strict also fails on warnings)
 */
import { validateRows } from '../src/core'
import { CSV_PATH, green, printIssues, readCsv, readSources, red, yellow } from './lib/data'

const strict = process.argv.includes('--strict')
const { rows, columns } = readCsv()
const issues = validateRows(rows, columns, { knownSources: readSources().map((s) => s.name) })
printIssues(issues)

const errors = issues.filter((i) => i.level === 'error').length
const warnings = issues.length - errors
const summary = `${rows.length} rows · ${errors} error(s) · ${warnings} warning(s)`
if (errors || (strict && warnings)) {
  console.log(red(`✗ ${CSV_PATH}: ${summary}`))
  process.exit(1)
}
console.log((warnings ? yellow : green)(`✓ ${CSV_PATH}: ${summary}`))
