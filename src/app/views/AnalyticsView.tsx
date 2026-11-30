import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { DIMS, GREY, short, type Dim } from '@/core/lite'
import { SpanToggle } from '../components/SpanToggle'
import { fmtMonth, isoDate } from '../lib/format'
import { chartWindow } from '../lib/span'
import { colorOf, useAtlas, useVisible } from '../store'
import type { Node } from '../types'

function BarList({ k, list }: { k: Dim; list: Node[] }) {
  const values = useAtlas((s) => s.cats.values[k])
  const f = useAtlas((s) => s.f[k])
  const toggle = useAtlas((s) => s.toggleFilter)
  const rows = values
    .map((v) => [v, list.filter((d) => d.v[k].includes(v)).length] as const)
    .sort((a, b) => b[1] - a[1])
  const mx = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <div className="space-y-1">
      {rows.map(([v, n]) => (
        <button
          key={v}
          type="button"
          aria-pressed={f.includes(v)}
          onClick={() => toggle(k, v)}
          title={`Filter by ${DIMS[k]}: ${v}`}
          className="group grid w-full grid-cols-[minmax(0,1fr)_40px] items-center gap-2 text-left text-[13px]"
        >
          <span className="relative h-7 overflow-hidden rounded-md bg-muted group-aria-pressed:ring-2 group-aria-pressed:ring-primary">
            <span
              className="absolute inset-y-0 left-0 rounded-md bg-heat-2/70 transition-[width]"
              style={{ width: `${(n / mx) * 100}%` }}
            />
            <span className="relative block truncate px-2 leading-7">{short(v)}</span>
          </span>
          <span className="num text-right text-xs text-muted-foreground">{n}</span>
        </button>
      ))}
    </div>
  )
}

