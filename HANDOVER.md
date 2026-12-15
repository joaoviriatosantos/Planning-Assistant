# Handover

_Last updated: 2026-12-15 18:12 · branch `joaoviriatosantos-no-default-product-new-topic` · built on `06843a0` · pushed to `main` (with this handover)_

## Goal
Make sprint planning quicker and let João and Domingos share the plan one at a time through a repository file, without an online database. Give clear visual confirmation that each local file save succeeded.

## Where the code is
- `main` is the only shared branch and receives everything below with this handover. No other unmerged branches were found apart from this session's local branch.
- The repository is **public again**, still under João's personal account. He may move it into Flutter-Global or ppb-internal; an org admin must permit the transfer or create an empty destination repository. After a move, update `origin` and the Copilot app project.
- João's working copy is `~/Documents/Planning-Assistant`. He has created and pushed `plan.json` himself (`86c525d`). Sessions must never edit, commit or test against that live plan.

## Latest changes
- **Save confirmation** (`06843a0`): approved interactive draft implemented in the real app. `Saving…` while writing; one green outline lap and `✓ Saved` only after successful completion, then the filename returns. Tooltip keeps the last local save time and explains that commit/push is separate. Reduced motion uses a static outline; errors keep the existing warning.
- `app.js`: transient feedback in `planFile`, `clearPlanFileFeedback()`, `writePlanFile()` and `renderPlanFile()`. SVG outline and live label in `index.html`; animation in `styles.css`. README.md and STRUCTURE.md updated.
- Validated syntax and headless Chrome: real `file://` load with older-format migration; localhost OPFS test handles with delayed and failed close; saved bytes, one 1-second animation, 2.4-second reset, repeated saves, reduced motion, external-file reload, recovery and unlink. No page/console errors. Real browser file pickers remain simulated in automated tests. Temporary tooling removed.
- Earlier: shared plan file (`8ed740d`); new topics start with no product ticked in every view (`0c0dbdc`). See STRUCTURE.md for behaviour and README.md for sharing steps.

## In progress
- Nothing.

## Next steps
1. João runs `cd ~/Documents/Planning-Assistant && git pull`, refreshes Chrome and edits the board to see the new save confirmation. Reauthorize the file if the button says `Open plan.json`.
2. Domingos links the shared file on his computer. Keep pulling before editing and committing/pushing afterwards; never edit simultaneously.
3. Move the repository into the company organisation if still wanted, once an admin allows it.
4. Idea, not started: import epics, stories, points and sprints from Jira instead of typing them in.

## Open questions
- Which company organisation and transfer route, if still wanted?
- The board keeps saving to browser storage as well as the linked file; this assumption has not been explicitly confirmed.
- No product ticked on new topics also applies inside a product tab, so a topic ticked for another product won't show in the current tab. Unconfirmed; the alternative is to keep the current tab's product ticked there.
- Calculator assumptions the user hasn't confirmed: weekdays only, rounding down, developers labelled "Developer 1, 2, …" rather than by name.
- Should products be reorderable? New products are added at the end of the tabs today.
- `+ Story` in the toolbar while viewing one product starts with "No topic". Keep that, or default to that product's top topic?

## Watch out for
- `plan.json` is public while the repository is public; do not put confidential company information in it.
- The browser saves plans per file path. João should always open `~/Documents/Planning-Assistant/index.html` and link the plan in that same folder.
- A Git conflict is separate from the app's board/file choice dialog; do not promise that dialog resolves conflicting git edits.
- The plan file can't be used from Safari or Firefox (the button is hidden there).
