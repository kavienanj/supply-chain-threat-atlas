/** Repository URL (from package.json, or VITE_REPO_URL at build time). */
export const REPO_URL: string = import.meta.env.VITE_REPO_URL ?? ''

/** Creator credit shown in the header and footer. */
export const CREATOR = { name: 'Kavienan J', handle: '@kavienanj', url: 'https://github.com/kavienanj' }
