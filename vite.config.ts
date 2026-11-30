import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }
import { seo } from './scripts/vite-plugin-seo.ts'

// https://vite.dev/config/
export default defineConfig({
  // Relative base + hash routing: works under any GitHub Pages repo path.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    // SITE_URL is set by the deploy workflow (the actual Pages URL); package.json homepage otherwise.
    seo({
      siteUrl: process.env.SITE_URL || pkg.homepage,
      repoUrl: pkg.repository.url.replace(/^git\+|\.git$/g, ''),
      author: pkg.author,
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
