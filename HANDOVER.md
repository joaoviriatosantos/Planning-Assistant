# Handover

_Last updated: 2026-12-16 16:10 UTC · branch `joaoviriatosantos-planning-assistant-quality-improvements` · built on `8ad9f58` · pushed to `main` with this handover_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Improve maintainability, regression coverage, documentation and newer-format safety without dependencies or a build step, and ship the user's screenshot-approved marker redesign.

## Where the code is
- Commit `8ad9f58` and this handover are on `origin/main`; no PR or remote feature branch was created.
- See `STRUCTURE.md` for architecture and saved-plan invariants, `README.md` for usage and the glossary, and `AGENTS.md` for contributor rules and test commands.

## Latest changes
- `app.js` was split into classic scripts loaded in order: `core.js` (pure plan logic), `app.js` (UI), `plan-file.js` (linked-file sync), `startup.js` (wiring). Direct `file://` use still works.
- New dependency-free regressions: `node --test tests/*.test.cjs` (20 tests: migrations, normalization, shared stories, lanes, capacity, persistence safety).
- Plan format version 7 now also covers browser storage. Future or malformed versions are rejected before loading or writing: browser data locks the board, linked files disconnect without being modified, imports are refused.
- Startup now initialises date helpers before restoring a saved plan.
- Markers: `+ marker` sits beside `+ story` in each topic's sprint cell (not under the topic name) and defaults to that sprint's start. Labels are compact, text-only and sized to their text. The date tooltip appears after 0.5 s on hover, immediately on keyboard focus; Escape hides it.
- Docs: v7 corrected, glossary added to README, README/STRUCTURE de-duplicated, handover cadence limited to meaningful transitions and pushes.
- Verified with the Node suite and headless Chrome (v6 migration, v7 editing, future-version rejection, linked-file save, marker interactions), no browser errors.

## In progress
- Nothing; the work is pushed and the workspace is clean.

## Next steps
1. In the usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge.
2. Make sure everyone who edits the plan pulls this version before editing again.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Older app copies don't have the newer-format guard and can still drop markers, shared stories or lanes when saving. Update every copy.
- Keep the script order in `index.html`; `core.js` must load before `app.js`.
- File System Access has no atomic compare-and-swap; keep to one editor at a time.
- The repository is public. Never inspect, edit, commit or test against the team's `plan.json`.
