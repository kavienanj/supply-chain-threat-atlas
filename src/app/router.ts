/**
 * URL hash ⇄ store. Every view is shareable:
 *   #/graph?actor=State-linked+(reported)&eco=npm&q=axios&from=2026-01-01&to=2026-03-31&i=inc-2026-foo
 * Graph options appear only when they differ from the defaults (group, sub, color, size, layout, links);
 * span=all widens the monthly charts from the last two years to all time.
 * Legacy links keep working: #graph, #analytics, #incidents, #data (now #/about), #i-<slug>.
 */
import { useEffect } from 'react'
import { DIM_KEYS, DIMS, type Dim } from '@/core/lite'
import type { Span } from './lib/span'
import { useAtlas, type AtlasState } from './store'
import { DEFAULT_GRAPH, VIEWS, type GraphOptions, type View } from './types'

const isDim = (x: string | null): x is Dim => !!x && x in DIMS
const SIZES = ['reports', 'reach', 'tech', 'flat']

interface Route {
  view: View
  q: string
  f: Record<Dim, string[]>
  range: [string, string] | null
  span: Span
  slug: string | null
  graph: GraphOptions
}

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '')
  const [path, query = ''] = h.split('?')
  const p = new URLSearchParams(query)
  const p0 = path === 'data' ? 'about' : path
  let view: View = (VIEWS as string[]).includes(p0) ? (p0 as View) : 'graph'
  let slug = p.get('i')
  if (path.startsWith('i-')) {
    view = 'graph'
    slug = path.slice(2)
  }
  const f = Object.fromEntries(DIM_KEYS.map((k) => [k, p.getAll(k)])) as Route['f']
  const from = p.get('from')
  const to = p.get('to')
  const g = { ...DEFAULT_GRAPH }
  if (p.get('layout') === 'swim') g.layout = 'swim'
  if (isDim(p.get('group'))) g.group = p.get('group') as Dim
  const sub = p.get('sub')
  if (sub === 'none' || isDim(sub)) g.sub = sub as Dim | 'none'
  if (g.sub === g.group) g.sub = 'none'
  if (isDim(p.get('color'))) g.color = p.get('color') as Dim
  if (SIZES.includes(p.get('size') ?? '')) g.size = p.get('size') as GraphOptions['size']
  if (p.has('threads')) g.thread = p.get('threads') !== '0'
  if (p.has('lookalikes')) g.simL = p.get('lookalikes') === '1'
  if (p.has('labels')) g.labels = p.get('labels') !== '0'
  return {
    view,
    q: (p.get('q') ?? '').toLowerCase(),
    f,
    range: from && to ? [from, to] : null,
    span: p.get('span') === 'all' ? 'all' : 'recent',
    slug,
    graph: g,
  }
}

export function buildHash(s: AtlasState): string {
  const p = new URLSearchParams()
  if (s.q) p.set('q', s.q)
  for (const k of DIM_KEYS) for (const v of s.f[k]) p.append(k, v)
  if (s.range) {
    p.set('from', s.range[0])
    p.set('to', s.range[1])
  }
  if (s.span === 'all') p.set('span', 'all')
  const sel = s.sel ? s.byId.get(s.sel) : null
  if (sel) p.set('i', sel.slug)
  const g = s.graph
  if (g.layout !== DEFAULT_GRAPH.layout) p.set('layout', g.layout)
  if (g.group !== DEFAULT_GRAPH.group) p.set('group', g.group)
  if (g.sub !== DEFAULT_GRAPH.sub) p.set('sub', g.sub)
  if (g.color !== DEFAULT_GRAPH.color) p.set('color', g.color)
  if (g.size !== DEFAULT_GRAPH.size) p.set('size', g.size)
  if (g.thread !== DEFAULT_GRAPH.thread) p.set('threads', g.thread ? '1' : '0')
  if (g.simL !== DEFAULT_GRAPH.simL) p.set('lookalikes', g.simL ? '1' : '0')
  if (g.labels !== DEFAULT_GRAPH.labels) p.set('labels', g.labels ? '1' : '0')
  const qs = p.toString()
  return `#/${s.view}${qs ? '?' + qs : ''}`
}

function apply(r: Route) {
  const s = useAtlas.getState()
  const sel = r.slug ? (s.bySlug.get(r.slug)?.id ?? null) : null
  useAtlas.setState({ view: r.view, q: r.q, f: r.f, range: r.range, span: r.span, graph: r.graph, sel })
}

/** Keep the URL hash and the store in sync. Call once, after data is ready. */
export function useHashSync(ready: boolean) {
  useEffect(() => {
    if (!ready) return
    let last = ''
    const fromUrl = () => {
      if (location.hash === last) return
      apply(parseHash(location.hash))
      last = buildHash(useAtlas.getState())
      if (location.hash !== last) history.replaceState(null, '', last)
    }
    fromUrl()
    window.addEventListener('hashchange', fromUrl)
    // Push a history entry for view / selection changes; replace for everything else.
    const unsub = useAtlas.subscribe((s, prev) => {
      const next = buildHash(s)
      if (next === last) return
      const push = s.view !== prev.view || s.sel !== prev.sel
      history[push ? 'pushState' : 'replaceState'](null, '', next)
      last = next
    })
    window.addEventListener('popstate', fromUrl)
    return () => {
      unsub()
      window.removeEventListener('hashchange', fromUrl)
      window.removeEventListener('popstate', fromUrl)
    }
  }, [ready])
}
