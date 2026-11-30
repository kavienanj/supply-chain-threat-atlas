import { ExternalLinkIcon, LinkIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { DIMS, GREY, short, type Dim } from '@/core/lite'
import { fmtDate, plural } from '../lib/format'
import { colorOf, useAtlas } from '../store'
import type { Node } from '../types'

function Tag({ k, v }: { k: Dim; v: string }) {
  const cats = useAtlas((s) => s.cats)
  const toggle = useAtlas((s) => s.toggleFilter)
  const on = useAtlas((s) => s.f[k].includes(v))
  return (
    <button
      type="button"
      title={`Filter by ${DIMS[k]}: ${v}`}
      onClick={() => toggle(k, v)}
      aria-pressed={on}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-secondary px-2 py-0.5 text-xs hover:bg-accent aria-pressed:border-primary"
    >
      <span className="size-2 shrink-0 rounded-full" style={{ background: colorOf(cats, k, v) }} />
      <span className="truncate">{short(v)}</span>
    </button>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  )
}

function Related({ d, right }: { d: Node; right: string }) {
  const cats = useAtlas((s) => s.cats)
  const color = useAtlas((s) => s.graph.color)
  const select = useAtlas((s) => s.select)
  return (
    <button
      type="button"
      onClick={() => select(d.id)}
      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-accent"
    >
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ background: colorOf(cats, color, d.p[color]) }}
      />
      <span className="min-w-0 flex-1 truncate">{short(d.name)}</span>
      <span className="num text-[11px] text-muted-foreground">{right}</span>
    </button>
  )
}

/** Detail panel for the selected incident (overlays the right side of the graph). */
export function IncidentPanel() {
  const sel = useAtlas((s) => (s.sel ? s.byId.get(s.sel) : undefined))
  const nodes = useAtlas((s) => s.nodes)
  const byId = useAtlas((s) => s.byId)
  const select = useAtlas((s) => s.select)
  if (!sel) return null
  const d = sel
  const campaign = nodes
    .filter((x) => x !== d && x.v.campaign.some((c) => !GREY.has(c) && d.v.campaign.includes(c)))
    .sort((a, b) => +b.t0 - +a.t0)
  const copy = async () => {
    const url = location.href.split('#')[0] + '#/graph?i=' + d.slug
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copied', { description: d.slug })
    } catch {
      toast('Copy this link', { description: url })
    }
  }

  return (
    <aside
      aria-live="polite"
      aria-label="Incident details"
      className="absolute inset-y-0 right-0 z-20 flex w-full max-w-[440px] flex-col border-l bg-card shadow-2xl sm:w-[440px]"
    >
      <div className="flex items-start gap-2 p-4 pb-3">
        <div className="min-w-0 flex-1">
          <div className="num text-[11px] text-muted-foreground">{d.id}</div>
          <h2 className="mt-0.5 text-base leading-snug font-semibold">{d.name}</h2>
          <div className="mt-1 text-xs text-muted-foreground">
            {fmtDate(d.t0)}
            {d.last !== d.first && ` → ${fmtDate(d.t1)}`} · {d.category}
            {d.overview && ' · overview (no incident ID)'}
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => select(null)} aria-label="Close details">
          <XIcon />
        </Button>
      </div>
      <Separator />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="space-y-5 p-4 text-[13px] leading-relaxed">
          <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2.5">
            <dt className="text-muted-foreground">Campaign</dt>
            <dd className="flex flex-wrap gap-1">
              {d.v.campaign.map((v) => (
                <Tag key={v} k="campaign" v={v} />
              ))}
            </dd>
            <dt className="text-muted-foreground">Actor type</dt>
            <dd>
              <Tag k="actor" v={d.p.actor} />
            </dd>
            <dt className="text-muted-foreground">Actor, as reported</dt>
            <dd>{d.actor}</dd>
            <dt className="text-muted-foreground">Initial access</dt>
            <dd>
              <Tag k="entry" v={d.p.entry} />
            </dd>
            <dt className="text-muted-foreground">Ecosystems</dt>
            <dd className="flex flex-wrap gap-1">
              {d.v.eco.map((v) => (
                <Tag key={v} k="eco" v={v} />
              ))}
            </dd>
            <dt className="text-muted-foreground">Target</dt>
            <dd className="flex flex-wrap gap-1">
              {d.v.target.map((v) => (
                <Tag key={v} k="target" v={v} />
              ))}
            </dd>
            {d.reachText && (
              <>
                <dt className="text-muted-foreground">Reach</dt>
                <dd className="num">{d.reachText}</dd>
              </>
            )}
          </dl>

          <Section title="Attack vector">
            <p>{d.vector}</p>
          </Section>
          <Section title="Impact">
            <p>{d.impact}</p>
            <div className="flex flex-wrap gap-1">
              {d.v.impact.map((v) => (
                <Tag key={v} k="impact" v={v} />
              ))}
            </div>
          </Section>
          <Section title="Techniques">
            <div className="flex flex-wrap gap-1">
              {d.v.tech.map((v) => (
                <Tag key={v} k="tech" v={v} />
              ))}
            </div>
          </Section>
          <Section title="Artifacts">
            <p>{d.artifacts}</p>
          </Section>
          <Section title={`Source reports · ${d.reports.length}`}>
            <div className="space-y-1.5">
              {d.reports.map((r) => (
                <a
                  key={r.u}
                  href={r.u}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-lg border p-2.5 hover:border-primary/60 hover:bg-accent"
                >
                  <span className="flex items-start gap-2">
                    <strong className="flex-1 font-medium">{r.t}</strong>
                    <ExternalLinkIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {r.s} · {fmtDate(r.d)}
                  </span>
                </a>
              ))}
            </div>
          </Section>
          {campaign.length > 0 && (
            <Section title={`Same campaign · ${campaign.length}`}>
              <div>
                {campaign.slice(0, 15).map((x) => (
                  <Related key={x.id} d={x} right={x.first} />
                ))}
              </div>
            </Section>
          )}
          <Section title="Closest look-alikes">
            <div>
              {d.near.slice(0, 5).flatMap(([id, s]) => {
                const x = byId.get(id)
                return x ? [<Related key={id} d={x} right={Math.round(s * 100) + '%'} />] : []
              })}
            </div>
          </Section>
          <div className="flex items-center gap-2 pb-2">
            <Button variant="outline" size="sm" onClick={copy}>
              <LinkIcon /> Copy link to this incident
            </Button>
            <span className="text-xs text-muted-foreground">{plural(d.reports.length, 'report')}</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
