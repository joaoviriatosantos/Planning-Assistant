# Handover

_Last updated: 2026-12-16 11:42 UTC · branch `joaoviriatosantos-topicos-sem-barras` · built on `58e9251` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Let users arrange stories vertically within their topics without changing their sprint ranges.

## Where the code is
- This session publishes its approved changes and this handover directly to `origin/main`. No remote feature branch or pull request is created.
- Latest feature commits: `58e9251` (manual vertical story placement) and `d5b9d23` (remove topic side bars).
- See `STRUCTURE.md` for features and data invariants, `README.md` for usage and `AGENTS.md` for contributor rules.

## Latest changes
- Drag a card's centre up/down to choose its lane, leaving spaces or aligning cards across sprints. A dashed "Move here" preview marks the destination. Alt+Up/Down on a focused card also moves it vertically.
- The grabbed column offset is preserved for multi-sprint cards, so vertical movement keeps their sprint ranges. Horizontal and cross-topic movement still work.
- Positions persist in version-5 plans through a zero-based `story.lane`. `assignStoryLanes()` runs through normalization and every commit; old plans receive their previous first-free-lane layout. Selected cards win collisions and other overlapping cards move downward.
- Filtered-out products still reserve lanes; switching product tabs does not repack the board. Product badges, points and capacity calculations remain unchanged.
- Topic rows have no coloured side bars, matching the Topics header.
- The user approved both screenshot proposals and direct publication.
- Headless Chrome exercised native drag/drop (including grabbing a multi-sprint card in its second column), collision handling, keyboard placement/focus, editing/resizing, multiline hit testing, filtered views, cross-topic/no-topic moves, saved positions after reload and export/import, v4/v3/v1 migration and invalid lanes. Syntax and whitespace checks passed.
- Linked-file checks used browser-private storage: version-5 writes, reconnection after reload and externally changed lane positions loaded on focus. The repository's `plan.json` was not used.

## In progress
- Nothing; the approved changes are complete.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge.
2. Use the same updated app on every computer to preserve manual story positions.
3. For future UI changes, show proposed screenshots and wait for approval before applying and publishing.
4. Keep `plan.json` separate: users commit and push their own plan data.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Older app versions ignore manual lanes and can lose the arrangement when saving. Versions before v4 also lack multi-sprint support.
- Blank lanes are intentional and are not compacted after a move or deletion. The blank space below cards offers one further lane per drop.
- Adding or reordering sprints changes the intermediate sprints covered by a story's endpoints.
- A local plan-file save is not a GitHub push; file linking requires Chrome or Edge.
- The repository is public. Do not inspect, edit, commit or test against the team's `plan.json`.
