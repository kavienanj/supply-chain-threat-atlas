# Supply-Chain Threat Atlas

An interactive threat-intel atlas of software supply-chain security incidents: malicious packages, hijacked CI/CD pipelines, compromised maintainer accounts, rogue IDE and browser extensions. Every record links back to the public write-ups it is built from.

**Views**

- **Graph**: incidents as nodes, clustered or laid out in swimlanes by actor type, ecosystem, initial access, target, technique, impact, campaign, vendor, quarter or category. Size, colour and proximity encode attributes; campaign threads and look-alike links (Jaccard similarity) connect related incidents. Click a node for details and source links.
- **Analytics**: KPIs, monthly volume, technique × ecosystem heatmap, breakdowns and a campaign table. Click anything to filter.
- **Incidents**: a sortable, virtualised register.
- **About**: who made it and the GitHub project, how records are merged and tagged, and downloads.

Search (`/`), a command palette (`⌘K` / `Ctrl+K`), a time brush (the monthly charts show the last two years by default, with an "All time" switch), filter pills, light/dark themes and a mobile layout. The full view state lives in the URL, so any view can be shared.

## Quick start

```bash
npm install
npm run dev        # builds the data, then serves http://localhost:5173
```

Requires Node 20+.

| Command                                   | What it does                                               |
| ----------------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                             | Dev server (runs `data:build` first)                       |
| `npm run build` / `preview`               | Production build into `dist/` / serve it                   |
| `npm test`                                | Unit tests: legacy parity, tag snapshot, schema            |
| `npm run typecheck` / `lint`              | TypeScript / oxlint                                        |
| `npm run data:check`                      | Validate `data/incidents.csv`                              |
| `npm run data:add -- file.json [--write]` | Add write-ups safely (see [CONTRIBUTING](CONTRIBUTING.md)) |
| `npm run data:report -- <id or text>`     | Explain which rule produced each tag                       |

## How it works

```
data/incidents.csv ──▶ scripts/build-data.ts ──▶ public/data/meta.json
  (one row per          validate · merge by ID ·     public/data/incidents.<hash>.json
   vendor report)       tag · similarity (src/core)  public/data/incidents.csv
                                                          │
                                         browser: fetch meta → hashed JSON → render
```

- **`src/core/`** is a framework-free TypeScript library (no DOM, no React). It holds the CSV schema, the keyword `RULES` that derive actor type, initial access, target, technique, impact and campaign, row merging, reach extraction, look-alike similarity, category colours and filtering. It runs in Node (build scripts, tests) and in the browser (through the zod-free `@/core/lite` entry).
- **All the heavy work happens at build time.** The browser downloads pre-tagged JSON. `meta.json` is revalidated on every visit, and the data file name carries a content hash so it can be cached forever. Loading has a timeout, a retry, a schema-version check, and loading and error states.
- **`src/app/`** is the React app: a zustand store synced to the URL hash, a D3 force-graph engine (`views/graph/engine.ts`), and views built from [shadcn/ui](https://ui.shadcn.com) components (`src/components/ui/`). Views are code-split.

Stack: Vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), D3 modules, Recharts, zustand, zod, Vitest.

## Data

- `data/incidents.csv` is the source of truth, one row per published write-up. Columns: `Title, Date, Category, Source, Blog_URL, Ecosystems, Artifact_Types, Incident_Types, Attack_Vectors, Incident_Name, Threat_Actor, Impact, Incident_ID`.
- Rows sharing an `Incident_ID` merge into one incident. Rows without one (retrospectives, landscape reports) stay separate and are drawn with a dashed outline.
- Derived tags come from keyword rules (`src/core/rules.ts`). They are approximate, and attributions in the sources are often hedged.
- `data/sources.json` lists the research teams cited.

To add incidents, see **[CONTRIBUTING.md](CONTRIBUTING.md)**.

## Deploy (GitHub Pages)

1. Push to GitHub.
2. In **Settings → Pages → Source**, choose **GitHub Actions**.

Every push to `main` runs `.github/workflows/deploy.yml`, which validates the data, runs the tests, builds and publishes. Pull requests run the same checks (`ci.yml`). A manual link checker (`links.yml`) looks for dead source URLs.

The build uses relative paths and hash routing, so it works under any repository name with no configuration.

### Search and sharing

Hash routing means the site root is the one crawlable page, so `scripts/vite-plugin-seo.ts` makes it complete at build time:

- canonical, Open Graph and Twitter tags (kept free of counts and years, which social sites cache);
- schema.org `Dataset` markup (for Google Dataset Search) pointing at the CSV download;
- a `<noscript>` list of the latest incidents, plus `robots.txt` and `sitemap.xml`.

The absolute site URL comes from `SITE_URL`, which the deploy workflow sets to the Pages URL; otherwise `homepage` in `package.json`. The share image `public/og.png` and app icons are rendered from the built app by `bash scripts/social/render.sh` (needs Chrome and ImageMagick); rerun it when the graph should look different.

## Author

Created by **Kavienan J**: [GitHub @kavienanj](https://github.com/kavienanj) · [X @kavienanj](https://x.com/kavienanj)

## License

- Code: [MIT](LICENSE).
- Incident data (`data/`): [CC BY 4.0](data/LICENSE). Please also credit the original research linked in each record.
