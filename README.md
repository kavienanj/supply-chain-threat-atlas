# Supply-Chain Threat Atlas

An interactive threat-intel dashboard for a curated list of software supply-chain security incidents. Runs entirely in the browser: no build step, no backend.

## Features
- **Graph**: incidents as nodes, clustered by ecosystem, threat actor type, entry vector, target, technique, impact, vendor, quarter or category. Node size, colour and proximity encode attributes; look-alike links use Jaccard similarity. Click a node for details and blog links.
- **Analytics**: monthly trend, technique × ecosystem heatmap, bar charts, campaign table.
- **Incidents**: sortable, searchable table.
- **Data & method**: how incidents are merged and tagged, plus a CSV preview.
- Timeline brush, search, filters, shareable `#i-<slug>` deep links, mobile-friendly controls panel.

## Run locally
The page loads `incidents.csv` with `fetch`, so serve it over HTTP:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy
Works as-is on GitHub Pages (Settings → Pages → deploy from branch, root).

## Adding data
Append rows to `incidents.csv` and reload; every view rebuilds itself.

Columns: `Title, Date, Category, Source, Blog_URL, Ecosystems, Artifact_Types, Incident_Types, Attack_Vectors, Incident_Name, Threat_Actor, Impact, Incident_ID`

- Rows sharing an `Incident_ID` merge into one incident.
- Rows without an ID (retrospectives, landscape reports) stay separate and are drawn with a dashed outline.
- Actor type, entry, target, technique and impact tags are derived from keyword rules (see the *Data & method* tab) and are approximate; attributions in the sources are often hedged.

## Tech
Single-file HTML + [D3 v7](https://d3js.org) (loaded from cdnjs).

## License
Code: add a license of your choice (e.g. MIT). Incident data: please credit the original sources linked in each row.
