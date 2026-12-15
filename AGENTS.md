# AGENTS.md

Guidance for AI agents (and humans) picking up work on this repository. Read this first, then `README.md` for the user-facing behaviour.

## What this is

A sprint planning board for a product owner (João) whose one team works across several products (GBS, GBM, TTS by default; more can be added in the app). Topics are listed by priority on the left, sprints run across the top, and story cards sit in the grid and are dragged between sprints and topics. It replaces a Jira Product Discovery calendar view for showing stakeholders the plan.

## Before you start

- `main` may lag behind. If `app.js` is missing or looks old, the latest work is probably on an unmerged feature branch: run `git fetch && git branch -a` and `git log --oneline --all` before building anything, and base your work on the newest branch rather than starting over.
- Keep `README.md` in sync with any behaviour change; it is the user's manual.
- Keep this file up to date when you learn something the next session will need (new conventions, decisions, gotchas).

## Stack and layout

No build step, no dependencies, no framework. Open `index.html` directly in a browser (`file://`).

- `index.html`: static shell (toolbar, board container, empty state, a single `<dialog>` reused by every form).
- `app.js`: all logic, plain browser JavaScript in one file, organised in `// ---------- Section ----------` blocks: State, Helpers, Dialog/forms, Product, Sprint, Epic (topic), Story, Drag and drop, Rendering, Settings/import/export/demo, Wire up.
- `styles.css`: all styling. Uses CSS custom properties; product colours are not in here (see below).

Rendering is "rebuild everything": mutate `state`, then call `commit()` (saves to localStorage and re-renders) or `render()` (view-only changes). DOM is built with the small `h(tag, props, ...children)` helper. Forms go through `openForm({ title, fields, onSave, onDelete, deleteConfirm })`; `onSave` returns an error string to keep the dialog open, or nothing to save and close.

## Data model and invariants

State is saved in `localStorage` under `planning-assistant:v2` (`planning-assistant:v1` is a legacy key that is still read and migrated). Export files are the same JSON with a `version` field (currently 3).

```
{ jiraBaseUrl, products: [{ id, name, color }], sprints: [{ id, name, start, end, capacity }],
  epics: [{ id, name, products: [productId], jira }], stories: [{ id, title, points, epicId, product, sprintId }] }
```

- **Never break saved plans.** Every change to the shape must be handled in `normalizeState()` (and `migrateV1()` for v1 data), which runs on load and on import. Users only have their browser storage and exported JSON files.
- **Topics are stored as `epics`** (and stories reference `epicId`). The UI says "topic"; the storage names stay as they are for compatibility.
- **Products** have a stable `id` (what topics and stories reference) plus an editable `name` and `color`. The defaults use `GBS`/`GBM`/`TTS` as ids; new products get a random `uid()`. Always display `productName(id)`, never the raw id. There is always at least one product. Plans without a `products` list get the three defaults.
- **Product colours are generated CSS**: `renderProductStyles()` writes `[data-product="<id>"] { --product; --product-soft }` rules into a `<style id="product-colours">`. Put `data-product` on an element and use `var(--product)` / `var(--product-soft)` in CSS.
- **One team, one set of sprints**: capacity is per sprint for the whole team, not per product.
- **A topic belongs to one or more products; a story belongs to exactly one**, and it must be one of its topic's products. Stories without a topic (`epicId: null`) sit in the "No topic" row.
- **There is no backlog**: every story is in a sprint. `scheduleOrphans()` enforces this on every commit.
- **Topic priority is one global order** (array order of `state.epics`). Reordering inside a product view moves the topic relative to that product's other topics.
- Dates are ISO `YYYY-MM-DD` strings in local time; use the `parseISO` / `toISO` / `addDays` helpers, not `new Date('YYYY-MM-DD')` (that parses as UTC).

## Product decisions already made (don't undo without asking)

- The board opens on **All products**; product tabs are filtered views.
- "Epics" are called **topics** in the UI. Topics don't show story-point totals.
- No backlog column.
- `+ Sprint` pre-fills: start on the first Monday after the previous sprint ends, end on the Friday of the following week (`SPRINT_END_OFFSET = 11`), same capacity, name `Sprint NN/YY` (number restarts each year).
- Quarter and month bars sit above the sprint headers.
- Capacity bar turns amber at 85% and red when over; in a product view other products' share is greyed out but still counts.
- Products are user-managed: `+ Product` next to the tabs; `Edit` (shown when a product tab is selected) renames, recolours or deletes. Deleting a product deletes its stories and the topics that belong only to it.

## Testing

There is no test suite. Validate changes like this:

1. `node --check app.js` for syntax.
2. Drive the real page in headless Chrome. Install `puppeteer-core` in a temporary folder outside the repo (don't add a `package.json` here) and point it at the system Chrome:
   ```
   mkdir -p /tmp/pa-test && cd /tmp/pa-test && npm init -y && npm i puppeteer-core@23
   ```
   Launch with `executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'` and open `file://<repo>/index.html`. Seed or inspect `localStorage['planning-assistant:v2']` with `page.evaluate`, accept `confirm()` dialogs via `page.on('dialog', d => d.accept())`, fail on any `pageerror` / console error, and take a screenshot to check the layout. Delete the temp folder afterwards.
3. Always include a run that loads data saved in the previous format, to prove migration still works.

## Git

- The user is `joaoviriatosantos`; commits use the GitHub no-reply email (already set in this repo's git config). Don't change the git identity.
- Commit with a short imperative subject (e.g. "Add quarter and month bars above the sprints").
- Only push or open pull requests when the user asks.

## Working with the user

João is a product owner, not a developer. Explain results in terms of what he'll see on the board, list any assumptions you made so he can correct them, and tell him how to open or refresh the app when something changes.
