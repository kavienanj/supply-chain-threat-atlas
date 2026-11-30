/**
 * Add one or more vendor write-ups to data/incidents.csv safely.
 *
 *   npm run data:add -- new.json            # preview: resolve IDs, show derived tags, change nothing
 *   npm run data:add -- new.json --write    # insert the rows (date-sorted, correctly quoted)
 *   cat new.json | npm run data:add -- - --write
 *
 * new.json is one object or an array, keyed by CSV column names. Incident_ID and Category are
 * optional: Category defaults to "Supply Chain"; a missing Incident_ID is resolved to an existing
 * incident when the Incident_Name matches exactly, otherwise a new INC-YYYY-SLUG is proposed and
 * similar existing incidents are listed so you can re-run with an explicit Incident_ID to merge.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { COLUMNS, explainTags, formatCsv, normUrl, short, validateRows, type ReportRow } from '../src/core'
import { bold, CSV_PATH, dim, green, printIssues, readCsv, readSources, red, yellow } from './lib/data'

const args = process.argv.slice(2)
const write = args.includes('--write')
const input = args.find((a) => !a.startsWith('--'))
if (!input) {
  console.log('Usage: npm run data:add -- <file.json | -> [--write]')
  process.exit(2)
}

const raw = JSON.parse(readFileSync(input === '-' ? 0 : input, 'utf8'))
const incoming: Partial<ReportRow>[] = Array.isArray(raw) ? raw : [raw]
const { rows: existing, columns } = readCsv()

// ---------- similarity helpers ----------
const STOP = new Set(
  'the and for with from into via over new first second third latest wave waves campaign attack attacks compromise compromised malicious package packages supply chain npm pypi github repository repositories version versions release releases used using targets targeting targeted hits hit across more than malware extension extensions'.split(
    ' ',
  ),
)
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/\([^)]*\)/g, ' ')
      .split(/[^a-z0-9@/._-]+/)
      .map((t) => t.replace(/^[._-]+|[._-]+$/g, ''))
      .filter((t) => t.length >= 3 && !STOP.has(t) && !/^\d+$/.test(t)),
  )

interface Known {
  id: string
  names: Set<string>
  tok: Set<string>
}
const known = new Map<string, Known>()
for (const r of existing) {
  const id = r.Incident_ID.trim()
  if (!id) continue
  const k = known.get(id) ?? { id, names: new Set(), tok: new Set() }
  k.names.add(r.Incident_Name.trim().toLowerCase())
  for (const t of tokens(r.Incident_Name + ' ' + r.Title + ' ' + r.Artifact_Types)) k.tok.add(t)
  known.set(id, k)
}

const newId = (r: ReportRow, taken: Set<string>) => {
  const words = short(r.Incident_Name || r.Title)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !['THE', 'AND', 'OF', 'A', 'AN', 'IN', 'ON', 'TO', 'FOR'].includes(w))
    .slice(0, 6)
  const base = `INC-${r.Date.slice(0, 4)}-${words.join('-') || 'UNTITLED'}`
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

// Rare tokens (package names, campaign names) count far more than common ones.
const df = new Map<string, number>()
for (const k of known.values()) for (const t of k.tok) df.set(t, (df.get(t) ?? 0) + 1)
const idf = (t: string) => Math.log((known.size + 1) / ((df.get(t) ?? 0) + 1))
/** Share of the new row's (IDF-weighted) tokens that the existing incident also has. */
const overlap = (a: Set<string>, b: Set<string>) => {
  let hit = 0
  let all = 0
  for (const t of a) {
    const w = idf(t)
    all += w
    if (b.has(t)) hit += w
  }
  return all ? hit / all : 0
}

// ---------- resolve each incoming row ----------
const urls = new Map(existing.map((r, i) => [normUrl(r.Blog_URL), i + 2]))
const taken = new Set(known.keys())
const accepted: ReportRow[] = []
let rejected = 0

