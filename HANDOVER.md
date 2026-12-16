# Handover

_Last updated: 2026-12-16 15:40 UTC · branch `joaoviriatosantos-topic-markers` · built on `111c9ef` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Add topic markers such as `PROD` to show when a topic is scheduled to go live, without changing story planning or sprint capacity.

## Where the code is
- Marker support is merged to `origin/main` with this handover; no PR or remote feature branch was created.
- The current feature branch is `joaoviriatosantos-topic-markers`. This worktree's local `main` ref may lag `origin/main`; fetch before using it.
- See `STRUCTURE.md` for behaviour and data invariants, `README.md` for usage, and `AGENTS.md` for contributor rules.

## Latest changes
- Commit `1b2c716` adds named rectangular marker cards on topic rows. Each has a date and green, orange or red colour; hover shows the full date and click opens edit/delete.
- Plans serialize as version 7. Existing plans normalize to an empty marker list; stories and capacity are unchanged.
- README and STRUCTURE are updated. Headless Chrome verified marker display, colours, create/edit/delete, date validation, v6 migration, story/capacity preservation and no browser errors.

## In progress
- Nothing; the feature is merged and the workspace is clean.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge.
2. Click `+ marker` on a topic, enter a name and a date within a sprint, then choose its colour. Click a marker card to edit or delete it.
3. Keep `plan.json` separate: users commit and push their own plan data.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- Older app versions cannot display or edit markers. Marker dates must be inside a sprint when created; if sprint dates later move, the marker remains at the nearest sprint boundary.
- A local plan-file save is not a GitHub push; file linking requires Chrome or Edge.
- The repository is public. Do not inspect, edit, commit or test against the team's `plan.json`.
