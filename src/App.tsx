import { AlertCircleIcon, RotateCwIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { FilterPills } from './app/components/FilterPills'
import { Header, MobileTabs } from './app/components/Header'
import { reloadPublished, useDataset } from './app/data/useDataset'
import { useDocumentTitle } from './app/lib/useDocumentTitle'
import { useHashSync } from './app/router'
import { useAtlas } from './app/store'
// Views are code-split so the first paint only loads what the current tab needs.
const GraphView = lazy(() => import('./app/views/graph/GraphView'))
const AnalyticsView = lazy(() => import('./app/views/AnalyticsView'))
const IncidentsView = lazy(() => import('./app/views/IncidentsView'))
const AboutView = lazy(() => import('./app/views/AboutView'))

function Loading() {
  return (
    <div className="grid h-full grid-cols-1 gap-4 p-4 min-[900px]:grid-cols-[272px_1fr]">
      <div className="space-y-3 max-[899px]:hidden">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
      <Skeleton className="h-full w-full rounded-xl" />
    </div>
  )
}

function LoadError({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-lg p-6">
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Could not load the incident data</AlertTitle>
        <AlertDescription>
          <p>{message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void reloadPublished()}>
            <RotateCwIcon /> Retry
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  )
}

function PreviewBanner() {
  const preview = useAtlas((s) => s.preview)
  const n = useAtlas((s) => s.nodes.length)
  if (!preview) return null
  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-chart-4/15 px-3 py-1.5 text-xs">
      <span>
        Previewing <b>{preview}</b> locally ({n} incidents). Nothing was uploaded.
      </span>
      <Button variant="link" size="xs" className="h-auto p-0 text-xs" onClick={() => void reloadPublished()}>
        Return to the published data
      </Button>
    </div>
  )
}

export default function App() {
  useDataset()
  const status = useAtlas((s) => s.status)
  const error = useAtlas((s) => s.error)
  const view = useAtlas((s) => s.view)
  const ready = status === 'ready'
  useHashSync(ready)
  useDocumentTitle()

  // Keep the graph mounted once visited so its layout survives tab switches.
  const [graphMounted, setGraphMounted] = useState(false)
  if (ready && view === 'graph' && !graphMounted) setGraphMounted(true)

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Header />
      <FilterPills />
      <PreviewBanner />
      <main className="relative min-h-0 flex-1">
        {status === 'loading' && <Loading />}
        {status === 'error' && <LoadError message={error ?? 'Unknown error'} />}
        {ready && (
          <>
            {graphMounted && (
              <div className={cn('h-full', view !== 'graph' && 'hidden')}>
                <Suspense fallback={<Loading />}>
                  <GraphView active={view === 'graph'} />
                </Suspense>
              </div>
            )}
            <Suspense fallback={<Loading />}>
              {view === 'analytics' && (
                <div className="h-full overflow-y-auto">
                  <AnalyticsView />
                </div>
              )}
              {view === 'incidents' && <IncidentsView />}
              {view === 'about' && (
                <div className="h-full overflow-y-auto">
                  <AboutView />
                </div>
              )}
            </Suspense>
          </>
        )}
      </main>
      <MobileTabs />
    </div>
  )
}
