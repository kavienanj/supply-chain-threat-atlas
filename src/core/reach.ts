const UNITS =
  '(packages?|versions?|repositor(?:y|ies)|repos|installs?|installations|downloads|users|secrets|organizations|extensions|projects|systems|maintainers|skills|artifacts|crates|gems|workflows|developers)'
const ADJ =
  '(?:(?:combined|weekly|public|malicious|cumulative|active|compromised|new(?:ly)?|junk|spam|auto-generated|real|third-party|internal|related|GitHub|npm|Chrome|Firefox|Python|package-version|wheel|enterprise|prominent|popular|legitimate|downstream)\\s+)*'

/**
 * Largest "<number> [adjectives] <unit>" mention in a text, e.g. "2.6 million weekly downloads".
 * Years (1900–2099 without a thousands separator) and numbers below 2 are ignored.
 * Returns [value, matched text] or null.
 */
export function reach(text: string): [number, string] | null {
  let best: [number, string] | null = null
  const rx = new RegExp('(\\d[\\d,.]*)\\s*(\\+)?\\s*(million)?\\s*' + ADJ + UNITS, 'gi')
  let m: RegExpExecArray | null
  while ((m = rx.exec(text))) {
    let v = parseFloat(m[1].replace(/,/g, ''))
    if (isNaN(v)) continue
    if (m[3]) v *= 1e6
    if (v < 2 || (v > 1900 && v < 2100 && !m[1].includes(',') && !m[3])) continue
    if (!best || v > best[0]) best = [v, m[0].trim()]
  }
  return best
}
