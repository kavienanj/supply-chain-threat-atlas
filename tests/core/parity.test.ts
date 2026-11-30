/**
 * Parity with the legacy single-file page: src/core must produce exactly what the original
 * index.html computed in the browser. The fixtures are frozen: baseline.csv is the dataset at
 * the time and baseline.json is the legacy page's output for it (both from git commit 4c77e7a).
 * It runs with the frozen legacy rules (tests/fixtures/legacy-rules.ts), so it guards the
 * merge/tag/similarity logic itself and never needs regenerating. When you change src/core/rules.ts
 * on purpose, only the tag snapshot in rules.test.ts changes (`npx vitest -u`).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildDataset, computeCategories, parseCsv } from '../../src/core'
import { LEGACY_RULES } from '../fixtures/legacy-rules'

const baseline = JSON.parse(readFileSync('tests/fixtures/baseline.json', 'utf8'))
const { rows } = parseCsv(readFileSync('tests/fixtures/baseline.csv', 'utf8'))
const ds = buildDataset(rows, LEGACY_RULES)
const cats = computeCategories(ds.incidents)
const r6 = (x: number) => Math.round(x * 1e6) / 1e6

describe('parity with legacy pipeline', () => {
  it('has the same counts', () => {
    expect(ds.incidents.length).toBe(baseline.count)
    expect(ds.nReports).toBe(baseline.nReports)
  })

  it('produces identical incidents in identical order', () => {
    const now = ds.incidents.map((d) => ({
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
      near: d.near.map(([id, s]) => [id, r6(s)]),
    }))
    expect(now).toEqual(baseline.incidents)
  })

  it('produces identical category order and colour slots', () => {
    expect(cats.values).toEqual(baseline.cats)
    expect(cats.slots).toEqual(baseline.colors)
  })
})
