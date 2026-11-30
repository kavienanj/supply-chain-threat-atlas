/** Repository URL, injected at build time by the deploy workflow (empty in local builds). */
export const REPO_URL: string = import.meta.env.VITE_REPO_URL ?? ''
