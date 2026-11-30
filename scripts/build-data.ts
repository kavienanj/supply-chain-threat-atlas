/**
 * data/incidents.csv → public/data/{meta.json, incidents.<hash>.json, incidents.csv}
 *
 * All merging, tagging and similarity work happens here, once, so the browser only
 * fetches and draws. meta.json is small and revalidated on every visit; the data file
 * name carries a content hash so browsers and CDNs can cache it forever.
 * Runs automatically before `npm run dev` and `npm run build`.
 */
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildDataset, SCHEMA_VERSION, validateRows, type DataFile, type DataMeta } from '../src/core'
import { CSV_PATH, green, OUT_DIR, printIssues, readCsv, readSources, red } from './lib/data'

const t0 = performance.now()
const { rows, columns } = readCsv()
const sources = readSources()
const issues = validateRows(rows, columns, { knownSources: sources.map((s) => s.name) })
const errors = issues.filter((i) => i.level === 'error')
if (errors.length) {
  printIssues(errors)
  console.log(red(`✗ data:build aborted: ${errors.length} error(s) in ${CSV_PATH}. Run npm run data:check.`))
  process.exit(1)
}

const ds = buildDataset(rows)
// Round similarity scores: 3 decimals is plenty for display and keeps the file small.
const incidents = ds.incidents.map((d) => ({
  ...d,
  near: d.near.map(([id, s]) => [id, Math.round(s * 1000) / 1000] as [string, number]),
}))
const file: DataFile = { schemaVersion: SCHEMA_VERSION, incidents, nReports: ds.nReports }
const body = JSON.stringify(file)
const hash = createHash('sha256').update(body).digest('hex').slice(0, 10)
const dataName = `incidents.${hash}.json`

mkdirSync(OUT_DIR, { recursive: true })
for (const f of readdirSync(OUT_DIR)) if (/^incidents\.[0-9a-f]+\.json$/.test(f)) rmSync(join(OUT_DIR, f))
writeFileSync(join(OUT_DIR, dataName), body)
copyFileSync(CSV_PATH, join(OUT_DIR, 'incidents.csv'))

const firsts = ds.incidents.map((d) => d.first).sort()
const lasts = ds.incidents.map((d) => d.last).sort()
const usedSources = new Set(rows.map((r) => r.Source))
const meta: DataMeta = {
  schemaVersion: SCHEMA_VERSION,
  generatedAt: new Date().toISOString(),
  counts: { incidents: ds.incidents.length, reports: ds.nReports, sources: usedSources.size },
  dateRange: { first: firsts[0], last: lasts.at(-1)! },
  files: [{ path: dataName, incidents: ds.incidents.length }],
  csv: 'incidents.csv',
  sources: sources.filter((s) => usedSources.has(s.name)),
}
writeFileSync(join(OUT_DIR, 'meta.json'), JSON.stringify(meta, null, 2) + '\n')

const kb = (Buffer.byteLength(body) / 1024).toFixed(0)
console.log(
  green(`✓ data:build`) +
    ` ${ds.incidents.length} incidents from ${ds.nReports} reports → ${OUT_DIR}/${dataName} (${kb} KB) in ${(performance.now() - t0).toFixed(0)} ms`,
)
