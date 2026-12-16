# Handover

_Last updated: 2026-12-16 11:24 UTC · branch `joaoviriatosantos-story-product-selection` · built on `274015d` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep the sprint planning board easy to use, with compact story cards and clear multi-sprint planning.

## Where the code is
- All work is published to `origin/main`; current branch `joaoviriatosantos-story-product-selection` is at the same commit before this handover update. No remote feature branch or pull request is created.
- Recent feature commits: `df40f36` (multi-sprint stories), `f5c3a32` (remove visible resize grips), and `dfde930` (compact story cards). Earlier story product editing: `afa3199`.
- Repository and product behaviour are documented in `STRUCTURE.md` and `README.md`; working and UI approval rules are in `AGENTS.md`.
- The repository is public and includes `plan.json`. It is user data: do not inspect, edit, commit or test against it.

## Latest changes
- Story cards show the title and product only. Their side zones remain invisible and use the horizontal resize cursor. Drag either side to adjust the inclusive sprint range; total points remain in the edit form and are divided equally across the sprints for capacity.
- Editing a story keeps its topic fixed and allows selecting one product from the topic. The sprint selector moves the range without changing its duration.
- Version-4 plans use `sprintId` and `endSprintId`; earlier plans normalize to single-sprint stories. See `STRUCTURE.md` for range, migration and capacity invariants.
- Headless Chrome verified resizing, points/capacity, story editing, compatibility with earlier saved plans and plan-file sync using browser-private storage. The actual `plan.json` was not used.
- User's UI workflow: show one or two screenshots, then ask for approval. Approval authorizes direct publication to `main` unless the user limits it to local work.

## In progress
- Nothing. Worktree is clean.

## Next steps
1. For future UI changes, show the proposed screenshot(s) and wait for approval before applying; approved proposals can be published directly to `main`.
2. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge to pick up published changes.
3. Treat `plan.json` as user data; after the user edits the shared plan, they commit and push it separately.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Earlier app versions do not support version-4 multi-sprint ranges and do not account for their capacity correctly.
- Adding or reordering sprints changes which intermediate sprints fall between a story's endpoints.
- A local plan-file save is not a GitHub push; the linked file is specific to the path the user selected. File linking requires Chrome or Edge.
