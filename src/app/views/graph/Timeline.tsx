import { max } from 'd3-array'
import { axisBottom, axisLeft } from 'd3-axis'
import { brushX, type BrushBehavior } from 'd3-brush'
import { scaleLinear, scaleTime, type ScaleTime } from 'd3-scale'
import { select } from 'd3-selection'
import { stack } from 'd3-shape'
import { timeMonth, timeMonths } from 'd3-time'
import { timeFormat } from 'd3-time-format'
import { useEffect, useRef, useState } from 'react'
import { SpanToggle } from '../../components/SpanToggle'
import { fmtDate, isoDate, parseDate } from '../../lib/format'
import { chartWindow } from '../../lib/span'
import { useAtlas, useVisible } from '../../store'

const fAxis = timeFormat("%b '%y")
const M = { l: 34, r: 12, t: 20, b: 20 }
const HINT = 'Incidents per month · drag to filter time'

/** Months between axis ticks: the smallest of 1/2/3/6/12/24 that leaves ~80px per label. */
const tickStep = (nMonths: number, width: number) =>
  [1, 2, 3, 6, 12, 24].find((s) => nMonths / s <= width / 80) ?? 24

/** Stacked monthly bars (coloured by "Colour by") with a brush that sets the time filter. */

export function Timeline() {
  const ref = useRef<SVGSVGElement>(null)
  const nodes = useAtlas((s) => s.nodes)
  const cats = useAtlas((s) => s.cats)
  const color = useAtlas((s) => s.graph.color)
  const range = useAtlas((s) => s.range)
  const setRange = useAtlas((s) => s.setRange)
  const span = useAtlas((s) => s.span)
  const { ids } = useVisible()
  const [size, setSize] = useState({ w: 0, h: 0 })
  const brushRef = useRef<BrushBehavior<unknown> | null>(null)
  const xRef = useRef<ScaleTime<number, number> | null>(null)

  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // draw bars
  useEffect(() => {
    const el = ref.current
    const { w, h } = size
    if (!el || !w || !nodes.length) return
    const svg = select(el)
    const [from, to] = chartWindow(nodes, span, useAtlas.getState().range)!
    const months = timeMonths(from, timeMonth.offset(to, 1))
    const x = scaleTime()
      .domain([months[0], timeMonth.offset(months.at(-1)!, 1)])
      .range([M.l, w - M.r])
    xRef.current = x
    const slotOf = (v: string) => cats.slots[color]?.[v] ?? 7
    const slots = [...new Set(cats.values[color].map(slotOf))].sort((a, b) => a - b)
    const idx = new Map(months.map((m, i) => [+m, i]))
    const rows = months.map((mo) => {
      const o: Record<string, number> & { mo: number } = { mo: +mo } as never
      for (const s of slots) o[s] = 0
      return o
    })
    const totals = months.map(() => 0)
    for (const d of nodes) {
      const i = idx.get(+timeMonth.floor(d.t0))
      if (i === undefined) continue
      totals[i]++
      if (ids.has(d.id)) rows[i][slotOf(d.p[color])]++
    }
    const st = stack<Record<string, number>>().keys(slots.map(String))(rows)
    const y = scaleLinear()
      .domain([0, Math.max(4, max(totals)!)])
      .range([h - M.b, M.t])
      .nice()
    const bw = Math.max(2, (w - M.l - M.r) / months.length - 3)

    let g = svg.select<SVGGElement>('g.bars')
    if (g.empty()) {
      svg.append('g').attr('class', 'd3-axis y')
      g = svg.append('g').attr('class', 'bars')
      svg.append('g').attr('class', 'd3-axis x')
      svg.append('g').attr('class', 'd3-brush')
    }
    g.selectAll<SVGGElement, (typeof st)[number]>('g')
      .data(st, (s) => s.key)
      .join('g')
      .style('fill', (s) => `var(--chart-${+s.key + 1})`)
      .selectAll('rect')
      .data((s) => s)
      .join('rect')
      .attr('x', (d) => x(new Date(d.data.mo)) + 1.5)
      .attr('width', bw)
      .attr('y', (d) => y(d[1]))
      .attr('height', (d) => Math.max(0, y(d[0]) - y(d[1]) - (d[1] > d[0] ? 1 : 0)))
      .attr('rx', 1.5)
    svg
      .select<SVGGElement>('.d3-axis.x')
      .attr('transform', `translate(0,${h - M.b})`)
      .call(
        axisBottom(x)
          .ticks(timeMonth.every(tickStep(months.length, w - M.l - M.r))!)
          .tickFormat((d) => fAxis(d as Date))
          .tickSizeOuter(0),
      )
    svg
      .select<SVGGElement>('.d3-axis.y')
      .attr('transform', `translate(${M.l},0)`)
      .call(
        axisLeft(y)
          .ticks(3)
          .tickSize(-(w - M.l - M.r)),
      )
      .call((a) => a.select('.domain').remove())
      .call((a) => a.selectAll('line').attr('stroke-opacity', 0.35))

    // brush
    if (!brushRef.current) {
      brushRef.current = brushX().on('end', (e) => {
        if (!e.sourceEvent) return
        const sx = xRef.current!
        const s = e.selection as [number, number] | null
        setRange(s ? [isoDate(sx.invert(s[0])), isoDate(sx.invert(s[1]))] : null)
      })
    }
    const brush = brushRef.current.extent([
      [M.l, 14],
      [w - M.r, h - M.b],
    ])
    const bg = svg.select<SVGGElement>('.d3-brush').call(brush)
    const r = useAtlas.getState().range
    bg.call(brush.move, r ? [x(parseDate(r[0])), x(parseDate(r[1]))] : null)
  }, [size, nodes, cats, color, ids, setRange, span])

  // keep the brush in sync when the range is cleared elsewhere (pill, Clear all)
  useEffect(() => {
    const el = ref.current
    const x = xRef.current
    if (!el || !x || !brushRef.current) return
    select(el)
      .select<SVGGElement>('.d3-brush')
      .call(brushRef.current.move, range ? [x(parseDate(range[0])), x(parseDate(range[1]))] : null)
  }, [range])

  const win = chartWindow(nodes, span, range)
  const hidden = win ? nodes.filter((d) => ids.has(d.id) && d.t0 < win[0]).length : 0

  return (
    <div className="relative h-[92px] border-t bg-card px-1">
      <SpanToggle hidden={hidden} className="absolute top-1 right-3 z-10" />
      <span className="pointer-events-none absolute top-1 left-3 text-[11.5px] text-muted-foreground">
        {range ? `${fmtDate(range[0])} – ${fmtDate(range[1])}` : HINT}
      </span>
      <svg
        ref={ref}
        className="h-full w-full"
        role="img"
        aria-label="Incidents per month; drag to filter by time"
      />
    </div>
  )
}
