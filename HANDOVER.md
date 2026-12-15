# Handover

_Last updated: 2026-12-15 14:30 · branch `joaoviriatosantos-create-new-product` · built on `f20af5a` · pushed · board, products and docs merged into main (#1); the AGENTS.md rule below is not merged yet_

## Goal
Let João manage his own list of products on the board, and set up docs so each new chat session can pick up the work without a knowledge gap.

## Where the code is
- **`main` has everything** from pull request #1: the board, products and these docs. New sessions can start from `main`.
- `joaoviriatosantos-create-new-product` adds one commit on top (`f20af5a`, the "is the handover current?" rule in AGENTS.md) plus this file. Merge it into `main` too.
- `joaoviriatosantos-sprint-planning-calendar` is fully merged and can be deleted.

## Latest changes
- Brought the board code from `joaoviriatosantos-sprint-planning-calendar` into this branch (fast-forward).
- Products can be added, renamed, recoloured and deleted (`+ Product` / `Edit` next to the tabs); old saved plans get GBS, GBM and TTS automatically (`55aa153`).
- Docs: `AGENTS.md` (rules only), `STRUCTURE.md` (what the app does and how it's built), and this file (`c74713e`, `fba7e4f`, `d0d117b`). João's personal `/handover` skill (`~/.copilot/skills/handover/SKILL.md`) keeps all three current.
- Merged all of the above into `main` (#1).
- AGENTS.md now has new sessions check that `HANDOVER.md` is current and ask João to run `/handover` if it isn't (`f20af5a`).

## In progress
- Nothing.

## Next steps
1. Get `f20af5a` and this file into `main` (pull request from `joaoviriatosantos-create-new-product`).
2. Idea raised earlier, not started: pull real epics, stories, points and sprints from Jira instead of typing them in.

## Open questions for João
- Should products be reorderable (tab order)? New products are added at the end today.
- `+ Story` from the toolbar in a product view defaults to "No topic". Keep that, or default to that product's top topic?

## Watch out for
- `index.html` opened from a session worktree saves plans in the browser under that file's path, and worktrees can be deleted. Open the app from the main checkout instead (`/Users/joao.santos5/.copilot/repos/Planning-Assistant`, after `git pull`), and use Export to back up.
