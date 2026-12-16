# Structure

What the Planning Assistant does and how it's built. Keep this up to date whenever a feature, the data model or the code layout changes. For how to *use* the app, see `README.md`; for the rules of working on it, see `AGENTS.md`.

## What it is

A sprint planning board for one team that works across several products (a new board starts with three placeholder products; users rename, add and delete them in the app). Topics are listed by priority on the left, sprints run across the top, and story cards sit in the grid and are dragged between sprints and topics. It's a lightweight way to show stakeholders the plan, without a calendar view in a tool like Jira.

## Features

Each feature lists how it behaves and where it lives in `app.js`. The behaviours marked **(decision)** were chosen deliberately by the project owner; don't change them without asking.

- **Views** (`renderViews`): the board opens on **All products** (decision); each product tab filters to that product's topics and stories. The current view is the `view` variable (`ALL` or a product id), not saved.
- **Products** (`productForm`, `deleteProduct`, `productUsage`, `renderProductStyles`): user-managed. `+ Product` in the toolbar, next to `+ Story` (decision), adds one (name up to 12 characters, unique, not "All"; colour suggested from `PRODUCT_COLOURS`); the current view stays as it was (decision). `Edit` appears on the selected product's tab to rename, recolour or delete. Deleting a product deletes its stories and the topics that belong only to it; shared topics just lose that product. The last product can't be deleted.
- **Sprints** (`sprintForm`, `sprintHeader`): columns sorted by start date. The current sprint uses a pale-blue background throughout its header and cells, with a solid blue `CURRENT` label; other sprints stay neutral (decision). `+ Sprint` pre-fills (decision): start on the first Monday after the previous sprint ends, end on the Friday of the following week (`SPRINT_END_OFFSET = 11`), the previous capacity, and the name `Sprint NN/YY` (`nextSprintName`; NN restarts each year). Deleting a sprint retains each story's remaining covered sprints; a story only in the deleted sprint moves to the next sprint (or the previous one if it was last). Deleting the only sprint deletes its stories.
- **Capacity** (`loadBlock`): one team capacity per sprint, typed in the sprint header. The bar is split by product; amber at 85%, red when over (decision). In a product view other products' share is greyed out but still counts.
- **Capacity calculator** (`capacityCalculator`, `workingDays`, `expectedCapacity`, `calcDefaults`): the `Calculate` link in a sprint header asks for points per team member per sprint, team size (1–`MAX_TEAM_SIZE` = 50), public holidays in the sprint and days off per developer, and sets `sprint.capacity` to ⌊Σ perPerson × max(0, working − holidays − off) / working⌋ (decision: rounded down; a holiday is a day off for every developer). Working days are Monday to Friday between the sprint dates. Holidays and days off are whole or half days typed with a dot or comma (`parseDays`, decision); days off per developer are capped at working − holidays. The inputs are saved as `sprint.capacityCalc` and pre-fill the dialog next time; a sprint with no calculation starts from the latest earlier calculated sprint's points and team size, with zero holidays and days off. Typing the capacity by hand still works and keeps `capacityCalc`.
- **Quarter and month bars** (`timeline`, `timelineSegments`, `columnPos`): two neutral bars above the sprint headers, labels centred; a month starting mid-sprint starts partway through that column (decision). No coloured current-period underlines (decision).
- **Topics** (`epicForm`, `epicCell`, `placeEpic`): what Jira calls epics are called **topics** in the UI (decision). Rows in one global priority order, reordered by drag (`⋮⋮`) or ▲ ▼. Besides `+ Topic` in the toolbar, a `+ topic` button in place of the "No topic" label (the last row) opens the same form (decision); the form starts with no product ticked, in every view (decision), and saving needs at least one. New topics go to the bottom of the list. A topic can belong to several products (multi-colour stripe, a badge per product). Optional Jira key or URL, turned into a link with the Jira base URL from Settings (`epicLink`). Topics don't show point totals (decision).
- **Stories** (`storyForm`, `storyCard`, `storyRow`, `storyRange`, `resizeStory`, `moveStory`): one continuous card across one or more consecutive sprint columns, with total points and an equal per-sprint share (decision). There is no backlog (decision). Both side handles resize the range in whole sprints using pointer events; arrow keys on a focused handle also resize, and Escape/pointer cancellation discards an in-progress resize. Points, product and topic are unchanged by resizing. `storyRow` uses a nested grid with background drop cells; overlapping stories are placed in separate lanes. Headers count each covered story's total divided by its sprint count, including in filtered product views. Moving the card preserves its duration, clamping the start so the full range fits; the story form's Sprint selector also preserves duration, but rejects a start too late to fit. New stories use a topic selector grouped by product. Editing keeps the topic fixed and offers a single-product selector limited to that topic's products (all products without a topic), regardless of the view (decision). Saving validates product membership and the selected sprint. Dragging onto another topic keeps the story's product if that topic has it, otherwise it takes the topic's first product (`productFor`). Stories without a topic sit in the last row, labelled with the `+ topic` button.
- **Settings** (`settingsForm`): the Jira base URL.
- **Export / Import** (`exportData`, `importData`): the whole plan as JSON (`serializePlan` / `parsePlan`); import replaces everything after a confirmation.
- **Plan file** (`planFile`, `planFileClicked`, `syncPlanFile`, `savePlanFile`, `checkPlanFile`): the plan can be linked to a JSON file, meant to be `plan.json` in the repository, so it's shared through git rather than an online database (decision). Uses the File System Access API, so only Chrome and Edge; the toolbar button is hidden elsewhere. The file handle is kept in IndexedDB (`planning-assistant` database, `handles` store) and the browser asks for access again on each visit (button `Open plan.json`, highlighted). While connected (`✓ plan.json`), every `commit()` also writes the file, in the export format. `PLAN_FILE_SYNC_KEY` in localStorage keeps the file text and the board as they were when last in sync: on connecting, or when the file's `lastModified` changes (checked when the window regains focus and before each write), whichever side changed wins; if both did, `choose()` asks which to keep. An unreadable file is never overwritten (button `⚠ plan.json`). The board still saves to localStorage as before.
- **Demo data** (`loadDemo`): offered on the empty board; four sprints of sample topics and stories across the three default products (re-adds any of them that were deleted).

