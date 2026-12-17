# Planning-Assistant

A lightweight sprint planning board for one team working across several products. Arrange topics by priority, put stories into upcoming sprints, and see whether the plan fits the team's capacity.

## Run it

No install or build step. Open `index.html` in a browser (double-click it, or `open index.html` on macOS). Keep all the accompanying JavaScript and CSS files in the same folder.

Or open [the hosted board on GitHub Pages](https://joaoviriatosantos.github.io/Planning-Assistant/). It runs the latest published version on `main`. Hosting does not upload your browser's plan or automatically open the public `plan.json`; use Import or Link plan file as before. Local files and the hosted site have separate browser storage, so Export/Import transfers your board between them.

Plans save automatically in your browser. Use **Export** for a JSON backup and **Import** to replace the board from a backup. To share through git, [link a plan file](#sharing-the-plan-through-the-repository).

## Glossary

| Term | Meaning |
|---|---|
| Product | An area of work with its own colour and board tab. A new board has three placeholders you can rename. |
| Sprint | A dated column of work for the whole team. |
| Topic / epic | A priority row grouping related stories. The UI says **topic**; Jira and older saved data may say **epic**. |
| Story | One card with a total story-point estimate, scheduled across one or more sprints. |
| Shared story | One story belonging to all the products on its topic, not a separate copy for each product. |
| Lane | A saved vertical position within a topic, so stories can line up across sprints. |
| Marker | A named, coloured date on a topic, such as a production release; it consumes no capacity. |
| View | **All products** or one product tab; filtering does not change the saved plan. |
| Capacity | The team's available story points for a sprint, shared by every product. |
| Plan file | A linked JSON file, normally `plan.json`, used to share the board through git. |
| Decision | A deliberately chosen behaviour recorded in `STRUCTURE.md`; contributors must ask before reversing it. |

## Plan work

1. **Set up products.** Select a product tab and click **Edit** to rename, recolour or delete it. **+ Product** adds another (name up to 12 characters). There must always be at least one product.
2. **Add sprints.** **+ Sprint** suggests the next two-week sprint and copies the previous capacity. Click a sprint's name to edit its dates or delete it. The current sprint is highlighted; quarter and month bars help you read the timeline.
3. **Add topics.** Use **+ Topic**, or **+ topic** at the bottom of the board. Tick at least one product. Optionally enter a Jira key or URL; **Settings** supplies the base URL for keys. Reorder topics with the drag handle or arrow buttons.
4. **Add stories.** Use **+ Story**, or hover over a cell and click **+ story**. Choose a topic under the product you want, and enter the total points. Click a card to edit or delete it; its product can change, while its topic stays fixed in the form.

Deleting a product also deletes its specific stories and topics belonging only to it; shared work stays with the remaining products. Read deletion confirmations before proceeding.

### Move and resize stories

Drag the middle of a card to another sprint or topic. Its duration stays the same; a drop near the last sprint shifts it left if necessary to fit. A story keeps its product when the destination topic supports it.

Move the pointer to either side of a card until the horizontal resize cursor appears, then drag to extend or shorten it. There are no visible resize bars. Alternatively, Tab to a side control and use Left/Right; Escape cancels a resize. Points are divided equally: 12 points across three sprints counts as 4 in each.

Drag up or down within the topic to choose a lane. The dashed **Move here** outline previews the position. Empty lanes are allowed; overlapping stories move down to make room. Keyboard users can focus a card and press **Alt+Up/Down**. Product tabs preserve these positions, including space reserved for hidden stories.

### Share a story

For a topic covering several products, choose **All topic products** in the story's **Product** dropdown, or choose its topic under that group when creating it. The card gets a **Shared** badge and appears in each associated product view.

Points are never counted twice: 8 points over two sprints and two products counts as 4 per sprint, split into 2 per product. Shared stories follow changes to their topic's products. A story without a topic must belong to one product.

### Set capacity

Type the team's available points in each sprint header, or click **Calculate**. Enter points per team member, team size, public holidays and individual days off. Whole and half days are accepted (`1`, `1.5` or `1,5`). **Use this capacity** applies the result; future calculations remember the points and team size.

The header shows planned points and remaining capacity. Amber means at least 85% used; red means over capacity. The bar splits the team load by product. A product tab greys out other products' shares but still counts them.

### Add topic markers

Hover over a sprint cell in a topic's roadmap row and click **+ marker**, beside **+ story**. Keyboard users can Tab to the same buttons; touch devices show them without hovering. The new marker belongs to that topic and starts with that sprint's first date. Enter a name, adjust the date within a sprint and pick green, orange or red.

The compact text-only label sizes to its name, without a dot. Hover for **0.5 seconds** to see its date, or focus it with the keyboard to see the date immediately; Escape hides the tooltip. Click the label to edit or delete it. The row without a topic only offers **+ story**, because markers must belong to a topic.

## Sharing the plan through the repository

The plan can live in `plan.json` in the repository folder, so everyone works on the same plan **one person at a time**. This needs **Chrome or Edge**; other browsers hide the file-linking button.

**First time on each computer:**

1. Get the latest repository (`git pull`) and open `index.html`.
2. Click **Link plan file**. Choose **Open file** for an existing `plan.json`, or **Create new file** to save the current board into a new one.
3. Allow the browser to edit it.

The button then shows **✓ plan.json** and board changes save to the file. **Saving…** followed by **✓ Saved** confirms a save on your computer, **not a GitHub push**. Hover for the last save time; a warning means saving failed.

**Every time you work on the plan:**

1. Run `git pull` before editing.
2. Open the board. If prompted, click **Open plan.json** and allow access again. An already-open board checks for pulled changes when you return to its window.
3. When finished, share your plan changes: `git add plan.json`, `git commit -m "Update plan"`, then `git push`.

If both the browser board and file changed, the app asks which to keep. Click **✓ plan.json** to unlink it or choose another file. Avoid simultaneous editing: git conflicts still need to be resolved outside the app.

### Keep every computer up to date

The app rejects a plan from a newer format before importing, loading or overwriting it. Update the repository and reload the page before trying again. A newer plan saved in browser storage locks the board instead of replacing that data; a newer linked file shows a warning and is disconnected from automatic saves.

These safeguards only exist in this and later app releases. Previously downloaded older apps cannot be retroactively protected and may still lose markers, shared assignments or lanes when saving. Update every copy before editing shared plans, and keep exported backups.

Imports and linked files must be JSON plans no larger than **10 MiB**. Safety limits are 100 products, 500 sprints, 1,000 topics, 5,000 stories, 200 markers per topic and 50 people in a saved capacity calculation. Names/titles allow up to 500 characters (new product names still allow 12); identifiers allow 200 and links 2,048. Sprint dates must be valid, ordered and span at most 10 years; points/capacity must be finite numbers between 0 and 1,000,000 and lanes between 0 and 10,000. Invalid plans are refused rather than silently shortened. Invalid browser plan data locks editing and preserves the original; restore a valid backup or update the app. Jira links only use HTTP/HTTPS without embedded credentials.

The page's Content Security Policy blocks third-party scripts, styles, images, network requests, embedded objects and form submissions. Dynamic product colours and board positioning still work. Export downloads do not require relaxing the policy. The repository and its `plan.json` remain public by choice; do not put confidential information or credentials in them.

## Contributor reference

See [STRUCTURE.md](STRUCTURE.md) for architecture, format invariants and deliberate behaviour decisions, and [AGENTS.md](AGENTS.md#testing) for contributor rules and the rerunnable regression commands. Node.js is needed only for development checks, not to use the board.

### Automatic checks and SonarCloud setup

Pushes and pull requests to `main` run syntax checks, regression tests and ESLint. The linter is installed only in a temporary CI directory; the app still has no dependencies, package manifest or build step. GitHub CodeQL default setup scans JavaScript separately. Dependency alerts, automatic security updates, secret scanning and push protection are enabled in repository settings. The software uses the [MIT license](LICENSE).

SonarCloud is optional until configured; its workflow reports a skipped scan without failing checks when configuration is missing:

1. Sign in to [SonarQube Cloud](https://sonarcloud.io) with GitHub, create or choose an organization, and import `joaoviriatosantos/Planning-Assistant` as a public project.
2. Turn off **Automatic Analysis** in the project's **Administration > Analysis Method**, since this repository uses CI-based analysis.
3. In your SonarCloud account's **My Account > Security**, generate an analysis token. In GitHub **Settings > Secrets and variables > Actions > Secrets**, add it as the repository secret **SONAR_TOKEN**. Never paste the token into code, issues or chat.
4. In GitHub **Settings > Secrets and variables > Actions > Variables**, set **SONAR_ORGANIZATION** to the actual SonarCloud organization key and **SONAR_PROJECT_KEY** to the imported project's key.
5. After publishing these workflows to `main`, run **Actions > SonarCloud > Run workflow**, or push a change. Fork pull requests without access to the secret skip the scan. SonarCloud will fail its scan job for real configuration/analysis errors once enabled.
