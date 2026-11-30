import { describe, expect, it } from 'vitest'
import { formatCsv, parseCsv, ReportRowSchema, reach, slug, short } from '../../src/core'

const row = {
  Title: 'Example',
  Date: '2026-02-03',
  Category: 'Supply Chain',
  Source: 'Socket',
  Blog_URL: 'https://socket.dev/blog/example',
  Ecosystems: 'npm',
  Artifact_Types: 'npm package',
  Incident_Types: 'Malicious package',
  Attack_Vectors: 'Typosquat',
  Incident_Name: 'Example incident',
  Threat_Actor: 'Unknown',
  Impact: 'Credential theft',
  Incident_ID: 'INC-2026-EXAMPLE',
}

describe('ReportRowSchema', () => {
  it('accepts a valid row and an empty Incident_ID', () => {
    expect(ReportRowSchema.safeParse(row).success).toBe(true)
    expect(ReportRowSchema.safeParse({ ...row, Incident_ID: '' }).success).toBe(true)
  })
  it.each([
    ['Date', '2026-02-30'],
    ['Date', '03/02/2026'],
    ['Blog_URL', 'socket.dev/blog'],
    ['Incident_ID', 'inc-2026-example'],
    ['Incident_ID', 'INC-'],
    ['Title', '  '],
  ])('rejects bad %s = %j', (k, v) => {
    expect(ReportRowSchema.safeParse({ ...row, [k]: v }).success).toBe(false)
  })
})

describe('csv', () => {
  it('round-trips rows with quotes, commas and a BOM', () => {
    const r = { ...row, Impact: 'Stole "keys", tokens; and more' }
    const { rows, missing } = parseCsv('﻿' + formatCsv([r]))
    expect(missing).toEqual([])
    expect(rows[0]).toEqual(r)
  })
  it('reports missing columns', () => {
    expect(parseCsv('Title,Date\nx,2026-01-01\n').missing).toContain('Blog_URL')
  })
})

describe('helpers', () => {
  it('reach picks the largest count and skips years', () => {
    expect(reach('2.6 million weekly downloads across 18 packages')).toEqual([
      2.6e6,
      '2.6 million weekly downloads',
    ])
    expect(reach('in 2025 packages were hit')).toBeNull()
  })
  it('slug and short', () => {
    expect(slug('INC-2026-FOO_BAR')).toBe('inc-2026-foo-bar')
    expect(short('Axios compromise (1.2.3 and 1.2.4)')).toBe('Axios compromise')
  })
})
