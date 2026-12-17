# AGENTS.md

Rules for AI agents (and humans) working on this repository.

## Start here

Read these in order before changing anything:

1. **`HANDOVER.md`**: where the work stands, what the last session did, next steps and open questions.
2. **`STRUCTURE.md`**: what the app does, its features, how the code is organised and the data model.
3. **`README.md`**: how people use the app.

Then make sure you have the newest work. New sessions start from `main`. A previous session's work that hasn't been pushed yet is only on that session's local branch:

- Run `git fetch && git log --all -1 --format='%h %cr %D' -- HANDOVER.md`. If a newer `HANDOVER.md` is on another branch, read it with `git show <ref>:HANDOVER.md` and bring that branch into yours (`git merge --ff-only <branch>`) before building anything.
- If the branch has moved on since the handover was written, trust git over the file.

Finally, check what has changed since the handover:

- Run `git log --oneline $(git log -1 --format=%H -- HANDOVER.md)..HEAD -- . ':!HANDOVER.md' ':!plan.json'`. Any commit listed changed the repo after the last handover (commits that only update `plan.json` are the team's plan data and don't count).
- Compare the header and "Where the code is" with git's pushed and merged status. A new session's different local branch is expected, not a reason to rewrite the handover.
- Read intervening commits and trust git over historical status. Ask for `/handover` in the previous session only if missing context blocks safe continuation; don't require a rewrite just because commits exist.
- Don't refresh the handover for routine edits, short pauses or status-only changes.

## Keep the docs current

Each file has one job; don't duplicate content between them.

| File | Holds | Update when |
|---|---|---|
| `AGENTS.md` | Rules for working on the repo | A new rule, convention or verified command is agreed |
| `STRUCTURE.md` | What the app does and how it's built | In the same commit as any change to features, data model or code layout |
| `HANDOVER.md` | Continuity across meaningful work transitions | Before every push to `main`, or when handing off/ending a session with changed implementation, decisions, blockers or next steps (rewritten in full, never appended) |
| `README.md` | How to use the app | In the same commit as any user-visible behaviour change |

`/handover` is a personal Copilot skill, not part of this repo: it rewrites `HANDOVER.md`, checks `AGENTS.md` and `STRUCTURE.md` are current, commits, and gives the user a kickoff message for the next session. Use it at the transitions above when committing is authorized. Otherwise update the handover without invoking a committing workflow. Keep its sections: Goal, Where the code is, Latest changes, In progress, Next steps, Open questions, Watch out for. Use a header line with the date, branch, last commit described, pushed status, and any uncommitted work. Don't rewrite an unchanged handover.

## Rules for changes

- **Never break saved plans.** Users' plans live in browser storage, exported JSON files and `plan.json`. Any change to the data shape must be upgraded in `normalizeState()` (see "Data model" in `STRUCTURE.md`), and the invariants listed there must keep holding.
- **Reject newer plan formats before normalization or writes.** Keep `PLAN_VERSION`, migrations and tests consistent; never bypass `assertPlanVersion()` or overwrite unsupported browser/file data.
- **`plan.json` is the team's live plan, not code.** Never edit, reformat, delete or commit it from a session; it changes only through the app and the users' own commits. Tests must never link to or write it.
- **Don't reverse a decision** marked "(decision)" in `STRUCTURE.md` without asking the user first.
- **Keep it dependency-free**: no build step, framework or `package.json` in the repo; the app must keep working by opening `index.html` directly.
- Follow the existing UI patterns in `app.js` (`h()`, `openForm()`, `commit()`). Keep plan calculations in `core.js`, file syncing in `plan-file.js`, and startup wiring in `startup.js`; see `STRUCTURE.md`.

## Testing

Run dependency-free regressions with **Node.js 18 or newer** (no install or package manifest):

```
node --test tests/*.test.cjs
node --check core.js && node --check app.js && node --check plan-file.js && node --check startup.js
```

`tests/core.test.cjs` exercises the actual core functions: legacy migrations, normalization, shared membership, lanes, point allocation, capacity calculations and version rejection. `tests/persistence.test.cjs` runs the browser scripts in Node's VM with in-memory storage/file handles to cover startup restoration, import and overwrite protection. These tests never read or write the team's plan file.

CI also runs ESLint 9 with `eslint.config.cjs`. Install `eslint@9 @eslint/js@9 globals@16 espree@10` only in a temporary directory outside the repository; set `NODE_PATH` to that directory's `node_modules` and run its `eslint` executable from this worktree. Never add a package manifest or node_modules here.

For browser-facing or script-loading changes, also validate the real page:

1. Run the commands above.
2. Drive the real page in headless Chrome. Install `puppeteer-core` in a temporary folder outside the repo and point it at the system Chrome:
   ```
   mkdir -p /tmp/pa-test && cd /tmp/pa-test && npm init -y && npm i puppeteer-core@23
   ```
   Launch with `executablePath` set to the installed Chrome (on macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) and open `file://<repo>/index.html`. Seed or inspect `localStorage['planning-assistant:v2']` with `page.evaluate`, accept `confirm()` dialogs via `page.on('dialog', d => d.accept())`, fail on any `pageerror` or console error, and take a screenshot to check the layout. Delete the temp folder afterwards.
3. Always include a run that loads synthetic data saved in the previous format, to prove migration still works. For persistence changes, also reject a synthetic future-version plan and assert that its original text remains unchanged.
4. For the plan file, the browser's file pickers can't be automated. Serve the repo on localhost (`python3 -m http.server 8765` from the repo, stop it afterwards), and in `page.evaluateOnNewDocument` replace `showOpenFilePicker` / `showSaveFilePicker` with functions returning a handle from the browser's private storage (`(await navigator.storage.getDirectory()).getFileHandle('plan.json', { create: true })`), and stub `FileSystemHandle.prototype.queryPermission` / `requestPermission`. Simulate a `git pull` by writing to that handle, then `window.dispatchEvent(new Event('focus'))`. Private storage doesn't work on `file://`.

## Git

- Use the git identity already configured in the repository; don't change it.
- Commit with a short imperative subject (e.g. "Add quarter and month bars above the sprints").
- **No pull requests, no extra branches on GitHub (decision).** `main` is the only shared branch. Each session commits on its own local branch. When the user says "push" or approves a proposed UI change shown in screenshots, bring in anything new on `main` (`git fetch && git rebase origin/main`), rewrite `HANDOVER.md` so it describes what's being pushed (run `/handover`, commit `Update handover notes`), then publish straight to it: `git push origin HEAD:main`. `main` must never be ahead of its handover. Never push the session branch itself, and only push with the user's request or screenshot-proposal approval.
- At the start of a session, bring the branch up to date with `main` (`git fetch && git merge --ff-only origin/main`).

## Working with the user

Before applying any UI change, show the user one or two screenshots of the proposed UI, then ask whether to apply it. Local preview work may be used to produce the screenshots; wait for approval before finalizing the change. Approval of the screenshot proposal authorizes applying the change and publishing it directly to `main`, without a separate push confirmation, unless the user explicitly limits approval to local work.

The person you're working with may not be a developer. Explain results in terms of what they'll see on the board, list any assumptions you made so they can correct them, and tell them how to open or refresh the app when something changes.
