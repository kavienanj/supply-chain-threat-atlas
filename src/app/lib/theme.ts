import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'
const KEY = 'atlas-theme'
const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.classList.contains('light') ? 'light' : 'dark')

/** Apply a theme to <html> and remember it. index.html applies the saved one before first paint. */
export function setTheme(t: Theme) {
  const el = document.documentElement
  el.classList.toggle('dark', t === 'dark')
  el.classList.toggle('light', t === 'light')
  el.style.colorScheme = t
  try {
    localStorage.setItem(KEY, t)
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l())
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    current,
    () => 'dark' as Theme,
  )
  return [theme, setTheme]
}
