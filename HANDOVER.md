# Handover

_Last updated: 2026-12-15 15:35 · branch `joaoviriatosantos-no-default-product-new-topic` · built on `0c0dbdc` · pushed to `main` (with this handover)_

## Goal
Make sprint planning quicker and the board easier to edit in place. Keep the board generic: no specific people, teams or products in the repo.

## Where the code is
- `main` is the only shared branch (see "Git" in AGENTS.md) and has everything below. There are no other branches on GitHub.

## Latest changes
- The New topic form now starts with no product ticked, in every view, including a single product's tab (`0c0dbdc`, one line in `epicForm`). Saving without a product still shows "Pick at least one product." Editing a topic keeps its current products ticked.
- Before that: the last row of the board shows a dashed `+ topic` button in place of the "No topic" label; it opens the New topic form and the new topic goes to the bottom of the list (`0e5ffca`, `b5d4466`).
- Earlier, all on `main`: app icon (`a9cc638`), capacity calculator with public holidays and half days (`d92ed7a`, `d213a31`), placeholder products A/B/C (`bde1d26`), `+ Product` in the toolbar (`ffaa8f7`). See STRUCTURE.md for how each works.

## In progress
- Nothing.

## Next steps
1. Idea, not started: import epics, stories, points and sprints from Jira instead of typing them in.

## Open questions
- No product ticked also applies inside a product tab, so a topic ticked for another product won't show in the current tab. The user hasn't confirmed this; the alternative is to keep the current tab's product ticked there.
- Calculator assumptions the user hasn't confirmed: weekdays only, rounding down, developers labelled "Developer 1, 2, …" rather than by name.
- Should products be reorderable? New products are added at the end of the tabs today.
- `+ Story` in the toolbar while viewing one product starts with "No topic". Keep that, or default to that product's top topic?

## Watch out for
- The browser saves plans per file path. Opening `index.html` from a session's temporary folder gives a separate plan that disappears with that folder. Open the board from the main checkout after `git pull`, and use Export for backups.
