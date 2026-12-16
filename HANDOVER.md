# Handover

_Last updated: 2026-12-16 11:00 UTC · branch `joaoviriatosantos-story-product-selection` · built on `df40f36` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Let users extend a story across consecutive sprints by dragging either side of its card, distributing its total points equally without duplicating the story.

## Where the code is
- The approved multi-sprint change (`df40f36`) and this handover are published directly to `main`. No remote feature branch or pull request is created.
- The branch was rebased onto `origin/main` before publishing; there were no newer remote changes.
- The earlier story-product edit (`afa3199`), UI refresh and plan-file behaviour remain. See `STRUCTURE.md` and `README.md`.
- The repository is public and includes `plan.json`. It is user data: do not inspect, edit, commit or test against it.

## Latest changes
- **Multi-sprint stories** (`df40f36`): a continuous card with left/right resize handles, total points and an equal per-sprint share. Both ends can extend or shrink in whole sprints; arrow keys work on focused handles, and Escape cancels an in-progress resize.
- The user chose automatic equal distribution, saw two proposal screenshots, and approved implementation and publication. One story remains one record with unchanged total points, product and topic.
- `storyRow()` uses a nested sprint grid and separate lanes for overlapping cards. Dragging the middle moves the whole duration; late drops shift the interval left to fit. The existing form's Sprint selector moves the starting sprint, preserving duration, and rejects starts too late to fit.
- Saved/exported data is version 4: `sprintId` is the start and `endSprintId` the end. Older stories remain single-sprint stories. Sprint deletion retains remaining covered sprints or moves a single-sprint story to a neighbour. See the invariants in `STRUCTURE.md`.
- Syntax and headless Chrome checks passed: pointer resize on both ends, shrinking, bounds, keyboard, Escape, persistence/reload, equal and fractional capacity shares, non-overlapping lanes, product filtering, cell creation, form editing, dragging, sprint deletion, old/v1 migration and invalid/reversed ranges. Linked-file writes and external reloads used browser-private storage, never the real `plan.json`. Temporary tooling and the server were removed.
- The repository-only UI approval rule remains in `AGENTS.md`: show 1-2 screenshots, then ask for approval. Approval authorizes applying and publishing to `main`, unless explicitly limited to local work.

## In progress
- Nothing.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge. Drag a card's side handle to extend it; drag its middle to move the whole interval.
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
