import { buildDataset, parseCsv, validateRows, type Issue } from '@/core'
import { useAtlas } from '../store'

/**
 * Build a local CSV in the browser (nothing is uploaded) and show it instead of the
 * published data. Returns validation issues; blocking errors leave the current data in place.
 */
export function previewCsv(text: string, name: string): { issues: Issue[]; applied: boolean } {
  const { rows, columns, missing } = parseCsv(text)
  const issues = validateRows(rows, columns)
  if (missing.length || issues.some((i) => i.level === 'error')) return { issues, applied: false }
  const ds = buildDataset(rows)
  useAtlas.getState().setData({ incidents: ds.incidents, nReports: ds.nReports, meta: null, preview: name })
  return { issues, applied: true }
}
