import { useMemo, useState } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { DIMS, short, type Dim } from '@/core/lite'
import { colorOf, useAtlas, useVisible } from '../store'

const FACET_ORDER: Dim[] = [
  'actor',
  'campaign',
  'eco',
  'entry',
  'target',
  'tech',
  'impact',
  'vendor',
  'category',
  'quarter',
]

/** Filter groups: one accordion item per dimension, checkbox per value with live counts. */
export function FacetPanel() {
  const nodes = useAtlas((s) => s.nodes)
  const cats = useAtlas((s) => s.cats)
  const f = useAtlas((s) => s.f)
  const toggle = useAtlas((s) => s.toggleFilter)
  const { ids } = useVisible()
  const [open, setOpen] = useState<string[]>(['actor'])

  const counts = useMemo(() => {
    const c = {} as Record<Dim, Map<string, number>>
    for (const k of FACET_ORDER) c[k] = new Map()
    for (const d of nodes)
      if (ids.has(d.id))
        for (const k of FACET_ORDER) for (const v of d.v[k]) c[k].set(v, (c[k].get(v) ?? 0) + 1)
    return c
  }, [nodes, ids])

  return (
    <Accordion type="multiple" value={open} onValueChange={setOpen} className="w-full">
      {FACET_ORDER.map((k) => (
        <AccordionItem key={k} value={k}>
          <AccordionTrigger className="py-2 text-[13px]">
            <span className="flex items-center gap-2">
              {DIMS[k]}
              {f[k].length > 0 && <Badge className="h-4 px-1.5 text-[10px]">{f[k].length}</Badge>}
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-2">
            <div className="flex flex-col">
              {cats.values[k].map((v) => {
                const n = counts[k].get(v) ?? 0
                const checked = f[k].includes(v)
                const id = `f-${k}-${v}`
                return (
                  <label
                    key={v}
                    htmlFor={id}
                    title={v}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[12.5px] hover:bg-accent',
                      !n && !checked && 'opacity-45',
                    )}
                  >
                    <Checkbox id={id} checked={checked} onCheckedChange={() => toggle(k, v)} />
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: colorOf(cats, k, v) }}
                    />
                    <span className="min-w-0 flex-1 truncate">{short(v)}</span>
                    <span className="num text-[11px] text-muted-foreground">{n}</span>
                  </label>
                )
              })}
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
