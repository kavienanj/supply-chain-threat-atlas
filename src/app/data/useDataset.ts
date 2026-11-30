import { useEffect } from 'react'
import { useAtlas } from '../store'
import { loadDataset } from './load'

/** (Re)load the published dataset into the store. */
export async function reloadPublished() {
  const s = useAtlas.getState()
  s.setLoading()
  try {
    const d = await loadDataset()
    useAtlas.getState().setData({ incidents: d.incidents, nReports: d.nReports, meta: d.meta })
  } catch (e) {
    useAtlas.getState().setError(e instanceof Error ? e.message : String(e))
  }
}

/** Load the published dataset once on mount. */
export function useDataset() {
  useEffect(() => {
    void reloadPublished()
  }, [])
}
