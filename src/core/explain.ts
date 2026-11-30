import { buildIncident, campaignsOf, matchTexts } from './build'
import { RULES, type Rule } from './rules'
import type { Dim, ReportRow } from './types'

export interface TagReason {
  dim: Dim
  value: string
  /** Which text the rule was matched against. */
  source: string
  /** The text fragment that triggered the rule, with a little context; null for fallbacks/adjustments. */
  evidence: string | null
  note?: string
}

const snippet = (txt: string, rx: RegExp) => {
  const m = new RegExp(rx.source, rx.flags.replace('g', '')).exec(txt)
  if (!m) return null
  const a = Math.max(0, m.index - 30)
  const b = Math.min(txt.length, m.index + m[0].length + 30)
  return (
    (a ? '…' : '') +
    txt.slice(a, m.index) +
    '[' +
    m[0] +
    ']' +
    txt.slice(m.index + m[0].length, b) +
    (b < txt.length ? '…' : '')
  )
}

const ruleFor = (rules: Rule[], label: string) => rules.find(([k]) => k === label)?.[1]

/**
 * Explain why an incident (given its CSV rows) received each derived tag.
 * Used by `npm run data:report` so new incidents can be reviewed before committing.
 */
export function explainTags(id: string, rows: ReportRow[]): TagReason[] {
  const d = buildIncident(id, rows)
  const tx = matchTexts(rows, d.v.eco)
  const out: TagReason[] = []
  const push = (dim: Dim, value: string, source: string, text: string, rules: Rule[], note?: string) => {
    const rx = ruleFor(rules, value)
    out.push({ dim, value, source, evidence: rx ? snippet(text, rx) : null, note })
  }

  for (const value of d.v.campaign) {
    const row = rows.find((r) => campaignsOf(r).includes(value))
    if (!row) {
      out.push({ dim: 'campaign', value, source: '—', evidence: null, note: 'no campaign rule matched' })
      continue
    }
    push(
      'campaign',
      value,
      'Incident_Name + Threat_Actor',
      (row.Incident_Name + ' || ' + row.Threat_Actor).toLowerCase(),
      RULES.campaigns,
    )
  }

  const actor = d.v.actor[0]
  const actorRule = ruleFor(RULES.actorTypes, actor)
  const actorHit = actorRule ? snippet(tx.actor, actorRule) : null
  out.push({
    dim: 'actor',
    value: actor,
    source: 'Threat_Actor + Incident_Name (richest row)',
    evidence: actorHit,
    note: actorHit
      ? undefined
      : actor === RULES.actorFallback
        ? 'fallback: no actor rule matched'
        : 'adjusted because a campaign family was matched',
  })

  for (const value of d.v.eco)
    out.push({ dim: 'eco', value, source: 'Ecosystems', evidence: rows.map((r) => r.Ecosystems).join(' ; ') })

  const entry = d.v.entry[0]
  push(
    'entry',
    entry,
    'Attack_Vectors + Incident_Types (richest row)',
    tx.entry,
    RULES.entry,
    entry === RULES.entryFallback ? 'fallback: no rule matched' : undefined,
  )

  for (const value of d.v.target)
    push(
      'target',
      value,
      'Impact + Artifact_Types + ecosystems',
      tx.target,
      RULES.target,
      ruleFor(RULES.target, value) && snippet(tx.target, ruleFor(RULES.target, value)!)
        ? undefined
        : 'default / added for browser extensions',
    )

  for (const value of d.v.tech)
    push(
      'tech',
      value,
      'Attack_Vectors + Incident_Types + Artifact_Types (all rows)',
      tx.vector,
      RULES.technique,
      ruleFor(RULES.technique, value) ? undefined : 'no technique rule matched',
    )

  for (const value of d.v.impact)
    push(
      'impact',
      value,
      'Impact + Title (all rows)',
      tx.impact,
      RULES.impact,
      ruleFor(RULES.impact, value) ? undefined : 'no impact rule matched',
    )

  return out
}
