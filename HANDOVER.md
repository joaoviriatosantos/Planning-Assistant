# Handover

_Last updated: 2026-12-15 14:35 · session branch `joaoviriatosantos-create-new-product` · built on `94e8616` · `main` is at #1's merge; the commits since then are not pushed yet_

## Goal
Let João manage his own list of products on the board, and set up docs so each new chat session can pick up the work without a knowledge gap.

## Where the code is
- **`main` is the only shared branch** (decision: no pull requests, push straight to `main` when João says "push"; see "Git" in AGENTS.md).
- `main` has everything from #1: the board, products and these docs.
- This session's local branch has the commits since then: the handover-check and push-to-main rules in AGENTS.md, plus this file. They reach `main` once João says "push".

## Latest changes
- Brought the board code from `joaoviriatosantos-sprint-planning-calendar` into this branch (fast-forward).
- Products can be added, renamed, recoloured and deleted (`+ Product` / `Edit` next to the tabs); old saved plans get GBS, GBM and TTS automatically (`55aa153`).
- Docs: `AGENTS.md` (rules only), `STRUCTURE.md` (what the app does and how it's built), and this file (`c74713e`, `fba7e4f`, `d0d117b`). João's personal `/handover` skill (`~/.copilot/skills/handover/SKILL.md`) keeps all three current.
- Merged all of the above into `main` (#1).
- AGENTS.md: new sessions check that `HANDOVER.md` is current and ask João to run `/handover` if it isn't (`f20af5a`).
- AGENTS.md: no more pull requests or feature branches on GitHub; work is pushed straight to `main` when João asks.

## In progress
- Nothing.

## Next steps
1. If not yet done: push to `main` when João says so, and delete the old GitHub branches `joaoviriatosantos-create-new-product` and `joaoviriatosantos-sprint-planning-calendar` (both fully merged).
2. Idea raised earlier, not started: pull real epics, stories, points and sprints from Jira instead of typing them in.

## Open questions for João
- Should products be reorderable (tab order)? New products are added at the end today.
- `+ Story` from the toolbar in a product view defaults to "No topic". Keep that, or default to that product's top topic?

## Watch out for
- `index.html` opened from a session worktree saves plans in the browser under that file's path, and worktrees can be deleted. Open the app from the main checkout instead (`/Users/joao.santos5/.copilot/repos/Planning-Assistant`, after `git pull`), and use Export to back up.
