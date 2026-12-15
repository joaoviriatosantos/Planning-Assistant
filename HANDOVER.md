# Handover

_Last updated: 2026-12-15 14:53 · built on `a9cc638` · committed in the session worktree, not yet pushed to `main`_

## Goal
Make sprint planning quicker: work out each sprint's capacity from the team instead of guessing a number. Keep the board generic: no specific people, teams or products in the repo.

## Where the code is
- `main` is the only shared branch (see "Git" in AGENTS.md). `main` has everything below except `a9cc638`, which goes to `main` when the user says "push". There are no other branches on GitHub.

## Latest changes
- App icon (`icon.svg`): a dark tile with staggered roadmap bars in blue, purple and green and a dotted "today" line, chosen by the user from three options. It's the browser-tab icon and sits before the name in the toolbar (`a9cc638`).
- The browser tab always reads "Planning Assistant"; it no longer shows the selected view (`fe6c132`).
- Capacity calculator: a `Calculate` link next to each sprint's capacity asks for points per team member, team size and each developer's days off, then sets the capacity to ⌊Σ points × available days ÷ working days⌋. Working days are Monday to Friday. The inputs are saved per sprint (`sprint.capacityCalc`) and carried to the next sprint with zero days off (`d92ed7a`).
- The calculator also asks for public holidays in the sprint. Each one is a day off for every developer. Holidays and days off take whole or half days, typed with a comma or a dot (`1,5`), for things like half-day workshops. Saved as `capacityCalc.holidays`, reset to 0 for a new sprint (`d213a31`).
- Creating a product no longer switches to that product's view; the current view stays (`0b7dd7f`).
- New boards start with three placeholder products, Product A, B and C (`DEFAULT_PRODUCTS`). The demo uses them, with generic Jira keys (`DEMO-101`). Plans saved without a product list rebuild it from the product ids they use (`productsInUse`), and v1 plans take their products from their own keys (`migrateV1`), so existing plans keep their products (`bde1d26`).
- README, STRUCTURE and AGENTS no longer mention specific people, teams or products (`bde1d26`).
- `+ Product` moved from the product tabs to the toolbar, next to `+ Story`; quarter and month labels are centred (`ffaa8f7`).
- AGENTS.md: sessions check that this file is current and ask the user to run `/handover` if it isn't; work goes straight to `main` when the user says "push", with no pull requests or extra branches.

## In progress
- Nothing.

## Next steps
1. Idea, not started: import epics, stories, points and sprints from Jira instead of typing them in.

## Open questions
- Calculator assumptions the user hasn't confirmed: weekdays only, rounding down, developers labelled "Developer 1, 2, …" rather than by name.
- Should products be reorderable? New products are added at the end of the tabs today.
- `+ Story` in the toolbar while viewing one product starts with "No topic". Keep that, or default to that product's top topic?

## Watch out for
- The browser saves plans per file path. Opening `index.html` from a session's temporary folder gives a separate plan that disappears with that folder. Open the board from the main checkout after `git pull`, and use Export for backups.
