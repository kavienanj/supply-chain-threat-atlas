# Contributing incidents

The dataset grows one published write-up at a time. Each write-up is one row in `data/incidents.csv`. Several write-ups about the same incident share an `Incident_ID` and merge into one record on the site.

## Adding write-ups

1. **Put the new rows in a JSON file**, as one object or an array, keyed by CSV column names:

   ```json
   [
     {
       "Title": "Exact headline of the write-up",
       "Date": "2026-11-20",
       "Source": "Socket",
       "Blog_URL": "https://socket.dev/blog/…",
       "Ecosystems": "npm; GitHub Actions",
       "Artifact_Types": "What was abused: packages, versions, workflows…",
       "Incident_Types": "Short classification, e.g. Maintainer-account compromise; malicious releases",
       "Attack_Vectors": "How it worked, in the source's terms",
       "Incident_Name": "Stable name for the incident (same across vendors)",
       "Threat_Actor": "Attribution exactly as hedged in the source",
       "Impact": "What was stolen / affected, with numbers if reported",
       "Category": "Supply Chain",
       "Incident_ID": ""
     }
   ]
   ```

   You can leave `Category` and `Incident_ID` out. `Category` defaults to `Supply Chain`.

2. **Preview it.** Nothing is written yet:

   ```bash
   npm run data:add -- new.json
   ```

   The preview:
   - rejects a write-up whose URL is already in the dataset;
   - merges it into an existing incident when the `Incident_Name` matches exactly;
   - otherwise proposes a new `INC-YYYY-SLUG` ID and lists **similar existing incidents**. If the write-up is really about one of them, set `Incident_ID` to that ID and run the preview again;
   - prints the **derived tags** (campaign, actor type, initial access, target, techniques, impact) and the text that triggered each one.

3. **Write it**, then validate:

   ```bash
   npm run data:add -- new.json --write
   npm run data:check
   npm test            # the tag snapshot shows the new/changed tags
   npx vitest -u       # accept the snapshot once the tags look right
   ```

4. **Open a pull request.** CI validates the data and builds the site. Merging to `main` deploys it.

## Field guidance

- **Date**: the publication date of the write-up, `YYYY-MM-DD`.
- **Source**: the research team. It must be listed in `data/sources.json`; add the team there first if it's new.
- **Incident_ID**: `INC-<year the incident began>-<SLUG>`, uppercase, for example `INC-2026-REACT2STEAL`. Leave it empty only for retrospectives and landscape reports that cover many incidents.
- **Incident_Name**: keep it identical for every write-up about the same incident, so they merge.
- **Threat_Actor**: keep the source's hedging, such as "linked to", "tentative" or "claimed". Write `Unknown (…)` when nobody is named. Never upgrade an attribution.
- **Impact**: include counts (packages, versions, downloads, repositories) when the source gives them. The site extracts the largest one as "reported reach".
- Multiple values in one field are separated with `;`.

## Tuning the tagging rules

Derived attributes come from keyword rules in `src/core/rules.ts`. Order matters for first-match dimensions.

After you edit a rule:

1. Run `npm test`. The snapshot diff shows exactly which incidents' tags changed.
2. Use `npm run data:report -- <id>` to see why an incident got a tag.
3. Accept the snapshot with `npx vitest -u`.
