# Handover

_Last updated: 2026-12-16 14:10 UTC · branch `joaoviriatosantos-topicos-sem-barras` · built on `a4032da` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Allow stories to belong to all products of their topic without duplicating cards or team capacity.

## Where the code is
- This session publishes its approved changes and this handover directly to `origin/main`. No remote feature branch or pull request is created.
- Latest feature commits: `a4032da` (shared stories), `58e9251` (manual vertical placement) and `d5b9d23` (remove topic side bars).
- See `STRUCTURE.md` for features and data invariants, `README.md` for usage and `AGENTS.md` for contributor rules.

## Latest changes
- Multi-product topics offer **All topic products** in the story editor and in a new-story topic group. Shared cards have a neutral dot and **Shared** badge and appear in each relevant product filter, remaining one story.
- The user chose equal division of shared points among topic products, keeping team load unchanged, and approved the screenshots and direct publication.
- Version-6 plans use `story.product: null` for sharing. `storyProducts()` resolves membership for filters and capacity. Existing valid assignments, sprint ranges, points and manual lanes stay unchanged.
- `scheduleOrphans()` now also enforces product membership on normalization and every commit. Shared stories follow topic edits and remaining products after product deletion; one remaining product becomes a specific assignment. See `STRUCTURE.md` for movement and topic-deletion rules.
- Manual vertical story positioning and neutral topic rows from the earlier work remain intact.
- Headless Chrome exercised shared/specific creation and editing, membership filters, exact two-way and fractional three-way capacity splits, topic edits, product/topic deletion, cross-topic/no-topic moves, native multi-sprint drag, keyboard lanes/resizing, validation, reload and export/import.
- The prior lane/migration scenarios still pass, including v5 assignments and v4/v3/v1 saved plans. Syntax and whitespace checks passed.
- Linked-file checks used browser-private storage: version-6 shared assignments and lanes survive writes/reconnection; externally changed v5/v6 files update membership and capacity on focus. The repository's `plan.json` was not used.

## In progress
- Nothing; the approved changes are complete.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge.
2. To share an existing story, edit it and choose **All topic products**; nothing is converted automatically.
3. Use the same updated app on every computer. For future UI changes, show screenshots and wait for approval before applying and publishing.
4. Keep `plan.json` separate: users commit and push their own plan data.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Older app versions cannot preserve shared assignments. Versions before v5 ignore manual lanes, and versions before v4 lack multi-sprint support.
- Blank lanes are intentional and are not compacted after a move or deletion. The blank space below cards offers one further lane per drop.
- Removing a shared story's topic requires a specific product; deleting the topic assigns its first product and explains that in the confirmation.
- A local plan-file save is not a GitHub push; file linking requires Chrome or Edge.
- The repository is public. Do not inspect, edit, commit or test against the team's `plan.json`.
