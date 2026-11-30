import { BookOpenIcon, DownloadIcon, ExternalLinkIcon, UploadIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Issue } from '@/core'
import { RULES, type Rule } from '@/core/lite'
import { GitHubIcon } from '../components/GitHubIcon'
import { XIcon } from '../components/XIcon'
import { CREATOR, REPO_URL } from '../config'
import { fmtDate } from '../lib/format'
import { useAtlas } from '../store'

function RuleList({ title, rules }: { title: string; rules: Rule[] }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="flex flex-wrap gap-1">
        {rules.map(([label, rx]) => (
          <span key={label} title={rx.source} className="rounded-md border bg-secondary px-2 py-0.5 text-xs">
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 mb-2 text-base font-semibold">{children}</h2>
}

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

/** Author and source repository, shown first on the About page. */
function Credits() {
  const repo = REPO_URL.replace(/^https:\/\/github\.com\//, '')
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <Card className="gap-3 py-4">
        <CardContent className="flex items-center gap-3 px-4">
          <img
            src={`${CREATOR.github}.png?size=96`}
            alt=""
            width={48}
            height={48}
            className="size-12 shrink-0 rounded-full border bg-muted"
          />
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Created by</div>
            <div className="font-semibold">{CREATOR.name}</div>
            <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-sm">
              <a
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
                href={CREATOR.github}
                {...ext}
              >
                <GitHubIcon className="size-3.5" />
                {CREATOR.handle}
              </a>
              <a
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
                href={CREATOR.x}
                {...ext}
              >
                <XIcon className="size-3" />
                {CREATOR.handle}
              </a>
            </div>
          </div>
        </CardContent>
      </Card>
      {REPO_URL && (
        <Card className="gap-3 py-4">
          <CardContent className="space-y-2.5 px-4">
            <div className="flex items-center gap-2">
              <GitHubIcon className="size-5 shrink-0" />
              <a className="truncate font-semibold hover:underline" href={REPO_URL} {...ext}>
                {repo}
              </a>
            </div>
            <p className="text-xs text-muted-foreground">
              Open source: code under MIT, data under CC BY 4.0. Issues and new incidents welcome.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" asChild>
                <a href={REPO_URL} {...ext}>
                  <GitHubIcon /> View on GitHub
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} {...ext}>
                  <BookOpenIcon /> Contribute
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function AboutView() {
  const nodes = useAtlas((s) => s.nodes)
  const nReports = useAtlas((s) => s.nReports)
  const meta = useAtlas((s) => s.meta)
  const setView = useAtlas((s) => s.setView)
  const fileRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<{ name: string; issues: Issue[]; applied: boolean } | null>(null)

  const vendors = new Map<string, { reports: number; incidents: number }>()
  for (const d of nodes) {
    for (const r of d.reports) {
      const v = vendors.get(r.s) ?? { reports: 0, incidents: 0 }
      v.reports++
      vendors.set(r.s, v)
    }
    for (const s of d.vendors) vendors.get(s)!.incidents++
  }
  const homepage = (name: string) => meta?.sources.find((s) => s.name === name)?.url
  const first = nodes.reduce((m, d) => (d.first < m ? d.first : m), nodes[0]?.first ?? '')
  const last = nodes.reduce((m, d) => (d.last > m ? d.last : m), '')

  const onFile = async (f: File) => {
    const { previewCsv } = await import('../data/preview')
    const r = previewCsv(await f.text(), f.name)
    setResult({ name: f.name, ...r })
    if (r.applied && !r.issues.length) setView('graph')
  }

  return (
    <div className="mx-auto max-w-[860px] p-4 text-[14px] leading-relaxed sm:p-6">
      <h1 className="text-xl font-semibold">About</h1>
      <p className="mt-1">
        An interactive threat-intel atlas of software supply-chain security incidents: malicious packages,
        hijacked CI/CD pipelines, compromised maintainer accounts and rogue IDE or browser extensions. Every
        record links back to the public research it is built from.
      </p>
      <Credits />

      <H2>The data</H2>
      {nodes.length > 0 && (
        <p className="text-muted-foreground">
          {nReports} published write-ups from {vendors.size} research teams, {fmtDate(first)} to{' '}
          {fmtDate(last)}, merged into {nodes.length} incident records (
          {nodes.filter((d) => d.overview).length} are overviews without an incident ID).
          {meta && ` Data built ${fmtDate(meta.generatedAt.slice(0, 10))}.`}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild>
          <a href={`./data/${meta?.csv ?? 'incidents.csv'}`} download>
            <DownloadIcon /> Download incidents.csv
          </a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href={`./data/${meta?.files[0]?.path ?? 'meta.json'}`} target="_blank" rel="noopener">
            <DownloadIcon /> JSON (tagged)
          </a>
        </Button>
      </div>

      <H2>How records are built</H2>
      <p>
        Each row of <code className="text-[13px]">incidents.csv</code> is one published write-up. Rows sharing
        an <code className="text-[13px]">Incident_ID</code> merge into one incident; rows without an ID
        (retrospectives, landscape reports) stay as their own records and are drawn with a dashed outline. The
        richest row supplies the narrative fields; ecosystems, campaigns and reports are unioned across rows.
        Merging, tagging and look-alike similarity are computed once at build time, and the browser loads the
        result as JSON.
      </p>

      <H2>Derived attributes</H2>
      <p className="mb-3">
        Grouping, colouring and filtering use attributes derived by keyword rules from the text columns. They
        are deliberately simple so anyone can audit them (hover a rule to see its pattern). They live in{' '}
        <code className="text-[13px]">src/core/rules.ts</code>;{' '}
        <code className="text-[13px]">npm run data:report</code> shows which rule produced each tag for any
        incident.
      </p>
      <div className="space-y-3">
        <RuleList title="Campaign families" rules={RULES.campaigns} />
        <RuleList title="Threat actor type (first match, else Unattributed)" rules={RULES.actorTypes} />
        <RuleList title="Initial access (first match, else Unclear)" rules={RULES.entry} />
        <RuleList title="Target surface" rules={RULES.target} />
        <RuleList title="Techniques" rules={RULES.technique} />
        <RuleList title="Impact" rules={RULES.impact} />
        <RuleList title="Ecosystems (normalised)" rules={RULES.ecosystems} />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Preview a CSV locally</CardTitle>
          <CardDescription>
            Check a new file before publishing. It is processed in your browser and never uploaded.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onFile(f)
              e.target.value = ''
            }}
          />
          <Button onClick={() => fileRef.current?.click()}>
            <UploadIcon /> Choose a CSV…
          </Button>
          {result && (
            <Alert variant={result.applied ? 'default' : 'destructive'}>
              <AlertTitle>
                {result.applied
                  ? `Previewing ${result.name}${result.issues.length ? ` with ${result.issues.length} warning(s)` : ''}`
                  : `${result.name} has errors and was not loaded`}
              </AlertTitle>
              {result.issues.length > 0 && (
                <AlertDescription>
                  <ul className="mt-1 max-h-48 list-disc overflow-auto pl-4 text-xs">
                    {result.issues.slice(0, 50).map((i, n) => (
                      <li key={n}>
                        {i.line ? `line ${i.line}: ` : ''}
                        {i.field ? `${i.field} ` : ''}
                        {i.message}
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              )}
            </Alert>
          )}
        </CardContent>
      </Card>

      <H2>Sources</H2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Research team</TableHead>
            <TableHead className="text-right">Reports</TableHead>
            <TableHead className="text-right">Incidents</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...vendors]
            .sort((a, b) => b[1].reports - a[1].reports)
            .map(([name, v]) => (
              <TableRow key={name}>
                <TableCell>
                  {homepage(name) ? (
                    <a
                      href={homepage(name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      {name} <ExternalLinkIcon className="size-3 text-muted-foreground" />
                    </a>
                  ) : (
                    name
                  )}
                </TableCell>
                <TableCell className="num text-right">{v.reports}</TableCell>
                <TableCell className="num text-right">{v.incidents}</TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
      <p className="mt-6 text-xs text-muted-foreground">
        Code MIT · data CC BY 4.0 — please credit the original sources linked in each record.
      </p>
    </div>
  )
}
