import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { DIMS, short } from '@/core/lite'
import { useAtlas, useVisible } from '../../store'

/** Colour legend: one row per colour slot (long tail grouped as "Other"); click to filter. */
export function Legend() {
  const nodes = useAtlas((s) => s.nodes)
  const cats = useAtlas((s) => s.cats)
  const k = useAtlas((s) => s.graph.color)
  const f = useAtlas((s) => s.f[k])
  const open = useAtlas((s) => s.legendOpen)
  const set = useAtlas((s) => s.set)
  const toggleGroup = useAtlas((s) => s.toggleFilterGroup)
  const { ids } = useVisible()

  const items = useMemo(() => {
    const buckets = new Map<number, string[]>()
    for (const v of cats.values[k]) {
      const s = cats.slots[k][v] ?? 7
      if (!buckets.has(s)) buckets.set(s, [])
      buckets.get(s)!.push(v)
    }
    return [...buckets]
      .sort((a, b) => a[0] - b[0])
      .map(([slot, vs]) => {
        const tot = nodes.filter((d) => vs.includes(d.p[k]))
        return { slot, vs, total: tot.length, n: tot.filter((d) => ids.has(d.id)).length }
      })
      .filter((x) => x.total)
  }, [nodes, cats, k, ids])

  return (
    <div className="absolute bottom-2.5 left-3 z-10 max-w-[280px] rounded-lg border bg-card/90 px-2.5 py-2 shadow-sm backdrop-blur">
      <button
        type="button"
        onClick={() => set({ legendOpen: !open })}
        className="flex w-full items-center justify-between gap-3 text-[11.5px] font-semibold text-muted-foreground"
        aria-expanded={open}
      >
        <span>Colour · {DIMS[k]}</span>
        {open ? <ChevronDownIcon className="size-3.5" /> : <ChevronUpIcon className="size-3.5" />}
      </button>
      {open && (
        <div className="mt-1 flex max-h-[42vh] flex-col overflow-y-auto">
          {items.map(({ slot, vs, n }) => {
            const off = f.length > 0 && !vs.some((v) => f.includes(v))
            return (
              <button
                key={slot}
                type="button"
                title={vs.join(', ')}
                onClick={() => toggleGroup(k, vs)}
                className={cn(
                  'grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2 rounded px-1 py-[3px] text-left text-[12.5px] hover:bg-accent',
                  off && 'opacity-35',
                )}
              >
                <i className="size-2.5 rounded-full" style={{ background: `var(--chart-${slot + 1})` }} />
                <span className="truncate">{vs.length === 1 ? short(vs[0]) : `Other (${vs.length})`}</span>
                <span className="num text-[11px] text-muted-foreground">{n}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
