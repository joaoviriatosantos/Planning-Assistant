# Handover

_Last updated: 2026-12-16 11:29 UTC · branch `joaoviriatosantos-topicos-sem-barras` · built on `d5b9d23` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep the planning board visually simple, with neutral topic rows matching the Topics header.

## Where the code is
- This session publishes its approved change and this handover directly to `origin/main`. No remote feature branch or pull request is created.
- Latest feature commit: `d5b9d23` (remove topic side bars). Earlier work includes `dfde930` (compact story cards), `f5c3a32` (invisible resize grips) and `df40f36` (multi-sprint stories).
- See `STRUCTURE.md` for features and data invariants, `README.md` for usage and `AGENTS.md` for contributor rules.

## Latest changes
- Removed coloured side bars from both single-product and shared topic rows, matching the neutral Topics header. Product badges remain unchanged.
- Removed unused stripe-generation code from `epicCell()` and the associated CSS. No saved-plan data or schema changed.
- The user approved the screenshot proposal and direct publication to main.
- Verified syntax, actual rendering of both topic types, badges, topic editing and previous-format story migration in headless Chrome with synthetic data. The real `plan.json` was not used.

## In progress
- Nothing; the approved change is complete.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge.
2. For future UI changes, show proposed screenshots and wait for approval before applying and publishing.
3. Keep `plan.json` separate: users commit and push their own plan data.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Earlier app versions do not support version-4 multi-sprint ranges or their capacity calculations.
- Adding or reordering sprints changes the intermediate sprints covered by a story's endpoints.
- A local plan-file save is not a GitHub push; file linking requires Chrome or Edge.
- The repository is public. Do not inspect, edit, commit or test against the team's `plan.json`.
