# Handover

_Last updated: 2026-12-17 10:03 UTC · branch `joaoviriatosantos-quality-security-pages` · built on `7291ed1` · pushed to `main` with this handover · no uncommitted changes_

> True as of the time above; check git and the Pages deployment before continuing.

## Goal
Deliver automatic checks, MIT licensing, CSP and imported-plan safeguards, and host the board on GitHub Pages. SonarCloud was explicitly dropped.

## Where the code is
- Changes from `eb667bd` and `7291ed1` are being published directly to `main`; no PR or remote feature branch.
- Pages: https://joaoviriatosantos.github.io/Planning-Assistant/ (root of `main`).
- CodeQL default setup, Pages, dependency alerts/security updates and secret scanning/push protection are enabled in repository settings.
- See `STRUCTURE.md`, `README.md` and `AGENTS.md` for design, use and contributor instructions.

## Latest changes
- Added CI syntax checks, 25 Node regressions and temporary CI-only ESLint; MIT license and a strict CSP. Dynamic product colours/styles use browser CSSOM APIs.
- Hardened imports, browser restore and linked-file loads with size, list, text, date, identifier and numeric limits; unsafe links are refused. Existing valid old plans still migrate.
- Enabled GitHub Pages and security settings. SonarCloud files and docs were removed at the user's request (`7291ed1`).
- Verified tests, syntax, ESLint and real Chrome for `file://` migration, CSP, board/dialog/marker/drag interactions, Export/Import, linked-file lifecycle and future-version protection. Live Pages loaded without browser errors before these changes were published.

## In progress
- Nothing; changes and this handover are pushed to `main`.

## Next steps
1. Check GitHub Actions for the new quality workflow and Pages deployment after this push.
2. Pull `main` in the usual working copy and refresh the board.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for + Story remain unconfirmed; see `STRUCTURE.md`.

## Watch out for
- Never inspect, edit, reformat, test against or commit the public team's `plan.json`; keeping it public was explicitly approved.
- No extra GitHub branches or PRs. Publish only direct to `main` with the user's authorization.
- Pages and local files have separate browser storage; hosting does not auto-fetch or synchronize the plan.
- Adopted stylesheets require a modern browser. Meta CSP cannot enforce `frame-ancestors`.
- Older app copies can still damage newer plans. Linked-file writes have no atomic compare-and-swap; one editor at a time.
