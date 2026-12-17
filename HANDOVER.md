# Handover

_Last updated: 2026-12-17 10:11 UTC · branch `joaoviriatosantos-planning-assistant-quality-improvements` · built on `7c863a5` · pushed to `main` with this handover · no uncommitted work_

> True as of this publication; check git and the Pages deployment before continuing.

## Goal
Keep topic markers on the same line when they have room, and stack only labels that would overlap.

## Where the code is
- Marker alignment (`7c863a5`) and this handover are published directly to `main`; no PR or remote feature branch.
- The fix was rebased onto `1a2270c`, preserving the other session's CI, MIT license, CSP and plan-input safeguards. SonarCloud remains removed.
- Pages uses the root of `main`: https://joaoviriatosantos.github.io/Planning-Assistant/. Check the latest deployment before assuming the hosted page is updated.
- See `STRUCTURE.md`, `README.md` and `AGENTS.md` for architecture, usage and contributor rules.

## Latest changes
- `packMarkerLines()` in `core.js` places date-ordered marker bounds in the first non-colliding line with an 8px gap.
- `layoutMarkers()` measures the rendered labels after the board is attached and visible; it sizes the marker band by lines used, not marker count. Rendering and window resize recompute the layout.
- Markers in different sprints can now align; overlapping labels still wrap, and later markers reuse available space. Dates, marker ordering, editing, 500ms tooltips and saved story lanes are unchanged.
- README and STRUCTURE describe the approved behavior. The user approved before/after examples covering both separated and overlapping labels.
- All 28 Node regressions, script syntax checks and targeted ESLint passed after the rebase.
- Headless Chrome verified actual label bounds, line gaps/band heights, remeasurement, deletion/repacking, unchanged points/ranges/lanes, hover/focus/edit/reload and v6 migration under the strict CSP, without browser errors.

## In progress
- Nothing locally; the approved change and continuity notes are pushed to `main`.

## Next steps
1. Check the quality workflow and Pages deployment after this push.
2. Pull `main` in the usual working copy and refresh the board; reload the hosted page after Pages has deployed.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for + Story remain unconfirmed; preserve the decisions in `STRUCTURE.md`.

## Watch out for
- Never inspect, edit, reformat, test against or commit the team's `plan.json`.
- Marker lines are transient layout, not saved plan data. Measure attached labels; estimating width from text length would mispack labels.
- Keep classic script order and CSSOM-generated layout/colours for direct-file use and CSP compatibility.
- Pages and local files have separate browser storage; hosting does not auto-fetch or synchronize the plan.
- Older app copies can still damage newer plans. Linked-file writes have no atomic compare-and-swap; one editor at a time.