The plan file button shows `Saving…` during a write, then `✓ Saved` for 2.4 seconds after successful completion, with a green outline tracing once in 1 second (decision). It returns to the filename and keeps the last local save time in its tooltip; saving is not a GitHub push. Reduced motion uses a static outline. `clearPlanFileFeedback()` resets feedback when switching files, loading an external plan or reporting an error; merely loading an unchanged file does not show a save confirmation. These states are transient, not part of the plan data.

The visual theme in `styles.css` uses warm neutrals, an ink-blue action colour, lighter borders and compact cards with product-colour dots and plain point numbers. `+ Story` is the primary toolbar action. The topic-column header says only **Topics**, centred, with no side stripe or summary (decision); topic rows keep their product stripes. Reorder controls appear on hover or keyboard focus. Story resize controls stay transparent in all pointer states: only the `ew-resize` cursor indicates the side zones, with no visible bars or grips (decision). Native buttons retain their keyboard focus outline and arrow-key behaviour. Sprint headers omit repeated `pts` units (decision); capacity remains editable. Existing product colours and all saved plan data are preserved.

## Files

No build step, no dependencies, no framework. `index.html` is opened directly in a browser (`file://`).

- `index.html`: static shell: toolbar (icon and name, product tabs in `#products`, action buttons), `#board`, the `#empty` state, and one `<dialog>` reused by every form.
- `app.js`: all logic in one file, in `// ---------- Section ----------` blocks: State, Helpers, Dialog/forms, Product, Sprint, Capacity calculator, Epic (topic), Story, Drag and drop, Rendering, Settings/import/export/demo, Plan file, Wire up.
- `styles.css`: all styling, using CSS custom properties. Product colours are not in here (see below).
- `icon.svg`: the app icon, used as the browser-tab icon and in the toolbar next to the name.
- `plan.json` (once created by a user): the team's shared plan, written by the app through the plan file link. It's user data, not code.

## How the code works

- **Rendering is "rebuild everything"**: change `state`, then call `commit()` (enforces invariants, saves to localStorage and the linked plan file, re-renders) or `render()` for view-only changes.
- **DOM** is built with the `h(tag, props, ...children)` helper (`onX` props become listeners, `dataset` and `class` are supported, `null`/`false` children are skipped).
- **Forms** go through `openForm({ title, fields, onSave, onDelete, deleteConfirm })`. Field types: text, number, date, url, color, `select` (options may have a `group`) and `checks` (checkbox list). `onSave` returns an error string to keep the dialog open, or nothing to save and close. For a message with a choice of buttons, use `choose({ title, text, choices })`, which resolves with the clicked button's value (or null if dismissed).
- **Drag and drop** uses native HTML5 events; the `drag` variable holds `{ type: 'story' | 'epic', id }` while dragging.
- **Product colours are generated CSS**: `renderProductStyles()` writes `[data-product="<id>"] { --product; --product-soft }` into `<style id="product-colours">`. Put `data-product` on an element and use `var(--product)` / `var(--product-soft)` in CSS.
- **Dates** are ISO `YYYY-MM-DD` strings in local time, handled with `parseISO` / `toISO` / `addDays` (never `new Date('YYYY-MM-DD')`, which parses as UTC).

## Data model

Saved in `localStorage` under `planning-assistant:v2` (`planning-assistant:v1` is a legacy key still read and migrated by `migrateV1`). Export files and `plan.json` are the same JSON plus a `version` field (currently 4). `normalizeState()` runs on load, on import and when the plan file is loaded, and upgrades older shapes.

```
{ jiraBaseUrl, products: [{ id, name, color }], sprints: [{ id, name, start, end, capacity, capacityCalc? }],
  epics: [{ id, name, products: [productId], jira }], stories: [{ id, title, points, epicId, product, sprintId, endSprintId }] }
```

Invariants:
- Topics are stored as `epics` and stories reference `epicId`, for compatibility with older plans; only the UI says "topic".
- Products have a stable `id` (what topics and stories reference) and an editable `name` and `color`. The defaults (`DEFAULT_PRODUCTS`) are Product A, B and C; new ones get a random `uid()`. Display names with `productName(id)`, never the raw id. There is always at least one product. Plans saved without a `products` list get one rebuilt from the product ids their topics and stories use (`productsInUse`), named after those ids. A plan with no products gets the defaults.
- One team, one set of sprints: capacity is per sprint, not per product.
- `capacityCalc`, when present, is `{ perPerson > 0, daysOff: [non-empty list of numbers ≥ 0], holidays ≥ 0 }`; `normalizeState` drops an invalid one and sets a missing `holidays` to 0.
- A topic has one or more products; a story has exactly one, which must be one of its topic's products. Stories without a topic have `epicId: null`.
- Every scheduled story has a start (`sprintId`) and end (`endSprintId`), covering all sprints between them in start-date order. `points` remains the total, never a per-sprint value. Old stories without `endSprintId` remain single-sprint stories. `scheduleOrphans()` enforces valid endpoints on normalization and every commit: missing starts use the usual default sprint, missing ends use the start, and reversed endpoints are reordered. Adding or reordering sprint dates changes which intermediate sprints are covered; total points remain unchanged.
- Topic priority is the array order of `state.epics`, shared by all views.
