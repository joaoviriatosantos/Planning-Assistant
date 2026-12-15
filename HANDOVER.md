# Handover

_Last updated: 2026-12-15 17:48 · branch `joaoviriatosantos-no-default-product-new-topic` · built on `8ed740d` · pushed to `main` (with this handover)_

## Goal
Make sprint planning quicker and the board easier to edit in place, and let João and Domingos share the same plan (one at a time) through a file in the repository, with no online database. Keep the board generic: no specific people, teams or products in the code.

## Where the code is
- `main` is the only shared branch (see "Git" in AGENTS.md) and has everything below. There are no other branches on GitHub.
- The repository is now **private** and still owned by João's personal account. He wants to move it into the company organisation (Flutter-Global or ppb-internal) so colleagues can access it, but as a member he can't create repositories there: an org admin must either let him transfer it (Settings → Danger Zone → Transfer ownership) or create an empty repo that a session pushes the history into. After a move, update `origin` and the Copilot app project.

## Latest changes
- **Plan file** (`8ed740d`): `Link plan file` in the toolbar (Chrome and Edge only) links the board to a JSON file, meant to be `plan.json` at the repository root. Every change is written to it; a newer file (after `git pull`) is loaded when the window regains focus; if both sides changed, the board asks which to keep. See "Plan file" in STRUCTURE.md and "Sharing the plan through the repository" in README.md. New `choose()` dialog helper. Export and Import now share `serializePlan` / `parsePlan`.
- New topics start with no product ticked, in every view (`0c0dbdc`).
- AGENTS.md: `plan.json` is user data (never edited or committed by sessions), the handover check ignores `plan.json`-only commits, and testing step 4 explains how to test the plan file (stubbed pickers on localhost).

## In progress
- Nothing. `plan.json` doesn't exist yet: João creates it from his board the first time (`Link plan file` → `Create new file`), then commits and pushes it.

## Next steps
1. João tries the plan file with the real Chrome file picker (only simulated in tests) and creates `plan.json`; then Domingos opens it.
2. Move the repository into the company organisation once an admin allows it (see "Where the code is").
3. Idea, not started: import epics, stories, points and sprints from Jira instead of typing them in.

## Open questions
- Plan file assumptions not yet confirmed: file named `plan.json` at the repository root; the board keeps saving to browser storage too.
- No product ticked on new topics also applies inside a product tab, so a topic ticked for another product won't show in the current tab. Unconfirmed; the alternative is to keep the current tab's product ticked there.
- Calculator assumptions the user hasn't confirmed: weekdays only, rounding down, developers labelled "Developer 1, 2, …" rather than by name.
- Should products be reorderable? New products are added at the end of the tabs today.
- `+ Story` in the toolbar while viewing one product starts with "No topic". Keep that, or default to that product's top topic?

## Watch out for
- The browser saves plans per file path. Opening `index.html` from a session's temporary folder gives a separate plan that disappears with that folder. Open the board from the main checkout after `git pull`, and link `plan.json` there.
- The plan file can't be used from Safari or Firefox (the button is hidden there).
