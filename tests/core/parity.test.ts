/**
 * Parity with the legacy single-file page: src/core must produce exactly what
 * legacy/index.html computed in the browser (fixture from scripts/legacy-baseline.mjs).
 * If you change RULES on purpose, regenerate the snapshot (`npx vitest -u`), not this fixture.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildDataset, computeCategories, parseCsv } from '../../src/core'

const baseline = JSON.parse(readFileSync('tests/fixtures/baseline.json', 'utf8'))
const { rows } = parseCsv(readFileSync('tests/fixtures/baseline.csv', 'utf8'))
const ds = buildDataset(rows)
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
