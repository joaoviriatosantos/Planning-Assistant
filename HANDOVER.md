# Handover

_Last updated: 2026-12-16 10:11 · branch `joaoviriatosantos-no-default-product-new-topic` · built on `46e8d63` · not pushed · code merged into main_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep the lightweight sprint-planning board easy to use and share its plan between collaborators via a repository file, without an online database.

## Where the code is
- `main` contains the UI refresh (`137b4cb`) and its handover (`79af639`); the current branch was fast-forwarded to `origin/main` at `46e8d63`. This latest commit changed only `plan.json`, which is user data.
- The repository is public and includes `plan.json`. Sessions must not inspect, edit, commit or test against that live plan, and it must not contain confidential information.

## Latest changes
- **UI refresh** (`137b4cb`): warm neutral surfaces, blue primary `+ Story`, quieter secondary actions, compact cards with product dots and plain point numbers. Existing product colours and saved plans are preserved.
- **User choices**: the topic-column header says only centred `Topics`; sprint headers omit repeated `pts`; the current sprint has a pale-blue column and solid blue `CURRENT` label; quarter/month bars remain neutral. Topic product stripes stay, and reorder controls show on hover or keyboard focus. See `STRUCTURE.md`.
- The earlier save confirmation remains: `Saving…`, a single green outline lap and brief `✓ Saved` only after a successful local file write; the tooltip distinguishes local save from GitHub push. Reduced motion is supported.
- `README.md` and `STRUCTURE.md` describe the UI and save behaviour. The user-level `/handover` skill was also updated to avoid sensitive details, warn that handovers may be stale, and allow a next-session focus.
- The UI refresh was validated in headless Chrome for appearance, interactions, colour/data preservation, old-format migration and linked-file save/reload behaviour. File pickers were simulated; session tests did not access the live `plan.json`.

## In progress
- Nothing.

## Next steps
1. In the user's working copy, pull the latest `main` and refresh `index.html` in Chrome or Edge. Reauthorize the linked plan file if the button says `Open plan.json`.
2. Collaborators should pull before editing, avoid simultaneous edits, then commit and push their own plan-file changes.
3. If repository ownership should move to an organization, coordinate with an administrator before changing the remote or app project.

## Open questions
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Product-view defaults for new topics, capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- The browser's file handle is associated with a file path; open the app from the working copy containing the linked plan.
- The board's file-conflict dialog does not resolve Git merge conflicts. Do not edit the plan simultaneously.
- File linking requires Chrome or Edge; Safari and Firefox hide the button.
