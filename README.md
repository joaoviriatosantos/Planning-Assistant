# Planning-Assistant

A lightweight sprint planning board for teams that work across several products. Lay out topics by priority against your upcoming sprints, drop user stories into the grid, and see at a glance whether each sprint fits its capacity.

## Run it

No install or build step. Open `index.html` in a browser (double-click it, or `open index.html` on macOS).

Plans are saved automatically in your browser's local storage. To share the plan with someone else, keep it in a file in the repository (see "Sharing the plan through the repository" below).

## How it works

The board assumes one team working across several products (a new board starts with Product A, Product B and Product C; rename them to your own): sprints and capacity are shared, a topic can belong to one or more products, and a story can belong to one product or be shared across all products of its topic.

- **All products (default view)**: every topic in one priority list, tagged and colour-coded by product. Click a product tab to see the roadmap for that product alone.
- **Products**: click `+ Product` in the toolbar (next to `+ Story`) to add one: give it a short name (e.g. `Mobile`, up to 12 characters) and a colour. It gets its own tab and can be ticked on any topic. With a product tab selected, click `Edit` to rename it, change its colour or delete it. Deleting a product also deletes stories assigned specifically to it and topics that belong only to it; shared topics and shared stories stay with the remaining products. There must always be at least one product.
- **Sprints** (columns): the current sprint has a pale-blue column and a solid blue `CURRENT` label; other columns stay neutral. `+ Sprint` pre-fills the next sprint: starting the Monday after the last sprint ends and ending on the Friday of the following week, with the same capacity. It's named `Sprint NN/YY`: the next number in the year the sprint starts (restarting at `01` each new year). Click a sprint name to edit or delete it (its stories move to the next sprint).
- **Quarters and months**: two neutral bars above the sprints show which quarter and month each sprint falls in. A month that starts mid-sprint starts partway through that sprint's column.
- **Capacity**: type the team's story-point capacity directly in each sprint header (hover or focus the number to see its input box). Values such as `16 / 40 · 24 free` are in story points, without repeating `pts`. The bar shows how much each product takes; the totals turn amber at 85% and red when over. In a product view, other products' share is greyed out but still counts against capacity.
- **Capacity calculator**: click `Calculate` next to a sprint's capacity. Enter how many story points one team member delivers in a sprint, how many developers the team has, how many public holidays fall in the sprint, and each developer's own days off. Holidays and days off take whole or half days (`1`, `1,5` or `1.5`), so a half-day workshop counts too; each public holiday is a day off for every developer. It shows the expected capacity as you type, and `Use this capacity` sets it on the sprint. Only Monday to Friday count as working days. Each developer counts in proportion to the working days they're available, and the total is rounded down. The next sprint you calculate starts with the same points and team size, with no holidays or days off.
- **Topics** (rows): a theme of work, such as a Jira epic or a group of related tasks. Ordered by priority, most urgent at the top. Reorder by dragging the `⋮⋮` handle or using ▲ ▼ (in a product view this moves the topic relative to that product's other topics). A topic can span several products (tick them all); shared topics show every product badge and appear in each of those product views with only that product's stories. Topic rows have no coloured side bars, matching the neutral **Topics** header. Click `+ topic` at the bottom of the topic list to add a new one there; no product is ticked to start with, so tick at least one. Optionally add a Jira key (e.g. `ABC-123`) or a full link; set the Jira base URL in **Settings** so keys become clickable links.
- **Topic markers**: click `+ marker` on a topic to add a named marker, choose a date within a sprint and a colour (green, orange or red). A compact rectangular card appears on that topic's row, positioned on the selected day. Hover over it to see the full date; click it to edit or delete it. Markers do not affect story points or sprint capacity.
- **Stories** (cards): short name and a product-colour dot (plus a product badge where a row mixes products). Points aren't shown on the card: set them in the story form; they count towards each sprint's capacity. A story starts in one sprint. Move the pointer to either side of its card: the cursor changes to a horizontal resize arrow, without showing any handles or bars. Drag there to extend or shorten the story across consecutive sprints; the card remains one story, with its total points divided equally among those sprints. For example, 12 points across three sprints counts as 4 in each sprint. You can also Tab to a side's resize control (shown by a keyboard focus outline) and use the left/right arrow keys; press Escape to cancel a resize. Drag the middle of the card to move the whole interval between sprints or topics, keeping its duration (a drop near the last sprint shifts the interval left if needed to fit). A story keeps its product if the new topic covers it, otherwise it takes that topic's first product. Stories without a topic go in the last row, the one with the `+ topic` button. Hover over a cell and click `+ story` to add one there; when creating a story, pick its topic under the product you want. Click a card to edit or delete it: its topic stays fixed, and the **Product** dropdown lets you choose one of that topic's products (or any product for a story without a topic). The **Sprint** selector moves the starting sprint, retaining the duration; choose an earlier sprint if the whole interval would not fit. `+ Story` is the primary toolbar button.
- **Backup / share**: `Export` downloads all plans as JSON; `Import` restores them.

### Arrange stories vertically

Drag the middle of a story card up or down within its topic to choose its row, without changing its sprints. A dashed **Move here** outline shows the destination. You can leave empty rows and align stories from different sprints; drop into the blank space below the cards to add another row. If the destination overlaps another story in the same sprints, that story moves down to the next free row. To use the keyboard, focus a card and press **Alt+Up** or **Alt+Down**.

Positions are saved with the plan and stay the same when switching product tabs. Stories hidden by a product filter still reserve their positions, so cards never overlap when returning to **All products**. Horizontal dragging still changes sprints and dragging into another topic still changes the topic. Use the same updated app version on every computer: older versions do not preserve manual row positions.

### Share a story across a topic's products

For a topic with several products, edit a story and choose **All topic products** in **Product** instead of a specific product. When creating a story, choose the topic under the **All topic products** group. Its card has a neutral dot and a **Shared** badge, and appears in every product view covered by that topic. It is still one story: points are divided equally among its sprints and then among the topic's products, never counted twice. For example, 8 points over two sprints and two products counts as 4 per sprint, split into 2 per product.

Shared stories follow the topic's current products. If only one product remains, the story belongs to that product. Moving a shared story into another multi-product topic shares it across that topic's products; moving it to a single-product topic assigns that product. Without a topic, it needs one product: dragging to the last row uses the current product view, or the old topic's first product in **All products**. Deleting the topic assigns its first product. Existing stories keep their product unless you explicitly choose sharing. Use the updated app everywhere: older versions cannot preserve shared assignments.

## Sharing the plan through the repository

The plan can live in a file, `plan.json`, in the repository folder, so whoever has access to the repository works on the same plan, one person at a time. Nothing is stored online other than in the repository itself. This needs **Chrome or Edge** (the `Link plan file` button doesn't appear in other browsers).

**The first time**, on each computer:
1. Get the latest version of the repository (`git pull`) and open `index.html` in Chrome or Edge.
2. Click `Link plan file` in the toolbar:
   - If `plan.json` is already in the repository folder, click `Open file` and pick it. The board loads it.
   - If not (the very first time anyone does this), click `Create new file` and save it as `plan.json` in the repository folder. Your current board is saved into it.
3. Allow the browser to edit the file when it asks.

From then on the button shows `✓ plan.json`, and every change on the board is saved to the file straight away.

While writing, the button shows `Saving…`. Once the file has been saved successfully, a green line travels once around the button and `✓ Saved` appears briefly, then returns to `✓ plan.json`. Hover over it to see the last save time. With reduced motion enabled, the green confirmation appears without animation. This confirms a save **on your computer**, not a push to GitHub; if saving fails, the button shows a warning instead.

**Every time you work on the plan:**
1. Before you start, `git pull` to get the other person's changes.
2. Open the board. If the button says `Open plan.json`, click it and allow access (browsers ask again on each visit). The board loads the latest file. If the board is already open, it picks up the pulled file as soon as you come back to its window.
3. When you finish, commit and push the file: `git add plan.json`, `git commit -m "Update plan"`, `git push`.

If both the file and the board in your browser changed since they were last in sync (for example, you edited before clicking `Open plan.json`), the board asks which one to keep. Click `✓ plan.json` to unlink the file or link a different one. If two people edit at the same time and both push, git reports a conflict on `plan.json`; avoid that by always pulling first and pushing when you finish.
