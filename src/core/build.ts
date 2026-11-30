import { reach } from './reach'
import { GREY, RULES, type RuleSet } from './rules'
import { nearest } from './similarity'
import { allMatch, firstMatch, quarterOf, slug } from './text'
import type { Dataset, Dim, Incident, ReportRow } from './types'

const OVERVIEW_PREFIX = 'OVERVIEW-'

/** Group rows by Incident_ID; rows without one become their own OVERVIEW-nn record. */
export function groupRows(rows: ReportRow[]): Map<string, ReportRow[]> {
  const groups = new Map<string, ReportRow[]>()
  let ov = 0
  for (const r of rows) {
    let id = (r.Incident_ID || '').trim()
    if (!id) id = OVERVIEW_PREFIX + String(++ov).padStart(2, '0')
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id)!.push(r)
  }
  return groups
}

const normEco = (s: string, rules: RuleSet) =>
  (s || '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((p) => firstMatch(rules.ecosystems, p.toLowerCase(), 'Other platforms'))

/** Campaign families for one row. Hedged/negated attributions and copycats skip the DPRK family. */
export function campaignsOf(r: ReportRow, rules: RuleSet = RULES): string[] {
  const t = (r.Incident_Name + ' || ' + r.Threat_Actor).toLowerCase()
  if (rules.campaignSkip.test(t) || /copycat/i.test(r.Title))
    return rules.campaigns
      .filter(([k]) => !k.startsWith('DPRK'))
      .filter(([, rx]) => rx.test(t))
      .map((x) => x[0])
  return allMatch(rules.campaigns, t)
}

/** The row with the most narrative detail supplies the incident's text fields. */
export const richestRow = (rs: ReportRow[]) =>
  rs.reduce((a, b) =>
    b.Impact.length + b.Attack_Vectors.length > a.Impact.length + a.Attack_Vectors.length ? b : a,
  )

/** Texts each derived dimension is matched against (shared with the tag explainer). */
export function matchTexts(rs: ReportRow[], eco: string[]) {
  const base = richestRow(rs)
  return {
    base,
    vector: rs
      .map((r) => r.Attack_Vectors + ' ' + r.Incident_Types + ' ' + r.Artifact_Types)
      .join(' ')
      .toLowerCase(),
    impact: rs
      .map((r) => r.Impact + ' ' + r.Title)
      .join(' ')
      .toLowerCase(),
    actor: base.Threat_Actor + ' ' + base.Incident_Name,
    entry: (base.Attack_Vectors + ' ' + base.Incident_Types).toLowerCase(),
    target: (base.Impact + ' ' + base.Artifact_Types + ' ' + eco.join(' ')).toLowerCase(),
  }
}

/** Most frequent value; ties go to the first seen. */
function mode(values: string[]): string {
  const c = new Map<string, number>()
  for (const v of values) c.set(v, (c.get(v) ?? 0) + 1)
  return [...c].sort((a, b) => b[1] - a[1])[0][0]
}

/** Merge rows into one incident with derived tags (without `near`, which needs the whole set). */
export function buildIncident(id: string, rs: ReportRow[], rules: RuleSet = RULES): Incident {
  const byDate = [...rs].sort((a, b) => a.Date.localeCompare(b.Date))
  const eco = [...new Set(rs.flatMap((r) => normEco(r.Ecosystems, rules)))]
  const tx = matchTexts(rs, eco)
  const base = tx.base

  const order = rules.campaigns.map((c) => c[0])
  const fam = [...new Set(rs.flatMap((r) => campaignsOf(r, rules)))].sort(
    (a, b) => order.indexOf(a) - order.indexOf(b),
  )
  let actorType = firstMatch(rules.actorTypes, tx.actor, rules.actorFallback)
  if (actorType === 'Alias or account only' && fam.length) actorType = 'Named group or campaign'
  if (fam.includes('AI agents as actors')) actorType = 'AI agent'

  let rr: [number, string] | null = null
  for (const r of rs) {
    const s = reach(r.Impact + ' . ' + r.Title)
    if (s && (!rr || s[0] > rr[0])) rr = s
  }

  const vendors = [...new Set(rs.map((r) => r.Source))].sort()
  const cat = mode(rs.map((r) => r.Category))
  const first = byDate[0].Date
  const last = byDate.at(-1)!.Date

  let target = allMatch(rules.target, tx.target)
  if (eco.includes('Browser extensions') && !target.includes('End users & browsers'))
    target.unshift('End users & browsers')
  if (!target.length) target = ['Developer workstations']

  const tech = allMatch(rules.technique, tx.vector)
  const imp = allMatch(rules.impact, tx.impact)

  const v: Record<Dim, string[]> = {
    campaign: fam.length ? fam : ['Independent or unattributed'],
    actor: [actorType],
    eco: eco.length ? eco : ['Other platforms'],
    entry: [firstMatch(rules.entry, tx.entry, rules.entryFallback)],
    target,
    tech: tech.length ? tech : ['No technique tagged'],
    impact: imp.length ? imp : ['Not stated'],
    vendor: vendors.length > 1 ? [...vendors, 'Multiple vendors'] : vendors,
    quarter: [quarterOf(first)],
    category: [cat],
  }

  return {
    id,
    slug: slug(id),
    overview: id.startsWith(OVERVIEW_PREFIX),
    name: base.Incident_Name || base.Title,
    first,
    last,
    actor: base.Threat_Actor,
    vector: base.Attack_Vectors,
    types: base.Incident_Types,
    artifacts: base.Artifact_Types,
    impact: base.Impact,
    category: cat,
    reach: rr ? rr[0] : null,
    reachText: rr ? rr[1] : null,
    vendors,
    reports: [...rs]
      .sort((a, b) => b.Date.localeCompare(a.Date))
      .map((r) => ({ t: r.Title, d: r.Date, s: r.Source, u: r.Blog_URL })),
    v,
    p: {} as Record<Dim, string>,
    near: [],
  }
}

/** Primary value per dimension. Technique uses the rarest one, so groups are more distinctive. */
function assignPrimary(list: Incident[]) {
  const techCount = new Map<string, number>()
  for (const t of list.flatMap((d) => d.v.tech)) techCount.set(t, (techCount.get(t) ?? 0) + 1)
  for (const d of list) {
    const p = {} as Record<Dim, string>
    for (const k in d.v) p[k as Dim] = d.v[k as Dim][0]
    p.tech = [...d.v.tech].sort((a, b) => techCount.get(a)! - techCount.get(b)!)[0]
    p.vendor = d.vendors.length > 1 ? 'Multiple vendors' : d.vendors[0]
    d.p = p
  }
}

/**
 * The full pipeline: CSV rows → merged, tagged incidents sorted by first report date.
 * Rows missing a Title or Date are ignored. `rules` defaults to the live tagging rules.
 */
export function buildDataset(rows: ReportRow[], rules: RuleSet = RULES): Dataset {
  const valid = rows.filter((r) => r.Title && r.Date)
  const out = [...groupRows(valid)].map(([id, rs]) => buildIncident(id, rs, rules))
  assignPrimary(out)
  const near = nearest(out)
  out.forEach((d, i) => (d.near = near[i]))
  out.sort((a, b) => a.first.localeCompare(b.first))
  return { incidents: out, nReports: valid.length }
}

export { GREY }
