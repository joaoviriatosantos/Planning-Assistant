# Handover

_Last updated: 2026-12-15 18:56 UTC · branch `joaoviriatosantos-ui-refresh-preview` · built on `137b4cb` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Give the planning board a friendlier, restrained professional appearance, preserving saved plans and the shared-file workflow.

## Where the code is
- `main` receives the approved UI (`137b4cb`) and this handover in this push. Session branches remain local; no PR.
- The repository is public and includes `plan.json`. It is user data: sessions must not edit, commit or test against it.

## Latest changes
- **UI refresh** (`137b4cb`): warm neutral surfaces, blue primary `+ Story`, quieter secondary actions, compact cards with product dots and plain point numbers. Existing product colours are unchanged.
- **Final user choices**: the corner says only centred `Topics`, with no summary or side bar; sprint headers omit `pts`; the current sprint uses a pale-blue column and solid blue `CURRENT` badge. Quarter/month bars stay neutral, without coloured underlines.
- Topic rows keep their product stripes. Reorder controls appear on hover or keyboard focus. Capacity is still directly editable. Real file linking and green save confirmation remain intact; no preview mocks were copied into the app.
- `README.md` and `STRUCTURE.md` describe the changes. No new dependencies, build step or data-model changes.
- Verified `node --check app.js`, `git diff --check`, and headless Chrome on the actual app: saved-plan/colour preservation, capacity and story editing, filtered Topics header, keyboard reorder visibility, v1 migration, screenshots, real private-storage file writes, green save feedback and external-file reload. Browser file pickers were simulated; the repository plan was not accessed.
- Earlier shared-file/save-feedback behaviour remains documented in `STRUCTURE.md` and `README.md`.

## In progress
- Nothing.

## Next steps
1. Pull `main` in the user's working copy and refresh `index.html` in Chrome/Edge. Reauthorize the linked file if the button says `Open plan.json`.
2. Collaborators should pull before editing, avoid simultaneous edits, then commit and push their own `plan.json` changes.
3. If repository ownership is to move to an organization, coordinate with an organization admin before changing the remote or app project.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Product-view defaults for new topics, capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- The interactive preview and screenshots live outside the repo in this session's artifacts. The preview simulates `plan.json` saving; the real app does not.
- The browser's file handle is associated with a file path; open the app from the working copy containing the linked plan.
- The board's file-conflict dialog does not resolve Git merge conflicts. File linking requires Chrome or Edge.
