# Handover

_Last updated: 2026-12-16 10:13 UTC · branch `joaoviriatosantos-ui-refresh-preview` · built on `f32d537` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep the planning board easy to use, with a restrained professional UI and a clear, safe workflow for sharing its plan file through Git.

## Where the code is
- `main` contains the UI refresh (`137b4cb`) and a user plan-file update (`46e8d63`). The current branch was fast-forwarded to `main`, then to the newest handover-only commit (`f32d537`).
- No implementation is in progress. This handover is the only new change to publish.
- The repository is public and includes `plan.json`. It is user data: do not inspect, edit, commit or test against it.

## Latest changes
- **UI refresh** (`137b4cb`): warm neutral surfaces, blue primary `+ Story`, quieter secondary actions, compact cards with product dots and plain point numbers. Existing product colours and saved plans are preserved.
- User choices: the topic-column header says only centred `Topics`, with no side bar; sprint headers omit repeated `pts`; the current sprint uses a pale-blue column and solid blue `CURRENT` label; quarter/month bars remain neutral. Topic product stripes stay, and reorder controls show on hover or keyboard focus. See `STRUCTURE.md`.
- The app writes to the JSON file explicitly linked by the user, and separately to browser storage. A local `✓ Saved` confirms only the local file write; commit/push is a separate manual step.
- Clarified Git routine: a `git pull` is only needed when `origin/main` may contain changes missing from the local checkout (for example another collaborator's push or an app update). If the local checkout is already current, no new changes need pulling. Pull before editing shared work to avoid basing edits on a stale plan; commit and push the plan file after editing.
- UI and save behaviour are documented in `README.md` and `STRUCTURE.md`. UI behavior was verified in headless Chrome, including v1 migration and simulated linked-file save/reload; the real `plan.json` was not used in testing.

## In progress
- Nothing.

## Next steps
1. In the user's working copy, pull `main` before editing if GitHub may have newer changes; refresh `index.html` in Chrome/Edge. Reauthorize the linked plan file if the button says `Open plan.json`.
2. After editing the shared plan, commit and push `plan.json`. Avoid simultaneous edits; collaborators should pull before their own edit.
3. If repository ownership is to move to an organization, coordinate with an administrator before changing the remote or app project.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Product-view defaults for new topics, capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- The browser's file handle is associated with a file path; open the app from the working copy containing the linked plan.
- The board's file-conflict dialog does not resolve Git merge conflicts. Avoid simultaneous plan edits.
- File linking requires Chrome or Edge; Safari and Firefox hide the button.
