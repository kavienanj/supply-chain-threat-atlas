import { cn } from '@/lib/utils'
import { RECENT_MONTHS } from '../lib/span'
import { useAtlas } from '../store'

/** "Last 2 yrs / All time" switch for the monthly charts (graph timeline, analytics volume). */
export function SpanToggle({ hidden = 0, className }: { hidden?: number; className?: string }) {
  const span = useAtlas((s) => s.span)
  const setSpan = useAtlas((s) => s.setSpan)
  return (
    <div className={cn('flex items-center gap-2 text-[11px]', className)}>
      {span === 'recent' && hidden > 0 && (
        <span className="text-muted-foreground">
          {hidden} earlier {hidden === 1 ? 'incident' : 'incidents'} not charted
        </span>
      )}
      <div
        role="group"
        aria-label="Chart time span"
        className="inline-flex rounded-md border bg-background p-0.5"
      >
        {(['recent', 'all'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={span === v}
            onClick={() => setSpan(v)}
            className={cn(
              'rounded px-1.5 py-px text-muted-foreground transition-colors hover:text-foreground',
              span === v && 'bg-primary/15 text-foreground',
            )}
          >
            {v === 'recent' ? `Last ${RECENT_MONTHS / 12} yrs` : 'All time'}
          </button>
        ))}
      </div>
    </div>
  )
}
