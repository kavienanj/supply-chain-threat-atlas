import { MaximizeIcon, MinusIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { DIMS, GREY } from '@/core/lite'
import { IncidentPanel } from '../../components/IncidentPanel'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useAtlas, useVisible } from '../../store'
import { GraphEngine } from './engine'
import { GraphControls } from './GraphControls'
import { Legend } from './Legend'
import { Timeline } from './Timeline'

function Hud() {
  const g = useAtlas((s) => s.graph)
  const { list } = useVisible()
  const reports = list.reduce((s, d) => s + d.reports.length, 0)
  const camps = useMemo(
    () => new Set(list.flatMap((d) => d.v.campaign).filter((c) => !GREY.has(c))).size,
    [list],
  )
  const chip = 'h-6 rounded-md border bg-card/90 px-2 text-xs font-normal text-muted-foreground backdrop-blur'
  return (
    <div className="pointer-events-none absolute top-2.5 left-3 z-10 flex flex-wrap gap-1.5">
      <Badge variant="outline" className={chip}>
        <b className="num font-medium text-foreground">{list.length}</b> incidents
      </Badge>
      <Badge variant="outline" className={chip + ' max-sm:hidden'}>
        <b className="num font-medium text-foreground">{reports}</b> reports
      </Badge>
      <Badge variant="outline" className={chip + ' max-sm:hidden'}>
        <b className="num font-medium text-foreground">{camps}</b> campaigns
      </Badge>
      <Badge variant="outline" className={chip + ' max-md:hidden'}>
        {g.layout === 'swim' ? 'Lanes' : 'Clusters'}:{' '}
        <b className="font-medium text-foreground">{DIMS[g.group]}</b>
        {g.layout === 'clusters' && g.sub !== 'none' && (
          <>
            {' › '}
            <b className="font-medium text-foreground">{DIMS[g.sub]}</b>
          </>
        )}
      </Badge>
    </div>
  )
}

/** The force-graph view: controls rail, D3 stage, timeline strip and detail panel. */
export default function GraphView({ active }: { active: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const engine = useRef<GraphEngine | null>(null)
  const wide = useMediaQuery('(min-width: 900px)')

  const nodes = useAtlas((s) => s.nodes)
  const cats = useAtlas((s) => s.cats)
  const graph = useAtlas((s) => s.graph)
  const sel = useAtlas((s) => s.sel)
  const legendOpen = useAtlas((s) => s.legendOpen)
  const controlsOpen = useAtlas((s) => s.controlsOpen)
  const set = useAtlas((s) => s.set)
  const { ids } = useVisible()

  useEffect(() => {
    const e = new GraphEngine(svgRef.current!, tipRef.current!, {
      onSelect: (id) => useAtlas.getState().select(id),
    })
    engine.current = e
    const stage = stageRef.current!
    const ro = new ResizeObserver(() => e.resize(stage.clientWidth, stage.clientHeight))
    ro.observe(stage)
    return () => {
      ro.disconnect()
      e.destroy()
      engine.current = null
    }
  }, [])

  // Options first so the first setNodes can lay out immediately.
  useEffect(() => {
    engine.current?.update({ ...graph, visible: ids, sel, cats, legendOpen })
  }, [graph, ids, sel, cats, legendOpen])

  useEffect(() => {
    const e = engine.current
    if (!e) return
    e.setNodes(nodes)
    e.resize(stageRef.current!.clientWidth, stageRef.current!.clientHeight)
  }, [nodes])

  useEffect(() => {
    if (active) requestAnimationFrame(() => engine.current?.shown())
  }, [active])

  useEffect(() => {
    if (wide && controlsOpen) set({ controlsOpen: false })
  }, [wide, controlsOpen, set])

  return (
    <div className="grid h-full min-h-0 grid-cols-1 min-[900px]:grid-cols-[272px_minmax(0,1fr)]">
      {wide ? (
        <aside aria-label="Graph controls" className="min-h-0 border-r bg-card">
          <ScrollArea className="h-full">
            <div className="p-4">
              <GraphControls />
            </div>
          </ScrollArea>
        </aside>
      ) : (
        <Sheet open={controlsOpen} onOpenChange={(o) => set({ controlsOpen: o })}>
          <SheetContent side="left" className="w-[300px] gap-0 p-0">
            <SheetHeader className="border-b">
              <SheetTitle>Controls</SheetTitle>
              <SheetDescription className="sr-only">Graph layout, encodings and filters</SheetDescription>
            </SheetHeader>
            <ScrollArea className="min-h-0 flex-1">
              <div className="p-4">
                <GraphControls />
              </div>
            </ScrollArea>
            <div className="border-t p-3">
              <Button className="w-full" onClick={() => set({ controlsOpen: false })}>
                Show {ids.size} incident{ids.size === 1 ? '' : 's'}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      )}

      <div className="relative grid min-h-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden">
        <div ref={stageRef} className="graph-stage relative overflow-hidden">
          <svg
            ref={svgRef}
            className="absolute inset-0 size-full"
            role="img"
            aria-label="Incident relationship graph"
          />
          <Hud />
          <Legend />
          <div className="absolute right-3 bottom-2.5 z-10 flex gap-1 max-sm:top-11 max-sm:bottom-auto">
            {!wide && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => set({ controlsOpen: true })}
                className="bg-card/90"
              >
                <SlidersHorizontalIcon /> Controls
              </Button>
            )}
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-card/90"
              aria-label="Zoom in"
              onClick={() => engine.current?.zoomBy(1.4)}
            >
              <PlusIcon />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-card/90"
              aria-label="Zoom out"
              onClick={() => engine.current?.zoomBy(1 / 1.4)}
            >
              <MinusIcon />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="bg-card/90"
              onClick={() => engine.current?.fit(true)}
            >
              <MaximizeIcon /> Fit
            </Button>
          </div>
          <div
            ref={tipRef}
            className="pointer-events-none absolute z-30 max-w-[300px] rounded-lg border bg-popover px-2.5 py-2 text-xs text-popover-foreground opacity-0 shadow-lg transition-opacity duration-100"
          />
        </div>
        <Timeline />
        <IncidentPanel />
      </div>
    </div>
  )
}
