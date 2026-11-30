# Supply-Chain Threat Atlas: notes for Claude

## Project map

- `data/incidents.csv`: source of truth, one row per vendor write-up, newest first. `data/sources.json`: known research teams.
- `src/core/`: framework-free data library (schema, rules, merge/tag, similarity, validation).
  - `@/core/lite` is the zod-free browser entry. App code must import from `@/core/lite`, not `@/core`, to keep the bundle small.
- `src/app/`: React app.
  - `store.ts`: zustand. `router.ts`: URL hash sync.
  - `views/graph/engine.ts`: the D3 graph engine.
- `src/components/ui/`: generated shadcn/ui components. Add new ones with `npx shadcn@latest add <name>`.
- `scripts/`: `build-data`, `check-data`, `add-incident`, `report-tags`.
- `tests/core/`:
  - `parity.test.ts`: frozen legacy baseline; never edit its fixtures casually.
  - `rules.test.ts`: tag snapshot.

## Commands

- `npm run dev`
- `npm test`
- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run data:check`
- `npm run data:add -- <file.json> [--write]`
- `npm run data:report -- <id|text>`

## Commits

- **Never add a `Co-Authored-By` trailer or any AI attribution** to commits or PR descriptions in this repo.
- Commit or push only when asked.

## Adding incidents the user gives you (main way the dataset grows)

The user will often paste URLs, article text, or rough notes. For each write-up:

1. **Read the source** when you have a URL. Fill every CSV column from it (see CONTRIBUTING.md "Field guidance"):
   - `Date` is the publication date.
   - `Source` is the research team. If it's not in `data/sources.json`, add it there, with its blog URL, after confirming with the user.
   - Use the source's own wording. **Keep attributions hedged exactly as written**; never upgrade "linked to" into a confirmed actor.
   - Put counts (packages, versions, downloads) in `Impact`.
   - Separate multiple values with `;`.
2. **Write the rows to a scratch JSON file** (not in the repo), then run `npm run data:add -- <file>` (preview).
3. **Resolve the incident ID:**
   - If the preview lists a similar existing incident that is clearly the same event, set `Incident_ID` to that ID and reuse its exact `Incident_Name` so the rows merge.
   - Otherwise accept the proposed `INC-YYYY-SLUG`, where the year is when the incident began.
   - When unsure, ask the user.
4. **Show the user the derived tags** from the preview. Point out obviously wrong tags; they usually mean a rule in `src/core/rules.ts` needs tuning, which is a separate change.
5. **Write and verify:**
   1. Run `npm run data:add -- <file> --write`.
   2. Run `npm run data:check`; it must show no errors.
   3. Run `npm test`. The tag snapshot fails because of the new incidents; check that the diff only touches the new or merged incidents, then run `npx vitest -u`.
6. **Commit** (if the user asked) with a message like `Add incidents: <names>`.

Rows must never be hand-edited out of date order. Prefer `data:add`, which keeps the CSV byte-stable and quoted correctly.

## Gotchas

- TypeScript 7: no `baseUrl` (paths only); `erasableSyntaxOnly` means no parameter properties or enums.
- New shadcn `CommandDialog` does not include `<Command>`; wrap children yourself.
- Radix `ScrollArea` breaks text wrapping in narrow panels; use a plain `overflow-y-auto` div there.
- `public/data/` is generated (gitignored); `data:build` runs before `dev` and `build`.
