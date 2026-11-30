import { XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DIM_KEYS, DIMS, short } from '@/core/lite'
import { fmtDate } from '../lib/format'
import { useAtlas, useVisible } from '../store'

function Pill({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  return (
    <Badge
      variant="secondary"
      className="h-6 gap-1 rounded-full border border-border pr-1 pl-2.5 text-xs font-normal"
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-56 truncate">{value}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="ml-0.5 rounded-full p-0.5 hover:bg-background"
      >
        <XIcon className="size-3" />
      </button>
    </Badge>
  )
}

/** Active search / filters / time range as removable pills, with match count. */
export function FilterPills() {
  const { q, f, range, nodes, setQ, toggleFilter, setRange, clearFilters } = useAtlas()
  const { list, filtered } = useVisible()
  if (!filtered) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b bg-card px-3 py-1.5">
      <span className="num mr-1 text-xs text-muted-foreground">
        {list.length}/{nodes.length}
      </span>
      {q && <Pill label="Search" value={q} onRemove={() => setQ('')} />}
      {DIM_KEYS.flatMap((k) =>
        f[k].map((v) => (
          <Pill key={k + v} label={DIMS[k]} value={short(v)} onRemove={() => toggleFilter(k, v)} />
        )),
      )}
      {range && (
        <Pill
          label="Time"
          value={`${fmtDate(range[0])} – ${fmtDate(range[1])}`}
          onRemove={() => setRange(null)}
        />
      )}
      <Button variant="link" size="xs" onClick={clearFilters} className="text-xs">
        Clear all
      </Button>
    </div>
  )
}
