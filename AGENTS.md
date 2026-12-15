# AGENTS.md

Rules for AI agents (and humans) working on this repository.

## Start here

Read these in order before changing anything:

1. **`HANDOVER.md`**: where the work stands, what the last session did, next steps and open questions.
2. **`STRUCTURE.md`**: what the app does, its features, how the code is organised and the data model.
3. **`README.md`**: how João uses the app.

Then make sure you have the newest work. New sessions start from `main`. A previous session's work that João hasn't pushed yet is only on that session's local branch:

- Run `git fetch && git log --all -1 --format='%h %cr %D' -- HANDOVER.md`. If a newer `HANDOVER.md` is on another branch, read it with `git show <ref>:HANDOVER.md` and bring that branch into yours (`git merge --ff-only <branch>`) before building anything.
- If the branch has moved on since the handover was written, trust git over the file.

Finally, check the handover is current, and **if it isn't, ask João to run `/handover` before starting new work**:

- Run `git log --oneline $(git log -1 --format=%H -- HANDOVER.md)..HEAD -- . ':!HANDOVER.md'`. Any commit listed changed the repo after the last handover.
- Also compare the `HANDOVER.md` header and "Where the code is" with git: branch, pushed and merged status.
- If either is out of date, tell João in one or two lines what's missing (e.g. "3 commits since the last handover" or "it says not merged, but it is"). Ask him to run `/handover` in the previous session if it's still open, since that session knows the most; otherwise run it here. If he declines, carry on and trust git.
- If it's current, don't mention it.

## Keep the docs current

Each file has one job; don't duplicate content between them.

| File | Holds | Update when |
|---|---|---|
| `AGENTS.md` | Rules for working on the repo | A new rule, convention or verified command is agreed |
| `STRUCTURE.md` | What the app does and how it's built | In the same commit as any change to features, data model or code layout |
| `HANDOVER.md` | Current state of the work | João runs `/handover` (rewritten in full, never appended) |
| `README.md` | How to use the app | In the same commit as any user-visible behaviour change |

When João switches sessions he runs `/handover`, a personal skill that rewrites `HANDOVER.md`, checks `AGENTS.md` and `STRUCTURE.md` are current, commits and gives him a kickoff message for the next session.

## Rules for changes

- **Never break saved plans.** João's data lives only in browser storage and exported JSON files. Any change to the data shape must be upgraded in `normalizeState()` (see "Data model" in `STRUCTURE.md`), and the invariants listed there must keep holding.
- **Don't reverse a decision** marked "(decision)" in `STRUCTURE.md` without asking João first.
- **Keep it dependency-free**: no build step, framework or `package.json` in the repo; the app must keep working by opening `index.html` directly.
- Follow the existing patterns in `app.js` (`h()`, `openForm()`, `commit()`); see "How the code works" in `STRUCTURE.md`.

## Testing

There is no test suite. Validate every change like this:

1. `node --check app.js` for syntax.
2. Drive the real page in headless Chrome. Install `puppeteer-core` in a temporary folder outside the repo and point it at the system Chrome:
   ```
   mkdir -p /tmp/pa-test && cd /tmp/pa-test && npm init -y && npm i puppeteer-core@23
   ```
   Launch with `executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'` and open `file://<repo>/index.html`. Seed or inspect `localStorage['planning-assistant:v2']` with `page.evaluate`, accept `confirm()` dialogs via `page.on('dialog', d => d.accept())`, fail on any `pageerror` or console error, and take a screenshot to check the layout. Delete the temp folder afterwards.
3. Always include a run that loads data saved in the previous format, to prove migration still works.

## Git

- Commits are by `joaoviriatosantos` with the GitHub no-reply email, already set in this repo's shared git config. Don't change the git identity.
- Commit with a short imperative subject (e.g. "Add quarter and month bars above the sprints").
- **No pull requests, no extra branches on GitHub (decision).** João is the only one working on this, so `main` is the only shared branch. Each session commits on its own local branch, as the app requires. When João says "push", bring in anything new on `main` (`git fetch && git rebase origin/main`), then publish straight to it: `git push origin HEAD:main`. Never push the session branch itself, and only push when João asks.
- At the start of a session, bring the branch up to date with `main` (`git fetch && git merge --ff-only origin/main`).

## Working with João

João is a product owner, not a developer. Explain results in terms of what he'll see on the board, list any assumptions you made so he can correct them, and tell him how to open or refresh the app when something changes.
