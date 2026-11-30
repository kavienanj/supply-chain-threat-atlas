import { CommandIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command'
import { DIM_KEYS, DIMS, short, type Dim } from '@/core/lite'
import { colorOf, useAtlas } from '../store'
import type { View } from '../types'

const JUMP: { v: View; label: string }[] = [
  { v: 'graph', label: 'Graph' },
  { v: 'analytics', label: 'Analytics' },
  { v: 'incidents', label: 'Incident register' },
  { v: 'data', label: 'Data & method' },
]
const FILTER_DIMS: Dim[] = DIM_KEYS.filter((k) => k !== 'quarter')

/** ⌘K / Ctrl+K: jump to an incident, add a filter, or switch view. */
export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const nodes = useAtlas((s) => s.nodes)
  const cats = useAtlas((s) => s.cats)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const run = (fn: () => void) => {
    setOpen(false)
    fn()
  }

  return (
    <>
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => setOpen(true)}
        aria-label="Open command palette (Ctrl+K)"
        title="Jump to… (⌘K)"
      >
        <CommandIcon />
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Jump to"
        description="Find an incident, add a filter or switch view"
      >
        <Command>
          <CommandInput placeholder="Search incidents, campaigns, ecosystems…" />
          <CommandList className="max-h-[60vh]">
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup heading="Incidents">
              {nodes.map((d) => (
                <CommandItem
                  key={d.id}
                  value={`${d.name} ${d.id} ${d.actor}`}
                  onSelect={() => run(() => useAtlas.setState({ view: 'graph', sel: d.id }))}
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: colorOf(cats, 'campaign', d.p.campaign) }}
                  />
                  <span className="truncate">{short(d.name)}</span>
                  <CommandShortcut className="num whitespace-nowrap">{d.first}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
            {FILTER_DIMS.map((k) => (
              <CommandGroup key={k} heading={`Filter · ${DIMS[k]}`}>
                {cats.values[k].map((v) => (
                  <CommandItem
                    key={v}
                    value={`${DIMS[k]} ${v}`}
                    onSelect={() => run(() => useAtlas.getState().toggleFilter(k, v))}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: colorOf(cats, k, v) }}
                    />
                    <span className="truncate">{short(v)}</span>
                    <CommandShortcut className="whitespace-nowrap">{DIMS[k]}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            <CommandGroup heading="Go to">
              {JUMP.map((j) => (
                <CommandItem
                  key={j.v}
                  value={`go ${j.label}`}
                  onSelect={() => run(() => useAtlas.getState().setView(j.v))}
                >
                  {j.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
