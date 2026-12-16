# Handover

_Last updated: 2026-12-16 10:29 UTC · branch `joaoviriatosantos-story-product-selection` · built on `afa3199` · pushed to `main` with this handover · merged into main with this push_

> True as of the time above; the repo may have moved on since. Check git (branch, commits, pushed and merged status) before acting on anything here.

## Goal
Keep a story's topic fixed in its edit modal and let users choose its product instead, while preserving saved plans.

## Where the code is
- The approved story-edit change (`afa3199`) and this handover are published directly to `main`. No remote feature branch or pull request is created.
- The branch was rebased onto `origin/main` before publishing; there were no newer remote changes.
- The previous UI refresh and plan-file behaviour remain intact. See `STRUCTURE.md` and `README.md`.
- The repository is public and includes `plan.json`. It is user data: do not inspect, edit, commit or test against it.

## Latest changes
- **Story editing** (`afa3199`): the topic selector is replaced by a single-product dropdown. The topic name appears as read-only context. Only that topic's products are offered, even in a filtered product view; stories without a topic can select any product. Dragging still changes topics, and creating stories keeps the existing topic selector.
- The user confirmed one product per story, approved the screenshot preview, then explicitly requested publication to GitHub.
- **UI approval workflow**: show one or two proposal screenshots, then ask for approval before applying UI changes. The user clarified that approval authorizes both applying and publishing directly to `main`, without a separate push confirmation, unless explicitly limited to local work. This repository-only rule is recorded in `AGENTS.md`.
- `README.md` and `STRUCTURE.md` describe the new story-edit behaviour; the data model is unchanged.
- Syntax and headless Chrome checks passed: product selection, fixed topics, persistence/reload, filtering, invalid selections, cancel, creation, deletion and drag. Older plans without product lists and v1 browser storage were exercised. Linked-file writes and external reloads used browser-private storage, never the real `plan.json`. Temporary test tooling and the local server were removed.

## In progress
- Nothing.

## Next steps
1. In the user's usual working copy, run `git pull` and refresh `index.html` in Chrome/Edge to see the published change. Reauthorize the linked plan file if the button says `Open plan.json`.
2. For future UI changes, follow the screenshot-and-approval rule in `AGENTS.md` before finalizing them; approval also authorizes publication to `main` unless explicitly limited to local work.
3. After editing the shared plan, commit and push `plan.json`. Avoid simultaneous edits; collaborators should pull before their own edit.

## Open questions for João
- Whether to move the repository into an organization.
- Whether browser-local storage should continue alongside the linked plan file.
- Capacity-calculator assumptions, product reordering and the default topic for `+ Story` remain unconfirmed; current behaviour is documented in `STRUCTURE.md`.

## Watch out for
- A local session commit does not update the user's usual working copy. Publish to `main`, then pull in that copy and refresh the browser.
- The browser's file handle is associated with a file path; open the app from the working copy containing the linked plan.
- A local `✓ Saved` confirms only the linked-file write, not a GitHub push.
- The board's file-conflict dialog does not resolve Git merge conflicts. File linking requires Chrome or Edge.
