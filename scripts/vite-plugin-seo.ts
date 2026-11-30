/**
 * Search/social metadata for the single-page app, derived from the published data at build time:
 *  - fills __PLACEHOLDERS__ in index.html (site URL, counts, years) used by the meta / Open Graph tags
 *  - injects schema.org JSON-LD (WebSite + Dataset, for Google Dataset Search)
 *  - injects a <noscript> summary with the latest incidents for crawlers that do not run JS
 *  - emits robots.txt and sitemap.xml
 * The site uses hash routing, so there is one crawlable URL: the site root.
 */
import { existsSync, readFileSync } from 'node:fs'
import type { HtmlTagDescriptor, Plugin } from 'vite'
import type { DataFile, DataMeta, Incident } from '../src/core/lite.ts'

export interface SeoOptions {
  /** Absolute URL the site is served from, e.g. https://user.github.io/repo/ */
  siteUrl: string
  repoUrl?: string
  creator?: { name: string; handle: string; github: string; x: string }
  dataDir?: string
  /** How many recent incidents to list in the <noscript> summary. */
  noscriptItems?: number
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

function loadData(dir: string): { meta: DataMeta; incidents: Incident[] } | null {
  if (!existsSync(`${dir}/meta.json`)) return null
  const meta: DataMeta = JSON.parse(readFileSync(`${dir}/meta.json`, 'utf8'))
  const incidents = meta.files.flatMap(
    (f) => (JSON.parse(readFileSync(`${dir}/${f.path}`, 'utf8')) as DataFile).incidents,
  )
  return { meta, incidents }
}

export function seo(opts: SeoOptions): Plugin {
  const site = opts.siteUrl.replace(/\/?$/, '/')
  const dir = opts.dataDir ?? 'public/data'
  let data: ReturnType<typeof loadData> = null

  return {
    name: 'atlas-seo',
    buildStart() {
      data = loadData(dir)
      if (!data) this.warn(`${dir}/meta.json not found; run "npm run data:build" for complete SEO tags`)
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        data ??= loadData(dir)
        const m = data?.meta
        const vars: Record<string, string> = {
          SITE_URL: site,
          CREATOR_NAME: opts.creator?.name ?? '',
          CREATOR_HANDLE: opts.creator?.handle ?? '',
          N_INCIDENTS: String(m?.counts.incidents ?? ''),
          N_REPORTS: String(m?.counts.reports ?? ''),
          YEAR_FIRST: m?.dateRange.first.slice(0, 4) ?? '',
          YEAR_LAST: m?.dateRange.last.slice(0, 4) ?? '',
        }
        html = html.replace(/__([A-Z_]+)__/g, (all, k: string) => vars[k] ?? all)
        if (!data) return html

        const { meta, incidents } = data
        const description =
          html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] ??
          'Interactive threat-intel atlas of software supply-chain security incidents.'
        const ld = {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': `${site}#website`,
              name: 'Supply-Chain Threat Atlas',
              url: site,
              description,
            },
            {
              '@type': 'Dataset',
              '@id': `${site}#dataset`,
              name: 'Supply-Chain Threat Atlas: software supply-chain security incidents',
              description:
                `${meta.counts.incidents} software supply-chain security incidents ` +
                `(${meta.dateRange.first} to ${meta.dateRange.last}) merged from ${meta.counts.reports} public ` +
                'vendor write-ups: malicious open-source packages, compromised maintainer accounts, hijacked ' +
                'CI/CD pipelines and rogue IDE or browser extensions. Each record links to its sources and is ' +
                'tagged by actor type, ecosystem, initial access, target, technique, impact and campaign.',
              url: site,
              ...(opts.repoUrl ? { sameAs: opts.repoUrl } : {}),
              keywords: [
                'software supply chain security',
                'malicious packages',
                'npm',
                'PyPI',
                'GitHub Actions',
                'CI/CD security',
                'open source security',
                'threat intelligence',
              ],
              license: 'https://creativecommons.org/licenses/by/4.0/',
              isAccessibleForFree: true,
              ...(opts.creator
                ? {
                    creator: {
                      '@type': 'Person',
                      name: opts.creator.name,
                      alternateName: opts.creator.handle,
                      url: opts.creator.github,
                      sameAs: [opts.creator.github, opts.creator.x],
                    },
                  }
                : {}),
              temporalCoverage: `${meta.dateRange.first}/${meta.dateRange.last}`,
              dateModified: meta.generatedAt.slice(0, 10),
              isBasedOn: meta.sources.map((s) => s.url),
              distribution: [
                {
                  '@type': 'DataDownload',
                  encodingFormat: 'text/csv',
                  contentUrl: `${site}data/${meta.csv}`,
                },
              ],
            },
          ],
        }

        const latest = [...incidents]
          .sort((a, b) => b.first.localeCompare(a.first))
          .slice(0, opts.noscriptItems ?? 30)
        const items = latest
          .map((d) => {
            const r = d.reports[0]
            return `<li>${esc(d.first)}: <a href="${esc(r.u)}">${esc(d.name)}</a> (${esc(d.vendors.join(', '))})</li>`
          })
          .join('')
        const noscript =
          `<h1>Supply-Chain Threat Atlas</h1><p>${description}</p>` +
          `<p>The interactive graph and analytics need JavaScript. The full dataset is available as ` +
          `<a href="data/${esc(meta.csv)}">CSV</a> (CC BY 4.0)` +
          (opts.repoUrl ? ` and on <a href="${esc(opts.repoUrl)}">GitHub</a>` : '') +
          '.</p>' +
          (opts.creator
            ? `<p>Created by ${esc(opts.creator.name)}: <a href="${esc(opts.creator.github)}">GitHub</a> · ` +
              `<a href="${esc(opts.creator.x)}">X</a> (${esc(opts.creator.handle)}).</p>`
            : '') +
          `<h2>Latest incidents</h2><ul>${items}</ul>`

        const tags: HtmlTagDescriptor[] = [
          {
            tag: 'script',
            attrs: { type: 'application/ld+json' },
            children: JSON.stringify(ld).replace(/</g, '\\u003c'),
            injectTo: 'head',
          },
          { tag: 'noscript', children: noscript, injectTo: 'body-prepend' },
        ]
        return { html, tags }
      },
    },
    generateBundle() {
      const lastmod = (data?.meta.generatedAt ?? new Date().toISOString()).slice(0, 10)
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source:
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          `  <url><loc>${site}</loc><lastmod>${lastmod}</lastmod><changefreq>weekly</changefreq></url>\n` +
          '</urlset>\n',
      })
    },
  }
}
