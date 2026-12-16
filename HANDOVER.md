# Handover

_Last updated: 2026-12-16 15:37 UTC · branch `joaoviriatosantos-topic-markers` · built on `1b2c716` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Add topic markers such as `PROD` to show when a topic is scheduled to go live, without changing story planning or sprint capacity.

## Where the code is
- The approved marker feature and this handover publish directly to `origin/main`; no remote feature branch or pull request is created.
- Feature implementation: `1b2c716`. See `STRUCTURE.md` for data and behaviour, `README.md` for usage, and `AGENTS.md` for contributor rules.

## Latest changes
- Topics can have named rectangular marker cards with a date and green, orange or red colour. Cards sit on the topic's row at the selected sprint day; hover shows the full date and click opens edit/delete.
- Plans now serialize as version 7. Existing plans normalize to an empty marker list; story assignments and capacity are unchanged.
- README and STRUCTURE describe markers. Headless Chrome verified marker display, colours, creation, editing, date validation, v6 migration, story/capacity preservation and no browser errors.

## In progress
- Nothing; the approved change is ready to publish with this handover.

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
