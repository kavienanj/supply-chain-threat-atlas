import type { Rule } from './rules'

/** URL-safe slug from an incident ID (used for #i-<slug> deep links). */
export const slug = (id: string) =>
  id
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

/** Drop parenthetical asides from a label: "X (a, b)" → "X". */
export const short = (n: string) =>
  n
    .replace(/\s*\((?:[^()]|\([^)]*\))*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const firstMatch = (rules: readonly Rule[], txt: string, fallback: string) => {
  for (const [k, rx] of rules) if (rx.test(txt)) return k
  return fallback
}

export const allMatch = (rules: readonly Rule[], txt: string) =>
  rules.filter(([, rx]) => rx.test(txt)).map((r) => r[0])

/** Quarter label "YYYY Qn" from an ISO date. */
export const quarterOf = (iso: string) => `${iso.slice(0, 4)} Q${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`
