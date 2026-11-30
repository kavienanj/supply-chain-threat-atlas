// One-off: run the legacy index.html pipeline (RULES → build() → computeCats()) in Node
// and write tests/fixtures/baseline.json. The parity test compares src/core against it.
// Usage: node scripts/legacy-baseline.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import * as d3 from 'd3'

const html = readFileSync('legacy/index.html', 'utf8')
const start = html.indexOf('const RULES={')
const end = html.indexOf('/* ===================== state')
if (start < 0 || end < 0) throw new Error('Could not locate legacy pipeline')
const code = html.slice(start, end)

const run = new Function(
  'd3',
  'rows',
  `${code}
  const b = build(rows); N = b.incidents; computeCats();
  return { N, nReports: b.nReports, CATS, COLOR };`,
)
const text = readFileSync('data/incidents.csv', 'utf8').replace(/^﻿/, '')
const { N, nReports, CATS, COLOR } = run(d3, d3.csvParse(text))

const incidents = N.map((d) => ({
  id: d.id,
  slug: d.slug,
  overview: d.overview,
  name: d.name,
  first: d.first,
  last: d.last,
  category: d.category,
  reach: d.reach,
  reachText: d.reachText,
  vendors: d.vendors,
  reports: d.reports.map((r) => r.u),
  v: d.v,
  p: d.p,
  near: d.near.map(([b, s]) => [b.id, Math.round(s * 1e6) / 1e6]),
}))
const colors = Object.fromEntries(Object.entries(COLOR).map(([k, m]) => [k, Object.fromEntries(m)]))
writeFileSync(
  'tests/fixtures/baseline.json',
  JSON.stringify({ nReports, count: incidents.length, cats: CATS, colors, incidents }, null, 1) + '\n',
)
console.log(`baseline: ${incidents.length} incidents from ${nReports} reports`)
