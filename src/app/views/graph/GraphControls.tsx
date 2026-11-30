import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DIM_KEYS, DIMS, type Dim } from '@/core/lite'
import { FacetPanel } from '../../components/FacetPanel'
import { useAtlas } from '../../store'
import type { GraphOptions, Layout, SizeBy } from '../../types'

const SIZE_LABELS: Record<SizeBy, string> = {
  reports: 'Vendor reports',
  reach: 'Reported reach (log)',
  tech: 'Techniques used',
  flat: 'Uniform',
}

function DimSelect({
  id,
  label,
  value,
  onChange,
  none,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  none?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {none && <SelectItem value="none">Nothing</SelectItem>}
          {DIM_KEYS.map((k) => (
            <SelectItem key={k} value={k}>
              {DIMS[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function Toggle({
  id,
  label,
  checked,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <Label htmlFor={id} className="text-[13px] font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

/** Layout, encoding, link and filter controls for the graph. */
export function GraphControls() {
  const g = useAtlas((s) => s.graph)
  const setGraph = useAtlas((s) => s.setGraph)
  const clearFilters = useAtlas((s) => s.clearFilters)
  const set =
    <K extends keyof GraphOptions>(k: K) =>
    (v: GraphOptions[K]) =>
      setGraph({ [k]: v } as Partial<GraphOptions>)

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="text-xs text-muted-foreground">Layout</div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={g.layout}
          onValueChange={(v) => v && setGraph({ layout: v as Layout })}
          className="w-full"
        >
          <ToggleGroupItem
            value="clusters"
            className="flex-1 data-[state=on]:border-primary data-[state=on]:bg-primary/15 data-[state=on]:text-foreground"
          >
            Clusters
          </ToggleGroupItem>
          <ToggleGroupItem
            value="swim"
            className="flex-1 data-[state=on]:border-primary data-[state=on]:bg-primary/15 data-[state=on]:text-foreground"
          >
            Swimlanes
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <DimSelect
        id="sel-group"
        label={g.layout === 'swim' ? 'Lanes by' : 'Group by'}
        value={g.group}
        onChange={(v) => set('group')(v as Dim)}
      />
      {g.layout === 'clusters' && (
        <DimSelect
          id="sel-sub"
          label="Then by"
          value={g.sub}
          none
          onChange={(v) => set('sub')(v as Dim | 'none')}
        />
      )}
      <DimSelect id="sel-color" label="Colour by" value={g.color} onChange={(v) => set('color')(v as Dim)} />
      <div className="space-y-1.5">
        <Label htmlFor="sel-size" className="text-xs text-muted-foreground">
          Size by
        </Label>
        <Select value={g.size} onValueChange={(v) => set('size')(v as SizeBy)}>
          <SelectTrigger id="sel-size" size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SIZE_LABELS) as SizeBy[]).map((k) => (
              <SelectItem key={k} value={k}>
                {SIZE_LABELS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <div className="mb-1 text-xs text-muted-foreground">Links &amp; labels</div>
        <Toggle id="tog-thread" label="Campaign threads" checked={g.thread} onChange={set('thread')} />
        <Toggle id="tog-sim" label="Look-alike links" checked={g.simL} onChange={set('simL')} />
        <Toggle id="tog-labels" label="Key labels" checked={g.labels} onChange={set('labels')} />
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Filters</span>
          <Button variant="link" size="xs" onClick={clearFilters} className="h-auto p-0 text-xs">
            Clear filters
          </Button>
        </div>
        <FacetPanel />
      </div>
    </div>
  )
}
