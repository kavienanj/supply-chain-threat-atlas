/** Repository URL (from package.json, or VITE_REPO_URL at build time). */
export const REPO_URL: string = import.meta.env.VITE_REPO_URL ?? ''

export { CREATOR } from '../creator'
