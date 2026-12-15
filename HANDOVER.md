# Handover

_Last updated: 2026-12-15 14:45 · built on `bde1d26` · not pushed to `main` yet_

## Goal
Keep the board generic so anyone can use it: no specific people, teams or products in the repo.

## Where the code is
- `main` is the only shared branch (see "Git" in AGENTS.md). Everything up to the pull request merge is on `main`.
- This session's local branch has the commits listed below, which are not on `main` yet. They get there when the user says "push".

## Latest changes
- New boards start with three placeholder products, Product A, B and C (`DEFAULT_PRODUCTS`). The demo uses them, with generic Jira keys (`DEMO-101`). Plans saved without a product list rebuild it from the product ids they use (`productsInUse`), and v1 plans take their products from their own keys (`migrateV1`), so existing plans keep their products (`bde1d26`).
- README, STRUCTURE and AGENTS no longer mention specific people, teams or products (`bde1d26`).
- AGENTS.md: sessions check that this file is current and ask the user to run `/handover` if it isn't; work goes straight to `main` when the user says "push", with no pull requests or extra branches.

## In progress
- Nothing.

## Next steps
1. Push to `main` when the user says so.
2. Idea, not started: import epics, stories, points and sprints from Jira instead of typing them in.

## Open questions
- Should products be reorderable? New products are added at the end of the tabs today.
- `+ Story` in the toolbar while viewing one product starts with "No topic". Keep that, or default to that product's top topic?

## Watch out for
- The browser saves plans per file path. Opening `index.html` from a session's temporary folder gives a separate plan that disappears with that folder. Open the board from the main checkout after `git pull`, and use Export for backups.
