# Handover

_Last updated: 2026-12-16 11:22 UTC · branch `joaoviriatosantos-story-product-selection` · built on `dfde930` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep story cards compact and readable: title and product only, with sprint ranges changed by dragging the card's invisible side zones (resize cursor only).

## Where the code is
- The approved compact-card change (`dfde930`) and this handover are published directly to `main`. No remote feature branch or pull request is created.
- The branch was rebased onto `origin/main` before publishing; there were no newer remote changes.
- Cursor-only resizing (`f5c3a32`), multi-sprint stories (`df40f36`), fixed topics in story editing (`afa3199`), the UI refresh and plan-file behaviour remain. See `STRUCTURE.md` and `README.md`.
- The repository is public and includes `plan.json`. It is user data: do not inspect, edit, commit or test against it.

## Latest changes
- **Compact story cards** (`dfde930`): removed the "N sprints · X points / sprint" line and the "X total" points from cards (`storyCard`, dropped `storyRangeLabel`). Cards show only the title, product dot and, in mixed rows, a product badge. Padding returned to `8px 14px` (the 23px reserved for the old grips caused titles to wrap letter by letter); the invisible resize zones now span each side's full height. Points are still set in the story form and split equally into sprint capacity. The user approved a before/after screenshot.
- **No visible resize grips** (`f5c3a32`): side buttons are transparent in every state; only the `ew-resize` cursor shows the zones. Keyboard focus outlines and arrow-key resizing remain.
- Headless Chrome checks passed for this change: card text is only title + badge, no points/range elements, resize to three sprints, 4/7/4 capacity split, points still in the form, old-format (version 3) load, no console errors. The real `plan.json` was not used.
- **Multi-sprint behaviour** remains: one continuous card and one record; total points are divided equally across the inclusive sprint range. Both ends resize in whole sprints; Escape cancels. Dragging the middle moves the whole duration. Sprint deletion retains remaining covered sprints or moves single-sprint work to a neighbour.
- Prior checks for multi-sprint stories covered capacity, collision-free lanes, filtering, creation/editing/moving, sprint deletion, old/v1 migration, invalid/reversed ranges and private linked-file persistence/external reloads.
- The repository-only UI approval rule is in `AGENTS.md`: show 1-2 screenshots, then ask for approval. Approval authorizes applying and publishing to `main`, unless explicitly limited to local work.

## In progress
- Nothing.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge. Move the pointer to a card's side until it becomes a horizontal resize arrow, then drag; drag the middle to move the whole interval.
2. Follow the screenshot-and-approval rule in `AGENTS.md` before finalizing future UI changes.
3. After editing the shared plan, commit and push `plan.json`. Avoid simultaneous edits; collaborators should pull before their own edit.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Use the updated app when sharing version-4 plans; earlier app versions only display the starting sprint and do not account for multi-sprint capacity.
- Range endpoints reference sprint IDs. Adding or reordering sprints changes which intermediate sprints are covered, keeping the same total story points.
- A session commit does not update the user's usual working copy. Publish to `main`, then pull in that copy and refresh the browser.
- The browser's file handle is associated with a file path. A local `✓ Saved` confirms only the linked-file write, not a GitHub push.
- The board's file-conflict dialog does not resolve Git merge conflicts. File linking requires Chrome or Edge.
