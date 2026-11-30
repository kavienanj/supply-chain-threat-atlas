/**
 * Snapshot of every incident's derived tags for the live dataset.
 * When you edit src/core/rules.ts (or add incidents), this fails and shows exactly
 * which tags changed. Review the diff, then accept it with `npx vitest -u`.
 */
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { buildDataset, parseCsv } from '../../src/core'

it('derived tags match the snapshot', () => {
  const { rows } = parseCsv(readFileSync('data/incidents.csv', 'utf8'))
  const tags = Object.fromEntries(
    buildDataset(rows).incidents.map((d) => [
      d.id,
      Object.fromEntries(Object.entries(d.v).map(([k, vs]) => [k, vs.join(' | ')])),
    ]),
  )
  expect(tags).toMatchSnapshot()
})
