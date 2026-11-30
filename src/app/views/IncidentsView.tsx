import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { useMemo, useRef } from 'react'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { short } from '@/core/lite'
import { colorOf, useAtlas, useVisible } from '../store'
import type { Node, SortKey } from '../types'

const KEY: Record<SortKey, (d: Node) => string | number> = {
  date: (d) => d.first,
  name: (d) => short(d.name).toLowerCase(),
  campaign: (d) => d.p.campaign,
  actor: (d) => d.p.actor,
  entry: (d) => d.p.entry,
  reports: (d) => d.reports.length,
}
const COLS: { k: SortKey | null; label: string; className?: string }[] = [
  { k: 'date', label: 'First seen', className: 'w-[104px]' },
  { k: 'name', label: 'Incident' },
  { k: 'campaign', label: 'Campaign', className: 'w-[200px] max-lg:hidden' },
  { k: 'actor', label: 'Actor type', className: 'w-[180px] max-md:hidden' },
  { k: 'entry', label: 'Initial access', className: 'w-[200px] max-xl:hidden' },
  { k: null, label: 'Ecosystems', className: 'w-[160px] max-sm:hidden' },
  { k: 'reports', label: 'Reports', className: 'w-[76px] text-right' },
]
const ROW_H = 41

/** Sortable incident register; rows are virtualised so it stays fast with thousands of incidents. */
export default function IncidentsView() {
  const nodes = useAtlas((s) => s.nodes)
  const cats = useAtlas((s) => s.cats)
  const [k, dir] = useAtlas((s) => s.sort)
  const setSort = useAtlas((s) => s.setSort)
  const { list } = useVisible()
  const scrollRef = useRef<HTMLDivElement>(null)

  const rows = useMemo(() => {
    const key = KEY[k]
    return [...list].sort((a, b) => {
      const x = key(a)
      const y = key(b)
      return (x < y ? -1 : x > y ? 1 : 0) * dir
    })
  }, [list, k, dir])

  const v = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
  })
  const items = v.getVirtualItems()
  const padTop = items[0]?.start ?? 0
  const padBot = items.length ? v.getTotalSize() - items.at(-1)!.end : 0

  const open = (d: Node) => useAtlas.setState({ view: 'graph', sel: d.id })

  return (
    <div className="mx-auto flex h-full max-w-[1240px] flex-col p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Incident register</h1>
      <p className="mb-3 text-sm text-muted-foreground">
        {rows.length} of {nodes.length} incidents match the current filters. Select a row to open it on the
        graph.
      </p>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto rounded-xl border bg-card">
        <table className="w-full table-fixed caption-bottom text-sm">
          <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_var(--border)]">
            <TableRow>
              {COLS.map((c) => (
                <TableHead
                  key={c.label}
                  className={c.className}
                  aria-sort={c.k === k ? (dir > 0 ? 'ascending' : 'descending') : undefined}
                >
                  {c.k ? (
                    <button
                      type="button"
                      onClick={() => setSort(c.k!)}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      {c.label}
                      {c.k === k &&
                        (dir > 0 ? <ArrowUpIcon className="size-3" /> : <ArrowDownIcon className="size-3" />)}
                    </button>
                  ) : (
                    c.label
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {padTop > 0 && <tr style={{ height: padTop }} />}
            {items.map((it) => {
              const d = rows[it.index]
              return (
                <TableRow
                  key={d.id}
                  data-index={it.index}
                  tabIndex={0}
                  onClick={() => open(d)}
                  onKeyDown={(e) => e.key === 'Enter' && open(d)}
                  className="cursor-pointer"
                  style={{ height: ROW_H }}
                >
                  <TableCell className="num text-xs">{d.first}</TableCell>
                  <TableCell className="truncate font-medium" title={d.name}>
                    <span
                      className="mr-2 inline-block size-2 rounded-full"
                      style={{ background: colorOf(cats, 'campaign', d.p.campaign) }}
                    />
                    {short(d.name)}
                  </TableCell>
                  <TableCell className="truncate max-lg:hidden">{short(d.p.campaign)}</TableCell>
                  <TableCell className="truncate max-md:hidden">{d.p.actor}</TableCell>
                  <TableCell className="truncate max-xl:hidden">{d.p.entry}</TableCell>
                  <TableCell className="truncate text-muted-foreground max-sm:hidden">
                    {d.v.eco.join(', ')}
                  </TableCell>
                  <TableCell className="num text-right">{d.reports.length}</TableCell>
                </TableRow>
              )
            })}
            {padBot > 0 && <tr style={{ height: padBot }} />}
          </TableBody>
        </table>
      </div>
    </div>
  )
}
