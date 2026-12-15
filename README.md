# Planning-Assistant

A lightweight sprint planning board for teams that work across several products. Lay out topics by priority against your upcoming sprints, drop user stories into the grid, and see at a glance whether each sprint fits its capacity.

## Run it

No install or build step. Open `index.html` in a browser (double-click it, or `open index.html` on macOS).

Plans are saved automatically in your browser's local storage.

## How it works

The board assumes one team working across several products (a new board starts with Product A, Product B and Product C; rename them to your own): sprints and capacity are shared, a topic can belong to one or more products, and each story belongs to exactly one product.

- **All products (default view)**: every topic in one priority list, tagged and colour-coded by product. Click a product tab to see the roadmap for that product alone.
- **Products**: click `+ Product` in the toolbar (next to `+ Story`) to add one: give it a short name (e.g. `Mobile`, up to 12 characters) and a colour. It gets its own tab and can be ticked on any topic. With a product tab selected, click `Edit` to rename it, change its colour or delete it. Deleting a product also deletes its stories and the topics that belong only to it; topics shared with other products stay. There must always be at least one product.
- **Sprints** (columns): `+ Sprint` pre-fills the next sprint: starting the Monday after the last sprint ends and ending on the Friday of the following week, with the same capacity. It's named `Sprint NN/YY`: the next number in the year the sprint starts (restarting at `01` each new year). Click a sprint name to edit or delete it (its stories move to the next sprint).
- **Quarters and months**: two bars above the sprints show which quarter and month each sprint falls in. A month that starts mid-sprint starts partway through that sprint's column. The current quarter and month are highlighted.
- **Capacity**: type the team's story-point capacity directly in each sprint header. The bar shows how much each product takes; the totals turn amber at 85% and red when over. In a product view, other products' share is greyed out but still counts against capacity.
- **Capacity calculator**: click `Calculate` next to a sprint's capacity. Enter how many story points one team member delivers in a sprint, how many developers the team has, how many public holidays fall in the sprint, and each developer's own days off. Holidays and days off take whole or half days (`1`, `1,5` or `1.5`), so a half-day workshop counts too; each public holiday is a day off for every developer. It shows the expected capacity as you type, and `Use this capacity` sets it on the sprint. Only Monday to Friday count as working days. Each developer counts in proportion to the working days they're available, and the total is rounded down. The next sprint you calculate starts with the same points and team size, with no holidays or days off.
- **Topics** (rows): a theme of work, such as a Jira epic or a group of related tasks. Ordered by priority, most urgent at the top. Reorder by dragging the `⋮⋮` handle or using ▲ ▼ (in a product view this moves the topic relative to that product's other topics). A topic can span several products (tick them all); shared topics show every product badge and a multi-colour stripe, and appear in each of those product views with only that product's stories. Click `+ topic` at the bottom of the topic list to add a new one there; no product is ticked to start with, so tick at least one. Optionally add a Jira key (e.g. `ABC-123`) or a full link; set the Jira base URL in **Settings** so keys become clickable links.
- **Stories** (cards): short name + story points. Every story is planned in a sprint. Drag cards between sprints and topics (a story keeps its product if the topic it's dropped on covers it, otherwise it takes the topic's first product; in the story form, pick the product under the topic). Stories without a topic go in the last row, the one with the `+ topic` button. Hover over a cell and click `+ story` to add one there; click a card to edit or delete it.
- **Backup / share**: `Export` downloads all plans as JSON; `Import` restores them.
