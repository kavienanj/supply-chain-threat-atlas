import { useMemo } from 'react'
import { create } from 'zustand'
import {
  computeCategories,
  DIM_KEYS,
  hasFilter,
  matches,
  searchText,
  type Categories,
  type DataMeta,
  type Dim,
  type Incident,
} from '@/core/lite'
import { parseDate } from './lib/format'
import type { Span } from './lib/span'
import { DEFAULT_GRAPH, type GraphOptions, type Node, type SortKey, type View } from './types'

type Filters = Record<Dim, string[]>
const emptyFilters = () => Object.fromEntries(DIM_KEYS.map((k) => [k, []])) as unknown as Filters

export interface AtlasState {
  status: 'loading' | 'ready' | 'error'
  error: string | null
  nodes: Node[]
  byId: Map<string, Node>
  bySlug: Map<string, Node>
  nReports: number
  cats: Categories
  meta: DataMeta | null
  /** File name when previewing a local CSV instead of the published data. */
  preview: string | null

  view: View
  graph: GraphOptions
  q: string
  f: Filters
  range: [string, string] | null
  /** History shown by the monthly charts. */
  span: Span
  /** Selected incident id. */
  sel: string | null
  sort: [SortKey, 1 | -1]
  legendOpen: boolean
  controlsOpen: boolean

  setLoading(): void
  setError(msg: string): void
  setData(d: {
    incidents: Incident[]
    nReports: number
    meta: DataMeta | null
    preview?: string | null
  }): void
  setView(v: View): void
  setGraph(p: Partial<GraphOptions>): void
  setQ(q: string): void
  toggleFilter(k: Dim, v: string): void
  /** Add all values if any is missing, otherwise remove them all (legend groups). */
  toggleFilterGroup(k: Dim, vs: string[]): void
  setFilters(f: Partial<Filters>): void
  setRange(r: [string, string] | null): void
  setSpan(s: Span): void
  clearFilters(): void
  select(id: string | null): void
  setSort(k: SortKey): void
  set(p: Partial<Pick<AtlasState, 'legendOpen' | 'controlsOpen'>>): void
}

export const hydrate = (list: Incident[]): Node[] =>
  list.map((d) => ({ ...d, t0: parseDate(d.first), t1: parseDate(d.last), search: searchText(d), r: 6 }))

export const useAtlas = create<AtlasState>()((set, get) => ({
  status: 'loading',
  error: null,
  nodes: [],
  byId: new Map(),
  bySlug: new Map(),
  nReports: 0,
  cats: computeCategories([]),
  meta: null,
  preview: null,

  view: 'graph',
  graph: DEFAULT_GRAPH,
  q: '',
  f: emptyFilters(),
  range: null,
  span: 'recent',
  sel: null,
  sort: ['date', -1],
  legendOpen: typeof window === 'undefined' || window.innerWidth >= 700,
  controlsOpen: false,

  setLoading: () => set({ status: 'loading', error: null }),
  setError: (error) => set({ status: 'error', error }),
  setData: ({ incidents, nReports, meta, preview = null }) => {
    const nodes = hydrate(incidents)
    set({
      status: 'ready',
      error: null,
      nodes,
      byId: new Map(nodes.map((d) => [d.id, d])),
      bySlug: new Map(nodes.map((d) => [d.slug, d])),
      nReports,
      cats: computeCategories(nodes),
      meta: meta ?? get().meta,
      preview,
      f: emptyFilters(),
      q: '',
      range: null,
      sel: null,
    })
  },
  setView: (view) => set({ view }),
  setGraph: (p) =>
    set((s) => {
      const graph = { ...s.graph, ...p }
      if (p.group && graph.sub === p.group) graph.sub = 'none'
      return { graph }
    }),
  setQ: (q) => set({ q: q.trim().toLowerCase() }),
  toggleFilter: (k, v) =>
    set((s) => {
      const cur = s.f[k]
      return { f: { ...s.f, [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] } }
    }),
  toggleFilterGroup: (k, vs) =>
    set((s) => {
      const cur = s.f[k]
      const all = vs.every((v) => cur.includes(v))
      return { f: { ...s.f, [k]: all ? cur.filter((x) => !vs.includes(x)) : [...new Set([...cur, ...vs])] } }
    }),
  setFilters: (f) => set((s) => ({ f: { ...s.f, ...f } })),
  setRange: (range) => set({ range }),
  setSpan: (span) => set({ span }),
  clearFilters: () => set({ q: '', f: emptyFilters(), range: null }),
  select: (sel) => set({ sel }),
  setSort: (k) =>
    set((s) => ({
      sort: [k, s.sort[0] === k ? (-s.sort[1] as 1 | -1) : k === 'date' || k === 'reports' ? -1 : 1],
    })),
  set: (p) => set(p),
}))

/** Incidents passing the current search, filters and time range. */
export function useVisible() {
  const nodes = useAtlas((s) => s.nodes)
  const q = useAtlas((s) => s.q)
  const f = useAtlas((s) => s.f)
  const range = useAtlas((s) => s.range)
  return useMemo(() => {
    const state = { q, f, range }
    const list = nodes.filter((d) => matches(d, state, d.search))
    return { list, ids: new Set(list.map((d) => d.id)), filtered: hasFilter(state) }
  }, [nodes, q, f, range])
}

/** CSS colour for a value of a dimension (categorical slot, grey for the long tail). */
export const colorOf = (cats: Categories, k: Dim, v: string) =>
  `var(--chart-${(cats.slots[k]?.[v] ?? 7) + 1})`