for (const [n, part] of incoming.entries()) {
  const r = Object.fromEntries(COLUMNS.map((c) => [c, String(part[c] ?? '').trim()])) as unknown as ReportRow
  r.Category ||= 'Supply Chain'
  for (const c of columns)
    if (!(c in r))
      (r as unknown as Record<string, string>)[c] = String((part as Record<string, unknown>)[c] ?? '')
  const label = `#${n + 1} ${bold(r.Title || '(no title)')}`
  console.log(`\n${label}\n${dim(r.Blog_URL)}`)

  const dupLine = urls.get(normUrl(r.Blog_URL))
  if (dupLine) {
    console.log(red(`  ✗ rejected: URL already in ${CSV_PATH}:${dupLine}`))
    rejected++
    continue
  }

  const tok = tokens(r.Incident_Name + ' ' + r.Title + ' ' + r.Artifact_Types)
  const similar = [...known.values()]
    .map((k) => [k, overlap(tok, k.tok)] as const)
    .filter(([, s]) => s >= 0.25)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)

  if (r.Incident_ID) {
    console.log(
      known.has(r.Incident_ID)
        ? green(`  ✓ merges into existing ${r.Incident_ID}`)
        : yellow(`  + new incident ${r.Incident_ID} (explicit)`),
    )
  } else {
    const exact = [...known.values()].find((k) => k.names.has(r.Incident_Name.toLowerCase()))
    if (exact) {
      r.Incident_ID = exact.id
      console.log(green(`  ✓ merges into ${exact.id} (same Incident_Name)`))
    } else {
      r.Incident_ID = newId(r, taken)
      console.log(yellow(`  + new incident ${r.Incident_ID} (proposed)`))
      if (similar.length) {
        console.log('    similar existing incidents: set "Incident_ID" to one of these to merge instead')
        for (const [k, s] of similar)
          console.log(`    ${(s * 100).toFixed(0).padStart(3)}%  ${k.id}  ${dim([...k.names][0])}`)
      }
    }
  }
  taken.add(r.Incident_ID)
  urls.set(normUrl(r.Blog_URL), -1)
  accepted.push(r)
}

if (!accepted.length) {
  console.log(red(`\nNothing to add (${rejected} rejected).`))
  process.exit(rejected ? 1 : 0)
}

// ---------- insert newest-first, validate the whole file ----------
const merged = [...existing]
for (const r of [...accepted].sort((a, b) => b.Date.localeCompare(a.Date))) {
  let i = merged.findIndex((x) => x.Date <= r.Date)
  if (i < 0) i = merged.length
  merged.splice(i, 0, r)
}
const newLines = new Set(accepted.map((r) => merged.indexOf(r) + 2))
const issues = validateRows(merged, columns, { knownSources: readSources().map((s) => s.name) }).filter(
  (i) => newLines.has(i.line) || (i.line === 0 && accepted.some((r) => i.message.includes(r.Incident_ID))),
)
if (issues.length) {
  console.log('')
  printIssues(issues)
}
const blocking = issues.filter((i) => i.level === 'error')

// ---------- show derived tags for every affected incident ----------
for (const id of new Set(accepted.map((r) => r.Incident_ID))) {
  const rows = merged.filter((r) => r.Incident_ID === id)
  console.log(`\n${bold(id)} ${dim(`· ${rows.length} report(s)`)}`)
  let last = ''
  for (const t of explainTags(id, rows)) {
    const head = t.dim === last ? ' '.repeat(10) : t.dim.padEnd(10)
    last = t.dim
    console.log(
      `  ${dim(head)}${t.value}${t.note ? dim(`  (${t.note})`) : ''}${t.evidence ? dim(`  ← ${t.evidence}`) : ''}`,
    )
  }
}

console.log('')
if (blocking.length) {
  console.log(red(`✗ ${blocking.length} error(s): fix the input and re-run. Nothing written.`))
  process.exit(1)
}
if (!write) {
  console.log(
    yellow(
      `Preview only: ${accepted.length} row(s) would be added${rejected ? `, ${rejected} rejected` : ''}. Re-run with --write to save.`,
    ),
  )
} else {
  writeFileSync(CSV_PATH, formatCsv(merged, columns))
  console.log(
    green(
      `✓ added ${accepted.length} row(s) to ${CSV_PATH}${rejected ? ` (${rejected} rejected)` : ''}. Next: npm run data:check && npm test`,
    ),
  )
}
