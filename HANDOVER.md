# Handover

_Last updated: 2026-12-17 UTC · branch `joaoviriatosantos-quality-security-pages` · based on `48d95ff` · quality/security changes included in this local commit, not pushed · no other uncommitted work_

> Check git before continuing. Repository settings are already applied; code/workflows in this commit are not yet on `main`.

## Goal
Add the user's selected automatic checks, MIT license, Content Security Policy, stricter plan input safeguards and GitHub Pages hosting without dependencies, a build step or a UI redesign.

## Where the code is
- This session's local branch contains the quality/security changes. `origin/main` was `48d95ff` when work began; no remote feature branch or PR was created.
- Pages is live at https://joaoviriatosantos.github.io/Planning-Assistant/, serving the repository root on `main`. It currently serves the previously published app, not these unpushed safeguards.
- See `STRUCTURE.md` for implementation and `README.md` for user behavior and exact SonarCloud setup steps.

## Latest changes
- Added push/PR syntax, Node tests and ESLint checks; ESLint and its config dependencies install in a temporary CI directory, never in the app.
- Added optional SonarCloud config/workflow with explicit source files and tests. Missing token/project variables skip the scan with a notice instead of failing CI.
- Added MIT license, copyright 2026 joaoviriatosantos.
- Added strict meta CSP; dynamic product colours now use an adopted stylesheet and generated layout uses CSSOM declarations. No inline-script/style exceptions, third-party resources or network requests are allowed.
- Added plan shape, text, list, numeric and date bounds; malformed browser structures lock editing and malformed linked/imported files are refused before writes. HTTP/HTTPS-only links are validated. No plan-version bump is needed; legacy migrations and valid shared assignments/points/ranges remain intact.
- Fixed capacity-day iteration at the four-digit year boundary and discarded non-finite per-person calculator inputs.
- Enabled GitHub CodeQL default setup (initial scan succeeded), Pages, vulnerability alerts and automatic Dependabot security updates. Secret scanning and push protection were already enabled and remain enabled.
- Verified 25 Node regressions, syntax checks and ESLint. Real headless Chrome covered direct-file v6 migration, strict CSP, generated colours/layout, dialogs, markers, keyboard resizing, drag/drop, Export/Import, synthetic linked-file saves/focus refresh, future-version preservation and the live Pages site without browser errors.

## In progress
- Nothing locally. Publishing the code awaits the user's explicit request to push.
- SonarCloud is not configured: no SONAR_TOKEN secret or SONAR_ORGANIZATION / SONAR_PROJECT_KEY variables exist yet.

## Next steps
1. When the user says push, fetch/rebase on `origin/main`, refresh this handover to match the final changes, commit the handover update, and push `HEAD:main` only.
2. Confirm the quality workflows and Pages deployment after that push. CodeQL uses default setup rather than a committed workflow.
3. The user must create/import the SonarCloud public project, disable Automatic Analysis, create the analysis token as a GitHub repository secret and set the two project variables; instructions are in README.

## Open questions
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for + Story remain unconfirmed; preserve the existing decisions in STRUCTURE.

## Watch out for
- Never inspect, edit, reformat, test against or commit the public team's `plan.json`; leaving it public was explicitly approved.
- No PRs or extra GitHub branches. Do not publish this session branch or push without permission.
- Pages and local files have separate browser storage; hosting does not auto-fetch the public plan or synchronize users.
- Adopted stylesheets require a modern browser. Meta CSP cannot enforce frame-ancestors; no embedding-protection claim is made.
- Older app copies can still damage newer plans; all collaborators must update. Linked-file writes have no atomic compare-and-swap; one editor at a time.
- Keep classic script order and the dependency-free direct-file entry point.
