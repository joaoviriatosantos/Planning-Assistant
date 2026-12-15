# Handover

_Last updated: 2026-12-15 18:34 · branch `joaoviriatosantos-no-default-product-new-topic` · built on `c7dd07e` · not pushed · code merged into main_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep the lightweight sprint-planning board easy to use and share its plan between collaborators via a repository file, without an online database.

## Where the code is
- `main` contains all code through `c7dd07e`; the current branch matches `origin/main`. No other unmerged branches were found.
- The repository is public and includes `plan.json`. Treat that file as user data: do not edit it in sessions, and do not put confidential information in it.

## Latest changes
- **Save feedback** (`c7dd07e`): while writing the linked plan file, the toolbar button shows `Saving…`; after a successful local write, it shows `✓ Saved` with a single green outline animation, then returns to the filename. A tooltip shows the last local save time and clarifies that a GitHub push is separate. Errors do not show a success state.
- The feature and its tests are documented in `STRUCTURE.md`; user guidance is in `README.md`. The user-level `/handover` skill was also updated to avoid sensitive details, note that handovers may be stale, and support a requested focus for the next session.
- Headless Chrome checks covered old-plan migration, successful and failed writes, reduced motion, repeated saves, external file updates, unlinking and recovery. Browser file pickers were simulated in automated tests.

## In progress
- Nothing.

## Next steps
1. Pull the latest `main` in the user's working copy, refresh the app, and confirm the green save feedback appears when editing with the plan file linked.
2. Collaborators should pull before editing, avoid simultaneous edits, then commit and push `plan.json` when finished.
3. If repository ownership is to move to an organization, coordinate with an organization admin before changing the remote or app project.

## Open questions
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Product-view behavior for newly created topics, capacity-calculator assumptions, product reordering, and the default topic for `+ Story` in a product view remain unconfirmed; see the relevant notes in `STRUCTURE.md`.

## Watch out for
- The browser's file handle is associated with a file path; open the app from the same working copy that contains the linked plan.
- The board's file-conflict dialog does not resolve Git merge conflicts. Do not edit the plan simultaneously.
- File linking requires Chrome or Edge; Safari and Firefox hide the button.
