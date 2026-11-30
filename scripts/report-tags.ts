/**
 * Show why an incident received each derived tag.
 *   npm run data:report -- INC-2026-REACT2STEAL
 *   npm run data:report -- react2steal        (case-insensitive search on ID / name)
 */
import { explainTags, groupRows } from '../src/core'
import { bold, dim, readCsv, red } from './lib/data'

const q = process.argv.slice(2).join(' ').trim().toLowerCase()
if (!q) {
  console.log('Usage: npm run data:report -- <Incident_ID | search text>')
  process.exit(2)
}
const groups = groupRows(readCsv().rows)
const hits = [...groups].filter(
  ([id, rs]) =>
    id.toLowerCase() === q ||
    id.toLowerCase().includes(q) ||
    rs.some((r) => r.Incident_Name.toLowerCase().includes(q)),
)
if (!hits.length) {
  console.log(red(`No incident matches "${q}".`))
  process.exit(1)
}
for (const [id, rs] of hits.slice(0, 5)) {
  console.log(`\n${bold(id)} ${dim(`· ${rs[0].Incident_Name} · ${rs.length} report(s)`)}`)
  let last = ''
  for (const t of explainTags(id, rs)) {
    const head = t.dim === last ? ' '.repeat(10) : t.dim.padEnd(10)
    last = t.dim
    console.log(
      `  ${dim(head)}${t.value}${t.note ? dim(`  (${t.note})`) : ''}${t.evidence ? dim(`  ← ${t.evidence}`) : ''}`,
    )
    if (t.evidence && t.dim !== 'eco') console.log(`  ${' '.repeat(10)}${dim('matched on ' + t.source)}`)
  }
}
if (hits.length > 5) console.log(dim(`\n…and ${hits.length - 5} more; narrow the search.`))
