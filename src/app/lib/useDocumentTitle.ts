import { useEffect } from 'react'
import { useAtlas } from '../store'
import type { View } from '../types'

const SITE = 'Supply-Chain Threat Atlas'
/** The descriptive title from index.html, kept for the landing (graph) view. */
const LANDING = typeof document === 'undefined' ? SITE : document.title
const VIEW_TITLES: Record<View, string> = {
  graph: 'Graph',
  analytics: 'Analytics',
  incidents: 'Incidents',
  data: 'Data & method',
}

/** Keep <title> in step with the view and the selected incident (tabs, history, bookmarks). */
export function useDocumentTitle() {
  const view = useAtlas((s) => s.view)
  const name = useAtlas((s) => (s.sel ? s.byId.get(s.sel)?.name : undefined))
  useEffect(() => {
    document.title = name
      ? `${name} · ${SITE}`
      : view === 'graph'
        ? LANDING
        : `${VIEW_TITLES[view]} · ${SITE}`
  }, [view, name])
}
