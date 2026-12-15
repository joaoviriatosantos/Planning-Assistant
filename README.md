# Planning-Assistant

A lightweight sprint planning board for product owners. Lay out epics by priority against your upcoming sprints, drop user stories into the grid, and see at a glance whether each sprint fits its capacity.

## Run it

No install or build step. Open `index.html` in a browser (double-click it, or `open index.html` on macOS).

Plans are saved automatically in your browser's local storage.

## How it works

The board assumes one team working across GBS, GBM and TTS: sprints and capacity are shared, epics belong to a product.

- **All products (default view)**: every epic in one priority list, tagged and colour-coded by product. Use the **GBS / GBM / TTS** tabs to see the roadmap for a single product.
- **Sprints** (columns): `+ Sprint` pre-fills the next sprint: starting the Monday after the last sprint ends and ending on the Friday of the following week, with the same capacity. It's named `Sprint NN/YY`: the next number in the year the sprint starts (restarting at `01` each new year). Click a sprint name to edit or delete it (its stories move to the next sprint).
- **Capacity**: type the team's story-point capacity directly in each sprint header. The bar shows how much each product takes; the totals turn amber at 85% and red when over. In a product view, other products' share is greyed out but still counts against capacity.
- **Epics** (rows): ordered by priority, most urgent at the top. Reorder by dragging the `⋮⋮` handle or using ▲ ▼ (in a product view this moves the epic relative to that product's other epics). Add a Jira key (e.g. `GBS-123`) or a full link; set the Jira base URL in **Settings** so keys become clickable links.
- **Stories** (cards): short name + story points. Every story is planned in a sprint. Drag cards between sprints and epics (a story takes the product of the epic it's dropped on). Hover over a cell and click `+ story` to add one there; click a card to edit or delete it.
- **Backup / share**: `Export` downloads all plans as JSON; `Import` restores them.
