/**
 * D3 force-graph engine (framework-free). React owns the controls and passes options in;
 * this class owns the <svg>: clustering / swimlane layout, hulls, campaign threads,
 * look-alike links, labels with decluttering, zoom/fit and the hover tooltip.
 * Ported from the original single-file atlas.
 */
import { extent, groups as d3groups, max, mean, min, sum } from 'd3-array'
import { axisBottom } from 'd3-axis'
import { forceCollide, forceSimulation, forceX, forceY, type Simulation } from 'd3-force'
import { hierarchy, pack } from 'd3-hierarchy'
import { polygonHull } from 'd3-polygon'
import { scaleTime, type ScaleTime } from 'd3-scale'
import { select, type Selection } from 'd3-selection'
import { curveCatmullRomClosed, line } from 'd3-shape'
import { timeFormat } from 'd3-time-format'
import 'd3-transition'
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { DIMS, GREY, short, type Categories, type Dim } from '@/core/lite'
import { fmtDate, plural } from '../../lib/format'
import type { GraphOptions, Node } from '../../types'

export interface EngineOptions extends GraphOptions {
  visible: Set<string>
  sel: string | null
  cats: Categories
  legendOpen: boolean
}

export interface EngineCallbacks {
  onSelect(id: string | null): void
}

interface Group {
  key: string
  nodes: Node[]
  subs: { key: string; nodes: Node[] }[]
}
interface Lanes {
  names: string[]
  x: ScaleTime<number, number>
  bot: number
}
interface Thread {
  c: string
  a: Node
  b: Node
}
interface Link {
  a: Node
  b: Node
}
type G = Selection<SVGGElement, unknown, null, undefined>

const LAYOUT_KEYS: (keyof GraphOptions)[] = ['layout', 'group', 'sub', 'size']
const fAxis = timeFormat("%b '%y")
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function radius(d: Node, size: GraphOptions['size']): number {
  switch (size) {
    case 'reports':
      return 4 + 3.3 * Math.sqrt(d.reports.length)
    case 'reach':
      return d.reach ? 4 + Math.log10(d.reach) * 1.7 : 4.5
    case 'tech':
      return 4 + 2 * Math.sqrt(d.v.tech[0] === 'No technique tagged' ? 0 : d.v.tech.length) * 1.6
    default:
      return 6
  }
}