function Heatmap({ list }: { list: Node[] }) {
  const cats = useAtlas((s) => s.cats)
  const setFilters = useAtlas((s) => s.setFilters)
  const f = useAtlas((s) => s.f)
  const techs = cats.values.tech.filter((t) => !GREY.has(t))
  const ecos = cats.values.eco.slice(0, 9)
  const cnt = (t: string, e: string) => list.filter((d) => d.v.tech.includes(t) && d.v.eco.includes(e)).length
  const grid = techs.map((t) => ecos.map((e) => cnt(t, e)))
  const mx = Math.max(1, ...grid.flat())
  const shade = (n: number) =>
    n === 0
      ? 'bg-background text-muted-foreground/50'
      : n / mx < 0.2
        ? 'bg-heat-1 text-foreground'
        : n / mx < 0.45
          ? 'bg-heat-2 text-white'
          : n / mx < 0.75
            ? 'bg-heat-3 text-white'
            : 'bg-heat-4 text-background'
  return (
    <div className="overflow-x-auto">
      <div
        className="grid min-w-[680px] gap-0.5 text-xs"
        style={{ gridTemplateColumns: `minmax(170px,1.6fr) repeat(${ecos.length}, minmax(54px,1fr))` }}
      >
        <div />
        {ecos.map((e) => (
          <div key={e} className="flex items-end p-1 text-[11.5px] leading-tight text-muted-foreground">
            {e}
          </div>
        ))}
        {techs.map((t, i) => (
          <div key={t} className="contents">
            <div className="truncate px-1.5 py-1 leading-7" title={t}>
              {t}
            </div>
            {ecos.map((e, j) => (
              <button
                key={e}
                type="button"
                title={`${grid[i][j]} incident(s): ${t} in ${e}`}
                onClick={() =>
                  setFilters({ tech: [...new Set([...f.tech, t])], eco: [...new Set([...f.eco, e])] })
                }
                className={cn(
                  'num min-h-7 rounded-sm text-[11.5px] hover:ring-2 hover:ring-ring',
                  shade(grid[i][j]),
                )}
              >
                {grid[i][j] || ''}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function Volume({ list }: { list: Node[] }) {
  const nodes = useAtlas((s) => s.nodes)
  const span = useAtlas((s) => s.span)
  const range = useAtlas((s) => s.range)
  const cats = useAtlas((s) => s.cats)
  const k = useAtlas((s) => s.graph.color)
  const { data, config, slots, hidden } = useMemo(() => {
    const buckets = new Map<number, string[]>()
    for (const v of cats.values[k]) {
      const s = cats.slots[k][v] ?? 7
      if (!buckets.has(s)) buckets.set(s, [])
      buckets.get(s)!.push(v)
    }
    const slots = [...buckets.keys()].sort((a, b) => a - b)
    const config: ChartConfig = Object.fromEntries(
      slots.map((s) => {
        const vs = buckets.get(s)!
        return [
          `s${s}`,
          { label: vs.length === 1 ? short(vs[0]) : `Other (${vs.length})`, color: `var(--chart-${s + 1})` },
        ]
      }),
    )
    const months = new Map<string, Record<string, number | string>>()
    const win = chartWindow(nodes, span, range)
    const first = win ? isoDate(win[0]).slice(0, 7) : ''
    const last = win ? isoDate(win[1]).slice(0, 7) : ''
    for (let m = first; m && m <= last;) {
      months.set(m, Object.fromEntries([['month', m], ...slots.map((s) => [`s${s}`, 0])]))
      const [y, mo] = m.split('-').map(Number)
      m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`
    }
    for (const d of list) {
      const row = months.get(d.first.slice(0, 7))
      if (row) row[`s${cats.slots[k][d.p[k]] ?? 7}`] = (row[`s${cats.slots[k][d.p[k]] ?? 7}`] as number) + 1
    }
    const hidden = list.filter((d) => d.first.slice(0, 7) < first).length
    return { data: [...months.values()], config, slots, hidden }
  }, [nodes, list, cats, k, span, range])

  return (
    <>
      <SpanToggle hidden={hidden} className="mb-1 justify-end" />
      <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
        <BarChart data={data} margin={{ left: -18, right: 4, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            tickFormatter={(m: string) => fmtMonth(m + '-01')}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(m) => fmtMonth(String(m) + '-01')}
                hideIndicator={false}
              />
            }
          />
          {slots.map((s, i) => (
            <Bar
              key={s}
              dataKey={`s${s}`}
              stackId="a"
              fill={`var(--color-s${s})`}
              radius={i === slots.length - 1 ? [3, 3, 0, 0] : 0}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-xs">
        {slots.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-full" style={{ background: `var(--chart-${s + 1})` }} />
            {config[`s${s}`].label}
          </span>
        ))}
      </div>
    </>
  )
}

function Campaigns({ list }: { list: Node[] }) {
  const cats = useAtlas((s) => s.cats)
  const setFilters = useAtlas((s) => s.setFilters)
  const setView = useAtlas((s) => s.setView)
  const rows = cats.values.campaign
    .filter((c) => !GREY.has(c))
    .flatMap((c) => {
      const m = list.filter((d) => d.v.campaign.includes(c))
      if (!m.length) return []
      const tc = new Map<string, number>()
      for (const t of m.flatMap((d) => d.v.tech)) if (!GREY.has(t)) tc.set(t, (tc.get(t) ?? 0) + 1)
      const sig = [...tc].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
      return [
        {
          c,
          n: m.length,
          reports: m.reduce((s, d) => s + d.reports.length, 0),
          first: m.reduce((a, d) => (d.first < a ? d.first : a), m[0].first),
          last: m.reduce((a, d) => (d.last > a ? d.last : a), m[0].last),
          eco: [...new Set(m.flatMap((d) => d.v.eco))].slice(0, 5).join(', '),
          sig,
        },
      ]
    })
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Campaign</TableHead>
          <TableHead className="text-right">Incidents</TableHead>
          <TableHead className="text-right">Reports</TableHead>
          <TableHead>First seen</TableHead>
          <TableHead>Last seen</TableHead>
          <TableHead>Ecosystems</TableHead>
          <TableHead>Signature technique</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={7} className="text-muted-foreground">
              No named campaigns in the current view
            </TableCell>
          </TableRow>
        )}
        {rows.map((r) => (
          <TableRow
            key={r.c}
            className="cursor-pointer"
            onClick={() => {
              setFilters({ campaign: [r.c] })
              setView('graph')
            }}
          >
            <TableCell className="font-medium">
              <span
                className="mr-2 inline-block size-2 rounded-full"
                style={{ background: colorOf(cats, 'campaign', r.c) }}
              />
              {r.c}
            </TableCell>
            <TableCell className="num text-right">{r.n}</TableCell>
            <TableCell className="num text-right">{r.reports}</TableCell>
            <TableCell className="num">{r.first}</TableCell>
            <TableCell className="num">{r.last}</TableCell>
            <TableCell className="max-w-56 truncate">{r.eco}</TableCell>
            <TableCell>{r.sig}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Kpi({ value, label }: { value: string | number; label: string }) {
  return (
    <Card size="sm" className="gap-1">
      <CardContent>
        <div className="num text-2xl font-medium tracking-tight">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  )
}

export default function AnalyticsView() {
  const nodes = useAtlas((s) => s.nodes)
  const color = useAtlas((s) => s.graph.color)
  const { list, filtered } = useVisible()
  const pct = (fn: (d: Node) => boolean) =>
    list.length ? Math.round((list.filter(fn).length / list.length) * 100) + '%' : '–'
  const campaigns = new Set(list.flatMap((d) => d.v.campaign).filter((c) => !GREY.has(c))).size

  const card = (title: string, sub: string, body: React.ReactNode, wide = false) => (
    <Card className={cn(wide && 'lg:col-span-2')}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{sub}</CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  )

  return (
    <div className="mx-auto max-w-[1240px] space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-semibold">
          Analytics · {filtered ? `${list.length} of ${nodes.length}` : `all ${nodes.length}`} incidents
        </h1>
        <p className="text-sm text-muted-foreground">
          Every panel follows the filters and search above. Click a bar or cell to add it as a filter.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi value={list.length} label="Incidents" />
        <Kpi value={list.reduce((s, d) => s + d.reports.length, 0)} label="Vendor reports" />
        <Kpi value={campaigns} label="Named campaigns" />
        <Kpi
          value={pct((d) => d.v.impact.includes('Credential & secret theft'))}
          label="Steal credentials or secrets"
        />
        <Kpi value={pct((d) => d.v.eco.includes('npm'))} label="Involve npm" />
        <Kpi value={pct((d) => d.p.actor === 'Unattributed')} label="Unattributed" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {card(
          'Incident volume by month',
          `Stacked by ${DIMS[color].toLowerCase()} (change "Colour by" on the Graph tab). Counted by month first reported.`,
          <Volume list={list} />,
          true,
        )}
        {card(
          'Technique × ecosystem',
          'Number of incidents using each technique in each ecosystem. Darker means more.',
          <Heatmap list={list} />,
          true,
        )}
        {card('Threat actor type', 'As attributed in the reporting', <BarList k="actor" list={list} />)}
        {card('Initial access', 'How the attacker got in, first match', <BarList k="entry" list={list} />)}
        {card('Target surface', 'Where the payload runs or who it hurts', <BarList k="target" list={list} />)}
        {card('Impact', 'An incident can carry several', <BarList k="impact" list={list} />)}
        {card(
          'Campaigns',
          'Named operators or malware lineages; click a row to see it on the graph',
          <Campaigns list={list} />,
          true,
        )}
      </div>
    </div>
  )
}
