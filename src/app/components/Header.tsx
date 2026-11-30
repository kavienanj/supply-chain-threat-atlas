import { MoonIcon, SearchIcon, SunIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { fmtDate } from '../lib/format'
import { useTheme } from '../lib/theme'
import { CREATOR, REPO_URL } from '../config'
import { useAtlas } from '../store'
import type { View } from '../types'
import { CommandPalette } from './CommandPalette'
import { GitHubIcon } from './GitHubIcon'
import { XIcon } from './XIcon'

const TABS: { v: View; label: string }[] = [
  { v: 'graph', label: 'Graph' },
  { v: 'analytics', label: 'Analytics' },
  { v: 'incidents', label: 'Incidents' },
  { v: 'about', label: 'About' },
]

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="shrink-0">
      <path
        d="M6 7 13 15 19 6M13 15 21 20M13 15 5 20"
        className="stroke-muted-foreground"
        strokeWidth="1"
        fill="none"
        opacity=".7"
      />
      <circle cx="6" cy="7" r="3" fill="var(--chart-1)" />
      <circle cx="19" cy="6" r="2.5" fill="var(--chart-2)" />
      <circle cx="13" cy="15" r="3.5" fill="var(--chart-3)" />
      <circle cx="21" cy="20" r="2.5" fill="var(--chart-7)" />
      <circle cx="5" cy="20" r="2" fill="var(--chart-4)" />
    </svg>
  )
}

/** Search box: debounced live filter; "/" focuses it. */
function Search() {
  const q = useAtlas((s) => s.q)
  const setQ = useAtlas((s) => s.setQ)
  const [text, setText] = useState(q)
  const [seenQ, setSeenQ] = useState(q)
  const ref = useRef<HTMLInputElement>(null)
  // Search cleared or set elsewhere (pill, URL): reflect it in the box.
  if (q !== seenQ) {
    setSeenQ(q)
    if (text.trim().toLowerCase() !== q) setText(q)
  }
  useEffect(() => {
    const t = setTimeout(() => setQ(text), 140)
    return () => clearTimeout(t)
  }, [text, setQ])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (e.key === '/' && !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="relative w-full max-w-[300px]">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={ref}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && (setText(''), ref.current?.blur())}
        placeholder="Filter by package, actor, technique…"
        aria-label="Filter incidents"
        className="h-8 pr-8 pl-8 text-[13px]"
      />
      {!text && <Kbd className="absolute top-1/2 right-2 -translate-y-1/2 max-sm:hidden">/</Kbd>}
    </div>
  )
}

/** Creator handle (wide screens only) and a link to the source repository. */
function ProjectLinks() {
  return (
    <>
      <a
        href={CREATOR.x}
        target="_blank"
        rel="noopener noreferrer"
        title={`${CREATOR.name} on X`}
        className="flex items-center gap-1 px-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground max-lg:hidden"
      >
        <XIcon className="size-3" />
        {CREATOR.handle.slice(1)}
      </a>
      {REPO_URL && (
        <Button variant="ghost" size="icon-sm" asChild>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Source on GitHub"
            title="Source on GitHub"
          >
            <GitHubIcon className="size-4" />
          </a>
        </Button>
      )}
    </>
  )
}

function ThemeToggle() {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </Button>
  )
}

export function Header() {
  const view = useAtlas((s) => s.view)
  const setView = useAtlas((s) => s.setView)
  const meta = useAtlas((s) => s.meta)
  const preview = useAtlas((s) => s.preview)
  const n = useAtlas((s) => s.nodes.length)
  const nReports = useAtlas((s) => s.nReports)
  const status = useAtlas((s) => s.status)

  const sub =
    status === 'loading'
      ? 'Loading…'
      : status === 'error'
        ? 'Data unavailable'
        : `${n} incidents · ${nReports} reports${preview ? ` · preview: ${preview}` : meta ? ` · updated ${fmtDate(meta.dateRange.last)}` : ''}`

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card px-3 sm:px-4">
      <a href="#/graph" className="flex min-w-0 items-center gap-2.5" onClick={() => setView('graph')}>
        <Logo />
        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-[15px] font-semibold">Supply-Chain Threat Atlas</h1>
          <div className="truncate text-[11.5px] text-muted-foreground">{sub}</div>
        </div>
      </a>
      <Tabs value={view} onValueChange={(v) => setView(v as View)} className="mx-auto max-md:hidden">
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.v} value={t.v} className="px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="ml-auto flex flex-1 items-center justify-end gap-1.5 md:flex-none">
        <Search />
        <CommandPalette />
        <ProjectLinks />
        <ThemeToggle />
      </div>
    </header>
  )
}

/** Bottom tab bar for small screens. */
export function MobileTabs() {
  const view = useAtlas((s) => s.view)
  const setView = useAtlas((s) => s.setView)
  return (
    <Tabs value={view} onValueChange={(v) => setView(v as View)} className="border-t bg-card p-1.5 md:hidden">
      <TabsList className="w-full">
        {TABS.map((t) => (
          <TabsTrigger key={t.v} value={t.v} className="flex-1 text-xs">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
