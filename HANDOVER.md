# Handover

_Last updated: 2026-12-15 14:25 · branch `joaoviriatosantos-create-new-product` · built on `d0d117b` · not pushed · not merged into main_

## Goal
Let João manage his own list of products on the board, and set up docs so each new chat session can pick up the work without a knowledge gap.

## Where the code is
- **`main` only has the initial commit.** All app code is on feature branches.
- `joaoviriatosantos-create-new-product` (this branch) is the newest: it contains all the board work plus products and the docs. Continue from here.
- `joaoviriatosantos-sprint-planning-calendar` (pushed to origin) holds the earlier board work and is fully contained in this branch.

## Latest changes
- Brought the board code from `joaoviriatosantos-sprint-planning-calendar` into this branch (fast-forward).
- Products can be added, renamed, recoloured and deleted (`+ Product` / `Edit` next to the tabs); old saved plans get GBS, GBM and TTS automatically (`55aa153`).
- Docs: `AGENTS.md` (rules only), `STRUCTURE.md` (what the app does and how it's built), and this file (`c74713e`, `fba7e4f`, `d0d117b`). João's personal `/handover` skill (`~/.copilot/skills/handover/SKILL.md`) keeps all three current.

## In progress
- Nothing.

## Next steps
1. Ask João whether to push this branch and open a pull request into `main` (it brings in all the board work at once). Until it's merged, every new session must merge this branch first.
2. Idea raised earlier, not started: pull real epics, stories, points and sprints from Jira instead of typing them in.

## Open questions for João
- Should products be reorderable (tab order)? New products are added at the end today.
- `+ Story` from the toolbar in a product view defaults to "No topic". Keep that, or default to that product's top topic?

## Watch out for
- `index.html` opened from a session worktree saves plans in the browser under that file's path, and worktrees can be deleted. Once merged, João should open the app from the main checkout (`/Users/joao.santos5/.copilot/repos/Planning-Assistant`) and use Export to back up.
