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

Finally, check the handover is current, and **if it isn't, ask the user to run `/handover` before starting new work**:

- Run `git log --oneline $(git log -1 --format=%H -- HANDOVER.md)..HEAD -- . ':!HANDOVER.md' ':!plan.json'`. Any commit listed changed the repo after the last handover (commits that only update `plan.json` are the team's plan data and don't count).
- Also compare the `HANDOVER.md` header and "Where the code is" with git: branch, pushed and merged status.
- If either is out of date, tell the user in one or two lines what's missing (e.g. "3 commits since the last handover" or "it says not merged, but it is"). Ask them to run `/handover` in the previous session if it's still open, since that session knows the most; otherwise run it here. If they decline, carry on and trust git.
- If it's current, don't mention it.

## Keep the docs current

Each file has one job; don't duplicate content between them.

| File | Holds | Update when |
|---|---|---|
| `AGENTS.md` | Rules for working on the repo | A new rule, convention or verified command is agreed |
| `STRUCTURE.md` | What the app does and how it's built | In the same commit as any change to features, data model or code layout |
| `HANDOVER.md` | Current state of the work | Before every push to `main` and at the end of a session, via `/handover` (rewritten in full, never appended) |
| `README.md` | How to use the app | In the same commit as any user-visible behaviour change |

`/handover` is a personal Copilot skill, not part of this repo: it rewrites `HANDOVER.md`, checks `AGENTS.md` and `STRUCTURE.md` are current, commits, and gives the user a kickoff message for the next session. If the user doesn't have it, update `HANDOVER.md` yourself before every push and when asked, keeping its sections: Goal, Where the code is, Latest changes, In progress, Next steps, Open questions, Watch out for. Use a header line with the date, branch, the last commit it describes, and whether that's pushed.

## Rules for changes

- **Never break saved plans.** Users' plans live in browser storage, exported JSON files and `plan.json`. Any change to the data shape must be upgraded in `normalizeState()` (see "Data model" in `STRUCTURE.md`), and the invariants listed there must keep holding.
- **`plan.json` is the team's live plan, not code.** Never edit, reformat, delete or commit it from a session; it changes only through the app and the users' own commits. Tests must never link to or write it.
- **Don't reverse a decision** marked "(decision)" in `STRUCTURE.md` without asking the user first.
- **Keep it dependency-free**: no build step, framework or `package.json` in the repo; the app must keep working by opening `index.html` directly.
- Follow the existing patterns in `app.js` (`h()`, `openForm()`, `commit()`); see "How the code works" in `STRUCTURE.md`.

## Testing

There is no test suite. Validate every change like this:

1. `node --check app.js` for syntax.
2. Drive the real page in headless Chrome. Install `puppeteer-core` in a temporary folder outside the repo and point it at the system Chrome:
   ```
   mkdir -p /tmp/pa-test && cd /tmp/pa-test && npm init -y && npm i puppeteer-core@23
   ```
   Launch with `executablePath` set to the installed Chrome (on macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) and open `file://<repo>/index.html`. Seed or inspect `localStorage['planning-assistant:v2']` with `page.evaluate`, accept `confirm()` dialogs via `page.on('dialog', d => d.accept())`, fail on any `pageerror` or console error, and take a screenshot to check the layout. Delete the temp folder afterwards.
3. Always include a run that loads data saved in the previous format, to prove migration still works.
4. For the plan file, the browser's file pickers can't be automated. Serve the repo on localhost (`python3 -m http.server 8765` from the repo, stop it afterwards), and in `page.evaluateOnNewDocument` replace `showOpenFilePicker` / `showSaveFilePicker` with functions returning a handle from the browser's private storage (`(await navigator.storage.getDirectory()).getFileHandle('plan.json', { create: true })`), and stub `FileSystemHandle.prototype.queryPermission` / `requestPermission`. Simulate a `git pull` by writing to that handle, then `window.dispatchEvent(new Event('focus'))`. Private storage doesn't work on `file://`.

## Git

- Use the git identity already configured in the repository; don't change it.
- Commit with a short imperative subject (e.g. "Add quarter and month bars above the sprints").
- **No pull requests, no extra branches on GitHub (decision).** `main` is the only shared branch. Each session commits on its own local branch. When the user says "push" or approves a proposed UI change shown in screenshots, bring in anything new on `main` (`git fetch && git rebase origin/main`), rewrite `HANDOVER.md` so it describes what's being pushed (run `/handover`, commit `Update handover notes`), then publish straight to it: `git push origin HEAD:main`. `main` must never be ahead of its handover. Never push the session branch itself, and only push with the user's request or screenshot-proposal approval.
- At the start of a session, bring the branch up to date with `main` (`git fetch && git merge --ff-only origin/main`).

## Working with the user

Before applying any UI change, show the user one or two screenshots of the proposed UI, then ask whether to apply it. Local preview work may be used to produce the screenshots; wait for approval before finalizing the change. Approval of the screenshot proposal authorizes applying the change and publishing it directly to `main`, without a separate push confirmation, unless the user explicitly limits approval to local work.

The person you're working with may not be a developer. Explain results in terms of what they'll see on the board, list any assumptions you made so they can correct them, and tell them how to open or refresh the app when something changes.