const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export class GraphEngine {
  private svg: Selection<SVGSVGElement, unknown, null, undefined>
  private gz: G
  private gLane: G
  private gHull: G
  private gThr: G
  private gSim: G
  private gHalo: G
  private gNode: G
  private gLab: G
  private gAxis: G
  private zoom: ZoomBehavior<SVGSVGElement, unknown>
  private sim: Simulation<Node, undefined>
  private ZT: ZoomTransform = zoomIdentity
  private W = 0
  private H = 0
  private groups: Group[] = []
  private lanes: Lanes | null = null
  private nodes: Node[] = []
  private byId = new Map<string, Node>()
  private o: EngineOptions | null = null
  private autoFit = true
  private pendingFit = false
  private tickN = 0

  private tip: HTMLDivElement
  private cb: EngineCallbacks

  constructor(svgEl: SVGSVGElement, tip: HTMLDivElement, cb: EngineCallbacks) {
    this.tip = tip
    this.cb = cb
    this.svg = select(svgEl)
    this.gz = this.svg.append('g')
    this.gLane = this.gz.append('g')
    this.gHull = this.gz.append('g')
    this.gThr = this.gz.append('g')
    this.gSim = this.gz.append('g')
    this.gHalo = this.gz.append('g')
    this.gNode = this.gz.append('g')
    this.gLab = this.gz.append('g')
    this.gAxis = this.svg.append('g').attr('class', 'd3-axis')

    this.zoom = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 8])
      .on('zoom', (e) => {
        this.ZT = e.transform
        this.gz.attr('transform', String(this.ZT)).style('--k', String(this.ZT.k))
        this.gNode.selectAll<SVGCircleElement, Node>('circle').attr('r', (d) => this.vr(d))
        this.placeLabels()
        this.placeLanes()
        if (e.sourceEvent) this.autoFit = false
      })
      .on('end', () => {
        this.renderLabels()
        this.declutter()
      })
    this.svg.call(this.zoom).on('dblclick.zoom', null)
    this.svg.on('click', (e) => {
      if (e.target === svgEl) this.cb.onSelect(null)
    })

    this.sim = forceSimulation<Node>([])
      .velocityDecay(0.38)
      .alphaDecay(0.028)
      .force('collide', forceCollide<Node>((d) => d.r + 1.5).iterations(2))
      .on('tick', () => this.tick())
      .on('end', () => {
        this.declutter()
        if (this.autoFit) this.fit(true)
      })
    this.sim.stop()
  }

  destroy() {
    this.sim.stop()
    this.svg.on('.zoom', null).on('click', null)
    this.svg.selectAll('*').remove()
  }

  // ---------- public API ----------

  setNodes(nodes: Node[]) {
    this.nodes = nodes
    this.byId = new Map(nodes.map((d) => [d.id, d]))
    this.gNode.selectAll('circle').remove()
    this.sim.nodes(nodes)
    if (this.o) {
      for (const d of nodes) d.r = radius(d, this.o.size)
      this.layout()
    }
  }

  update(o: EngineOptions) {
    const prev = this.o
    this.o = o
    const relayout = !prev || LAYOUT_KEYS.some((k) => prev[k] !== o[k])
    if (!prev || prev.size !== o.size) for (const d of this.nodes) d.r = radius(d, o.size)
    if (relayout)
      this.layout(
        !!prev && prev.size !== o.size && LAYOUT_KEYS.every((k) => k === 'size' || prev[k] === o[k]),
      )
    else {
      this.render()
      if (prev.legendOpen !== o.legendOpen && this.autoFit) this.fit(true)
    }
  }

  resize(w: number, h: number) {
    if (!w || !h) return
    if (Math.abs(w - this.W) < 4 && Math.abs(h - this.H) < 4 && (this.groups.length || this.lanes)) return
    this.W = w
    this.H = h
    this.layout()
  }

  /** Call when the graph becomes visible again (it may have laid out while hidden). */
  shown() {
    if (this.pendingFit && this.autoFit) this.fit(false)
    this.declutter()
  }

  zoomBy(k: number) {
    this.svg.transition().duration(250).call(this.zoom.scaleBy, k)
  }

  fit(anim = true) {
    const o = this.o
    if (!this.nodes.length || !this.W || !o) return
    const top = 52
    const bot = 8
    const side = 16
    const lw = o.legendOpen && this.W > 900 && !this.lanes ? 250 : 0
    let x0 = min(this.nodes, (d) => d.x! - d.r)!
    let x1 = max(this.nodes, (d) => d.x! + d.r)!
    let y0 = min(this.nodes, (d) => d.y! - d.r)! - (this.lanes ? 0 : 46)
    let y1 = max(this.nodes, (d) => d.y! + d.r)! + (this.lanes ? 0 : 24)
    if (this.lanes) {
      x0 = 0
      x1 = this.W
      y0 = 0
      y1 = this.H
    }
    const k = Math.min((this.W - 2 * side - lw) / (x1 - x0), (this.H - top - bot) / (y1 - y0), 2.4)
    const t = zoomIdentity
      .translate(
        lw + (this.W - lw) / 2 - (k * (x0 + x1)) / 2,
        top + (this.H - top - bot) / 2 - (k * (y0 + y1)) / 2,
      )
      .scale(k)
    if (!(this.svg.node()!.clientWidth > 0)) {
      this.pendingFit = true
      return
    }
    this.pendingFit = false
    this.autoFit = true
    if (anim) this.svg.transition().duration(600).call(this.zoom.transform, t)
    else this.svg.call(this.zoom.transform, t)
  }

  // ---------- layout ----------

  private topN(k: Dim, n: number) {
    const c = [...d3groups(this.nodes, (d) => d.p[k])].map(([key, v]) => [key, v.length] as const)
    c.sort((a, b) => Number(GREY.has(a[0])) - Number(GREY.has(b[0])) || b[1] - a[1])
    if (k === 'quarter') c.sort((a, b) => a[0].localeCompare(b[0]))
    return c.length > n ? c.slice(0, n - 1).map((x) => x[0]) : c.map((x) => x[0])
  }

  private layout(soft = false) {
    const o = this.o
    if (!o || !this.W || !this.nodes.length) return
    const { W, H } = this
    const N = this.nodes
    this.gLane.selectAll('*').remove()
    this.gAxis.selectAll('*').remove()

    if (o.layout === 'swim') {
      this.groups = []
      const keep = this.topN(o.group, W < 600 ? 7 : 10)
      const laneOf = (d: Node) => (keep.includes(d.p[o.group]) ? d.p[o.group] : 'Other')
      const names = [...keep]
      if (N.some((d) => laneOf(d) === 'Other')) names.push('Other')
      const top = 48
      const bot = 34
      const bh = (H - top - bot) / names.length
      const lx = W < 600 ? 96 : 220
      const x = scaleTime()
        .domain(extent(N, (d) => d.t0) as [Date, Date])
        .range([lx, W - 24])
        .nice()
      names.forEach((k, i) => {
        this.gLane
          .append('line')
          .attr('class', 'lane')
          .attr('x1', -1e4)
          .attr('x2', 1e4)
          .attr('y1', top + bh * i)
          .attr('y2', top + bh * i)
        this.gLane
          .append('text')
          .attr('class', 'lanelab')
          .datum(top + bh * i)
          .text(short(k).slice(0, W < 600 ? 12 : 32) + '  ' + N.filter((d) => laneOf(d) === k).length)
      })
      this.lanes = { names, x, bot }
      this.placeLanes()
      for (const d of N) {
        d.tx = x(d.t0)
        d.ty = top + bh * (names.indexOf(laneOf(d)) + 0.5)
      }
      this.sim
        .force('x', forceX<Node>((d) => d.tx!).strength(0.9))
        .force('y', forceY<Node>((d) => d.ty!).strength(0.12))
    } else {
      this.lanes = null
      const sub = o.sub === 'none' ? null : o.sub
      type Leaf = { k: string | null; nodes: Node[]; value: number }
      type Branch = { k: string; children: Leaf[] }
      const leaf = (k: string | null, nodes: Node[]): Leaf => ({
        k,
        nodes,
        value: sum(nodes, (d) => (d.r + 2.5) ** 2),
      })
      const root = {
        children: d3groups(N, (d) => d.p[o.group]).map(([k, v]): Branch => ({
          k,
          children: sub ? d3groups(v, (d) => d.p[sub]).map(([s, w]) => leaf(s, w)) : [leaf(null, v)],
        })),
      }
      const h = hierarchy<unknown>(root, (d) => (d as { children?: unknown[] }).children)
        .sum((d) => (d as Leaf).value || 0)
        .sort((a, b) => b.value! - a.value!)
      pack<unknown>()
        .size([W, H])
        .radius((d) => Math.sqrt(d.value!) * 1.18)
        .padding((d) => (d.depth === 0 ? 44 : sub ? 10 : 0))(h)
      const cx = W / 2
      const spread = Math.max(0, Math.min(1.1, W / H - 1))
      const kids = h.children ?? []
      this.groups = kids.map((c) => ({
        key: (c.data as Branch).k,
        nodes: c.leaves().flatMap((l) => (l.data as Leaf).nodes),
        subs: sub ? c.leaves().map((l) => ({ key: (l.data as Leaf).k!, nodes: (l.data as Leaf).nodes })) : [],
      }))
      kids.forEach((c) => {
        const dx = ((c as unknown as { x: number }).x - cx) * spread
        c.leaves().forEach((l) => {
          const p = l as unknown as { x: number; y: number }
          for (const d of (l.data as Leaf).nodes) {
            d.tx = p.x + dx
            d.ty = p.y
          }
        })
      })
      this.sim
        .force('x', forceX<Node>((d) => d.tx!).strength(0.16))
        .force('y', forceY<Node>((d) => d.ty!).strength(0.16))
    }
    ;(this.sim.force('collide') as ReturnType<typeof forceCollide<Node>>).radius((d) => d.r + 1.5)
    this.autoFit = true
    this.sim.alpha(soft ? 0.5 : 0.9)
    this.render()
    if (prefersReducedMotion()) this.settle()
    else this.sim.restart()
  }

  /** Run the simulation to rest synchronously and draw once (used instead of animating). */
  private settle() {
    this.sim.stop()
    this.sim.tick(Math.ceil(Math.log(this.sim.alphaMin()) / Math.log(1 - this.sim.alphaDecay())))
    this.tick()
    this.declutter()
    if (this.autoFit) this.fit(false)
  }

  // ---------- drawing ----------

  /** Zooming in grows dots by √k, so spacing outpaces size and labels get room. */
  private vr(d: Node) {
    return d.r / (this.ZT.k > 1 ? Math.sqrt(this.ZT.k) : 1)
  }

  private col(k: Dim, v: string) {
    return `var(--chart-${(this.o!.cats.slots[k]?.[v] ?? 7) + 1})`
  }

  private hullPath(ns: Node[], pad: number) {
    const pts: [number, number][] = []
    for (const d of ns) {
      const r = d.r + pad
      for (let a = 0; a < 10; a++)
        pts.push([d.x! + r * Math.cos((a * Math.PI) / 5), d.y! + r * Math.sin((a * Math.PI) / 5)])
    }
    const h = polygonHull(pts)
    return h ? (line().curve(curveCatmullRomClosed.alpha(0.7))(h) ?? '') : ''
  }

  private threads(): Thread[] {
    const out: Thread[] = []
    for (const c of this.o!.cats.values.campaign.filter((c) => !GREY.has(c))) {
      const m = this.nodes.filter((d) => d.v.campaign.includes(c)).sort((a, b) => +a.t0 - +b.t0)
      for (let i = 1; i < m.length; i++) out.push({ c, a: m[i - 1], b: m[i] })
    }
    return out
  }

  private simLinks(): Link[] {
    const seen = new Set<string>()
    const out: Link[] = []
    for (const a of this.nodes)
      for (const [bid, s] of a.near.slice(0, 2)) {
        const b = this.byId.get(bid)
        if (!b || s < 0.5) continue
        const k = a.id < b.id ? a.id + b.id : b.id + a.id
        if (seen.has(k)) continue
        seen.add(k)
        out.push({ a, b })
      }
    return out
  }

  private render() {
    const o = this.o
    if (!o) return
    const ON = o.visible
    const sel = o.sel ? (this.byId.get(o.sel) ?? null) : null
    const near = sel
      ? new Set([
          sel.id,
          ...sel.near.slice(0, 5).map(([b]) => b),
          ...this.nodes
            .filter((d) => d.v.campaign.some((c) => !GREY.has(c) && sel.v.campaign.includes(c)))
            .map((d) => d.id),
        ])
      : null
    const cls = (d: Node) => (!ON.has(d.id) ? 'dim' : near && !near.has(d.id) ? 'fade' : '')
    const narrow = this.W < 600

    // hulls + group labels
    const gs = this.gHull
      .selectAll<SVGGElement, Group>('g.g')
      .data(this.lanes ? [] : this.groups, (g) => g.key)
      .join((en) => {
        const g = en.append('g').attr('class', 'g')
        g.append('path').attr('class', 'hull1')
        g.append('path').attr('class', 'hull0')
        g.append('text').attr('class', 'glabel').attr('text-anchor', 'middle')
        return g
      })
    gs.select<SVGTextElement>('.glabel').each(function (g) {
      const t = select(this)
      t.selectAll('*').remove()
      t.text(null)
      t.append('tspan').text(short(g.key).slice(0, narrow ? 26 : 44) + ' ')
      t.append('tspan')
        .attr('class', 'n')
        .text(`${g.nodes.filter((d) => ON.has(d.id)).length}/${g.nodes.length}`)
    })
    gs.each(function (g) {
      select(this)
        .selectAll<SVGTextElement, Group['subs'][number]>('.slabel')
        .data(
          g.subs.filter((s) => s.nodes.length >= (narrow ? 8 : 4)),
          (s) => s.key,
        )
        .join('text')
        .attr('class', 'slabel')
        .attr('text-anchor', 'middle')
        .text((s) => `${short(s.key).slice(0, 24)} · ${s.nodes.length}`)
    })
    gs.select<SVGPathElement>('.hull0').style('stroke', (g) =>
      o.color === o.group && (o.cats.slots[o.group]?.[g.key] ?? 7) !== 7 ? this.col(o.group, g.key) : null,
    )

    // campaign threads
    this.gThr
      .selectAll<SVGPathElement, Thread>('path')
      .data(o.thread ? this.threads() : [])
      .join('path')
      .attr('class', (l) => {
        const on = ON.has(l.a.id) && ON.has(l.b.id)
        const hi = !!sel && sel.v.campaign.includes(l.c)
        return `thread${!on || (sel && !hi) ? ' dim' : ''}${hi ? ' hi' : ''}`
      })
      .style('stroke', (l) => this.col('campaign', l.c))

    // look-alike links
    this.gSim
      .selectAll<SVGLineElement, Link>('line')
      .data(o.simL || sel ? this.simLinks().filter((l) => (o.simL ? true : l.a === sel || l.b === sel)) : [])
      .join('line')
      .attr('class', (l) => `sim${sel && (l.a === sel || l.b === sel) ? ' hi' : ''}`)
      .style('opacity', (l) => (ON.has(l.a.id) && ON.has(l.b.id) ? null : 0.05))

    // nodes
    const tip = this.tip
    this.gNode
      .selectAll<SVGCircleElement, Node>('circle')
      .data(this.nodes, (d) => d.id)
      .join((en) =>
        en
          .append('circle')
          .attr('cx', this.W / 2)
          .attr('cy', this.H / 2)
          .attr('r', 0)
          .attr('tabindex', 0)
          .attr('role', 'button')
          .on('mousemove', (e: MouseEvent, d) => this.showTip(e, d))
          .on('mouseleave', () => (tip.style.opacity = '0'))
          .on('click', (e: MouseEvent, d) => {
            e.stopPropagation()
            this.cb.onSelect(d.id)
          })
          .on('keydown', (e: KeyboardEvent, d) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              this.cb.onSelect(d.id)
            }
          }),
      )
      .attr(
        'class',
        (d) =>
          `node ${cls(d)}${d.overview ? ' ov' : ''}${o.size === 'reach' && !d.reach ? ' hollow' : ''}${sel === d ? ' sel' : ''}`,
      )
      .style('fill', (d) => this.col(o.color, d.p[o.color]))
      .style('stroke', (d) => (o.size === 'reach' && !d.reach ? this.col(o.color, d.p[o.color]) : null))
      .attr('aria-label', (d) => d.name)
      .attr('r', (d) => this.vr(d))

    // selection halo
    this.gHalo
      .selectAll<SVGCircleElement, Node>('circle')
      .data(sel ? [sel] : [], (d) => d.id)
      .join((en) => {
        const c = en.append('circle').attr('class', 'halo')
        c.append('animate')
          .attr('attributeName', 'r')
          .attr('values', '12;26;12')
          .attr('dur', '2.4s')
          .attr('repeatCount', 'indefinite')
        c.append('animate')
          .attr('attributeName', 'stroke-opacity')
          .attr('values', '.6;0;.6')
          .attr('dur', '2.4s')
          .attr('repeatCount', 'indefinite')
        return c
      })

    this.renderLabels()
    this.tick()
    this.declutter()
  }

  private renderLabels() {
    const o = this.o
    if (!o) return
    const sel = o.sel ? (this.byId.get(o.sel) ?? null) : null
    const k = this.ZT.k
    // More room on screen when zoomed in, so offer more candidates; declutter keeps those that fit.
    const n = (this.W < 600 ? 4 : 10) * (k < 1.3 ? 1 : k < 2 ? 3 : k < 3.5 ? 8 : 99)
    const lab = sel
      ? [sel, ...sel.near.slice(0, 3).flatMap(([b]) => this.byId.get(b) ?? [])]
      : o.labels
        ? this.nodes
            .filter((d) => o.visible.has(d.id))
            .sort((a, b) => b.reports.length - a.reports.length || (b.reach || 0) - (a.reach || 0))
            .slice(0, n)
        : []
    this.gLab
      .selectAll<SVGTextElement, Node>('text')
      .data(lab, (d) => d.id)
      .join('text')
      .attr('class', 'nlabel')
      .text((d) => short(d.name).slice(0, 40))
    this.placeLabels(true)
  }

  private placeLabels(fromTick = false) {
    const k = this.ZT.k
    const flip = (d: Node) => this.ZT.applyX(d.x!) > this.W - 230
    this.gLab
      .selectAll<SVGTextElement, Node>('text')
      .attr('text-anchor', (d) => (flip(d) ? 'end' : 'start'))
      .attr('x', (d) => (flip(d) ? d.x! - this.vr(d) - 5 / k : d.x! + this.vr(d) + 5 / k))
      .attr('y', (d) => d.y! + 4 / k)
    if (!fromTick && !this.lanes)
      this.gHull.selectAll<SVGGElement, Group>('g.g').each(function (g) {
        const s = select(this)
        s.select('.glabel').attr('y', min(g.nodes, (d) => d.y! - d.r)! - 20 - 7 / k)
        s.selectAll<SVGTextElement, Group['subs'][number]>('.slabel').attr(
          'y',
          (x) => max(x.nodes, (d) => d.y! + d.r)! + 3 + 10 / k,
        )
      })
  }

  private placeLanes() {
    const L = this.lanes
    if (!L) return
    const k = this.ZT.k
    this.gLane
      .selectAll<SVGTextElement, number>('.lanelab')
      .attr('x', this.ZT.invertX(12))
      .attr('y', (t) => t + 16 / k)
    this.gAxis.attr('transform', `translate(0,${this.H - L.bot + 4})`).call(
      axisBottom(this.ZT.rescaleX(L.x))
        .ticks(this.W < 600 ? 4 : 9)
        .tickFormat((d) => fAxis(d as Date))
        .tickSizeOuter(0),
    )
  }

  private tick() {
    this.tickN++
    if (this.tickN % 12 === 0) this.declutter()
    const zk = this.ZT.k
    if (!this.lanes && (this.tickN % 2 === 0 || this.sim.alpha() < 0.05)) {
      this.gHull.selectAll<SVGGElement, Group>('g.g').each((g, i, els) => {
        const s = select(els[i])
        s.select('.hull0').attr('d', this.hullPath(g.nodes, 9))
        s.select('.hull1').attr('d', this.hullPath(g.nodes, 20))
        s.select('.glabel')
          .attr(
            'x',
            mean(g.nodes, (d) => d.x!)!,
          )
          .attr('y', min(g.nodes, (d) => d.y! - d.r)! - 20 - 7 / zk)
        s.selectAll<SVGTextElement, Group['subs'][number]>('.slabel')
          .attr('x', (x) => mean(x.nodes, (d) => d.x!)!)
          .attr('y', (x) => max(x.nodes, (d) => d.y! + d.r)! + 3 + 10 / zk)
      })
    }
    this.gNode
      .selectAll<SVGCircleElement, Node>('circle')
      .attr('cx', (d) => d.x!)
      .attr('cy', (d) => d.y!)
    this.gHalo
      .selectAll<SVGCircleElement, Node>('circle')
      .attr('cx', (d) => d.x!)
      .attr('cy', (d) => d.y!)
    this.gThr.selectAll<SVGPathElement, Thread>('path').attr('d', (l) => {
      const { a, b } = l
      const mx = (a.x! + b.x!) / 2
      const my = (a.y! + b.y!) / 2
      const dx = b.x! - a.x!
      const dy = b.y! - a.y!
      return `M${a.x},${a.y}Q${mx - dy * 0.18},${my + dx * 0.18} ${b.x},${b.y}`
    })
    this.gSim
      .selectAll<SVGLineElement, Link>('line')
      .attr('x1', (l) => l.a.x!)
      .attr('y1', (l) => l.a.y!)
      .attr('x2', (l) => l.b.x!)
      .attr('y2', (l) => l.b.y!)
    this.placeLabels(true)
  }

  /** Hide labels that overlap a higher-priority one (group > node > sub-group). */
  private declutter() {
    const items: SVGGraphicsElement[] = []
    this.gHull.selectAll<SVGGraphicsElement, unknown>('.glabel').each(function () {
      items.push(this)
    })
    this.gLab.selectAll<SVGGraphicsElement, unknown>('text').each(function () {
      items.push(this)
    })
    this.gHull.selectAll<SVGGraphicsElement, unknown>('.slabel').each(function () {
      items.push(this)
    })
    const placed: DOMRect[] = []
    for (const el of items) {
      let b: DOMRect
      try {
        b = el.getBBox()
      } catch {
        continue
      }
      if (!b.width) {
        el.style.opacity = '0'
        continue
      }
      const hit = placed.some(
        (p) =>
          b.x < p.x + p.width + 2 && b.x + b.width + 2 > p.x && b.y < p.y + p.height && b.y + b.height > p.y,
      )
      el.style.opacity = hit ? '0' : ''
      if (!hit) placed.push(b)
    }
  }

  private showTip(e: MouseEvent, d: Node) {
    const stage = this.tip.parentElement!.getBoundingClientRect()
    const dates = fmtDate(d.t0) + (d.last !== d.first ? ' → ' + fmtDate(d.t1) : '')
    this.tip.innerHTML =
      `<div class="font-medium text-[13px] leading-snug mb-0.5">${esc(short(d.name))}</div>` +
      `<div class="text-muted-foreground">${dates}</div>` +
      `<div class="mt-1">${esc(d.p.actor)} · ${esc(d.v.eco.join(', '))}</div>` +
      `<div class="text-muted-foreground">${plural(d.reports.length, 'report')} · ${esc(d.vendors.join(', '))}</div>` +
      `<div class="text-muted-foreground">${esc(DIMS[this.o!.color])}: ${esc(short(d.p[this.o!.color]))}</div>`
    let x = e.clientX - stage.left + 14
    let y = e.clientY - stage.top + 14
    if (x > stage.width - 310) x -= 320
    if (y > stage.height - 130) y -= 140
    this.tip.style.left = x + 'px'
    this.tip.style.top = y + 'px'
    this.tip.style.opacity = '1'
  }
}
