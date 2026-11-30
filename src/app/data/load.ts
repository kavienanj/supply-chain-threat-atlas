import { SCHEMA_VERSION, type DataFile, type DataMeta, type Incident } from '@/core/lite'

export class DataLoadError extends Error {}

interface FetchOpts {
  timeoutMs?: number
  retries?: number
  cache?: RequestCache
}

/** fetch + JSON with a timeout and retry-with-backoff. */
async function fetchJson<T>(
  url: string,
  { timeoutMs = 10_000, retries = 1, cache }: FetchOpts = {},
): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 600 * attempt))
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), timeoutMs)
    try {
      const res = await fetch(url, { signal: ctl.signal, cache })
      if (!res.ok) throw new DataLoadError(`${url} returned HTTP ${res.status}`)
      // Dev servers and some hosts answer a missing file with index.html.
      if (/text\/html/.test(res.headers.get('content-type') ?? ''))
        throw new DataLoadError(`${url} is missing (the server returned a web page instead of data)`)
      return (await res.json()) as T
    } catch (e) {
      lastErr = ctl.signal.aborted ? new DataLoadError(`${url} timed out after ${timeoutMs / 1000}s`) : e
      // Missing files will not fix themselves; don't retry them.
      if (e instanceof DataLoadError && /HTTP 4\d\d|is missing/.test(e.message)) break
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr instanceof Error ? lastErr : new DataLoadError(String(lastErr))
}

export interface LoadedData {
  meta: DataMeta
  incidents: Incident[]
  nReports: number
}

/**
 * Load meta.json (always revalidated) and then every content-hashed data file it lists
 * (safe to cache forever). Paths are relative to the page, so any Pages sub-path works.
 */
export async function loadDataset(base = './data/'): Promise<LoadedData> {
  const meta = await fetchJson<DataMeta>(base + 'meta.json', { cache: 'no-cache' })
  if (meta.schemaVersion !== SCHEMA_VERSION)
    throw new DataLoadError(
      `Data schema v${meta.schemaVersion} does not match this app (v${SCHEMA_VERSION}). Reload to get the latest version.`,
    )
  const files = await Promise.all(
    meta.files.map((f) => fetchJson<DataFile>(base + f.path, { cache: 'force-cache' })),
  )
  return {
    meta,
    incidents: files.flatMap((f) => f.incidents),
    nReports: files.reduce((s, f) => s + f.nReports, 0),
  }
}
