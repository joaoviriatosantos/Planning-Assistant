# Handover

_Last updated: 2026-12-15 15:00 · branch `joaoviriatosantos-inline-add-topic` · built on `0e5ffca` · pushed to `main` (with this handover)_

## Goal
Make sprint planning quicker and the board easier to edit in place. Keep the board generic: no specific people, teams or products in the repo.

## Where the code is
- `main` is the only shared branch (see "Git" in AGENTS.md) and has everything below. There are no other branches on GitHub.

## Latest changes
- The last row of the board, which holds stories without a topic, now shows a dashed `+ topic` button instead of the "No topic" label. It opens the New topic form, and the new topic goes to the bottom of the list. In a product view it starts ticked for that product (`0e5ffca`, first version `b5d4466`). The row keeps a tooltip, "Stories in this row have no topic". The delete-topic warning now says stories move "to the last row, without a topic". The story form still offers "No topic".
- AGENTS.md: `HANDOVER.md` is now rewritten before every push to `main`, not only at the end of a session.
- Earlier, all on `main`: app icon (`a9cc638`), capacity calculator with public holidays and half days (`d92ed7a`, `d213a31`), placeholder products A/B/C (`bde1d26`), `+ Product` in the toolbar (`ffaa8f7`). See STRUCTURE.md for how each works.

## In progress
- Nothing.

## Next steps
1. Idea, not started: import epics, stories, points and sprints from Jira instead of typing them in.

## Open questions
- Calculator assumptions the user hasn't confirmed: weekdays only, rounding down, developers labelled "Developer 1, 2, …" rather than by name.
- Should products be reorderable? New products are added at the end of the tabs today.
- `+ Story` in the toolbar while viewing one product starts with "No topic". Keep that, or default to that product's top topic?

## Watch out for
- The browser saves plans per file path. Opening `index.html` from a session's temporary folder gives a separate plan that disappears with that folder. Open the board from the main checkout after `git pull`, and use Export for backups.
