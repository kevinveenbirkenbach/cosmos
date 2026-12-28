# 004 - CI Gate

## User Story

As the maintainer of cosmos, I want every pull request checked by the unit
tests and by Quality, and merged on its own once those checks are green, so
that dependency bumps and reviewed changes land without me pressing a button
and nothing unchecked reaches Core, Skills or Security.

## Decisions (operator-confirmed 2026-12-05; do not re-litigate)

1. **Checks**: `.github/workflows/ci.yml` runs on `pull_request` and on
   pushes to `main`: a `test` job with `node --test tests/` on the Node
   version the role's Playwright image uses, and a `quality` job calling
   `infinito-nexus/quality/.github/workflows/quality.yml` pinned to a full
   commit SHA with its version as a comment, like package-manager does.
   Rejected: a local copy of Quality's steps, because the reusable workflow
   is the single source.
2. **Auto-merge**: `.github/workflows/automerge.yml` copied from
   infinito-nexus/gui: on `pull_request_target`, for non-draft pull requests
   from this repository only, a GitHub App token enables
   `gh pr merge --auto --merge`. Forks never get the token. Rejected: a
   personal access token, because it outlives a rotation of the app key.
   Since 2026-12-14 (operator picks on decisions fdc51df5 and 70f508de,
   after PR 22 merged with its `e2e` job red): merging needs the check run
   `merge-approved`, required on `main` and bound to the merge App, so no
   pull request workflow can produce it. The `label` job posts it, for
   the labelled head commit only, when the label `operator-approved`
   (quality requirement 014, decision 8) is added to a pull request
   against `main` by a user that `.github/CODEOWNERS` on `main` lists for
   `*`, and arms auto-merge with `--match-head-commit`. Before that it
   checks that the latest `operator-approved` event in the issue events is
   that user adding it, and that the live pull request is still open, on
   `main`, labelled and at the labelled commit. Since 2026-12-23 GitHub must
   also call the signature of that commit verified and name that user as its
   committer, so a label merges only what the code owner signed. A repeated
   run approves nothing, because a push or a close leaves the label in
   place. Every job runs the scripts in `.github/automerge/` from a checkout
   of `main`, never of the pull request. Runs of the same label event never
   overlap on a pull request; a removal has its own queue, so no later event
   replaces it, and the approving run looks at the label again at its end
   and withdraws its approval when the label is gone. Removing the label
   disarms auto-merge and posts a failing `merge-approved` on every commit
   of the pull request; a changed base branch does the same. Since
   2026-12-23 so does the run
   that a push to a labelled pull request starts, which also reaches the old
   head when a force push took it out of the pull request, and the run that
   closing one without a merge starts. After such a run, a new head, a
   reopened pull request and a commit pushed away and back merge only after
   a code owner took the label off and set it again. The withdrawal wins
   when in doubt: one that starts late, or hits a commit another pull
   request shares, costs a second label. All of them run whatever branch the
   pull request points at, and only the approval itself needs `main`. Left
   open: a push of the code owner's landing just before the label is
   approved with it, so the check run's title names the approved commit; a
   push by Dependabot to a labelled pull request ends in a red `label` job,
   because its runs cannot read the App key. `e2e` is a required check and
   the protection applies to admins too. Rejected: merging every pull
   request from this repository once green, because push access then equals
   merge access and a pull request can edit the workflow behind its own
   required checks; a label gate whose later push only disarms auto-merge,
   because the disarm job races the pull request's own checks; no
   auto-merge at all and a bot author with a required review, both safer
   but slower or needing a new App identity.
3. **Operator steps**: the operator creates the environment `updater` with
   `BOT_APP_CLIENT_ID` and `BOT_APP_PRIVATE_KEY`, enables auto-merge in the
   repository settings and protects `main` with the required checks
   `test`, `quality / check`, `CodeQL`, `e2e` and `merge-approved` (the
   last bound to the merge App, which needs the permission Checks: write).
   The environment `updater` deploys from `main` only, so a workflow on
   any other branch cannot read the App key and approve its own commit.
   Agents never touch secrets or settings.
   Amended by 015, decision 3: `e2e` is the gate over one part per browser.
   Since 2026-12-11 (operator pick 6a3bbe25): Dependabot runs cannot read
   environment secrets, so the operator also stores both names, for the
   same App, as Dependabot secrets
   (`gh secret set <name> --app dependabot`); the `dependabot` job of
   `automerge.yml` reads them there.
   Since 2026-12-22 (operator pick on decision 8bf94fa3): the `dependabot`
   job is gone. With both Dependabot secrets set, its runs still read an
   empty `client-id` (cosmos run 50656197780, horizon run 50943375357) and
   it never ran green, while every Dependabot pull request merged through
   the `label` job. Dependabot pull requests now merge like every other
   one, through a code owner's `operator-approved` label. Since 2026-12-23
   the code owner first signs a commit on top, such as the merge of `main`
   into it, because GitHub signs Dependabot's commits and those of its own
   "Update branch" button itself.
4. **Pins**: every third-party action is pinned to a full SHA with its
   version as a comment; Dependabot's existing grouped weekly update keeps
   them fresh and merges through auto-merge once a code owner signs a
   commit on top and labels it.
   Operator note 2026-12-12 (pick c4957197): Dependabot waits a 7-day
   cooldown before proposing a release. Bumps of
   `actions/create-github-app-token` and the Quality pin
   (`infinito-nexus/quality*`) land in their own `key-handler-*` group.
   Every pull request, Dependabot's included, merges only after a code
   owner's `operator-approved` label through the `label` job.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🧪 A · Checks"]
        A1["⚙️ ci.yml: test + quality"] --> A2{"🧪 Quality green locally?"}
        A2 -- "🔴 no: fix" --> A1
    end
    A2 -- "🟢 yes" --> B1
    subgraph B["🤝 B · Auto-merge"]
        B1["🔀 automerge.yml from gui"] --> B2["🔐 Operator: secrets, ruleset"]
        B2 --> B3{"🧪 Test PR merges itself?"}
        B3 -- "🔴 no: fix" --> B1
    end
    B3 -- "🟢 yes" --> D1["🏁 Review, commit with operator OK, push row"]
```

## Acceptance Criteria

### Checks

- [x] `.github/workflows/ci.yml` has the jobs `test` and `quality`.
- [x] The `quality` job's `uses:` names a 40-character SHA of
  infinito-nexus/quality followed by a `# vX.Y.Z` comment.
- [ ] A pull request with a failing unit test shows the `test` check red
  (not seen yet: no run on GitHub so far had a failing unit test).
- [x] `quality check --base origin/main` run locally on the branch, the
  differential check the `quality` job runs, reports 0 findings.

### Auto-merge

- [x] `.github/workflows/automerge.yml` triggers on `pull_request_target`,
  its job condition excludes forks and its approving steps skip drafts.
- [x] The workflow grants `contents: read` at the top level and nothing more.
- [x] A non-draft pull request against `main` shows a successful check run
  `merge-approved` on its head commit and auto-merge enabled within five
  minutes after a code owner adds the label `operator-approved` (PR 53:
  21 seconds), and shows a failing `merge-approved` and no auto-merge when
  anyone else adds it (unit tests of the scripts).
- [x] The label counts only on a head commit whose signature GitHub verified
  and whose committer is the code owner who set it, not on one signed by an
  agent, by GitHub or by another code owner (unit tests of the scripts).
- [x] After a push to such a pull request, its new head commit has no
  successful `merge-approved` and the pull request stays unmerged with all
  other checks green (PR 40, commit `34b7240`, until the label was set
  again).
- [x] `.github/dependabot.yml` sets `cooldown.default-days: 7`.
- [x] `automerge.yml` has no `dependabot` job, and its
  `pull_request_target` trigger lists only `closed`, `edited`, `labeled`,
  `synchronize` and `unlabeled`.
- [x] `revoke.sh` posts a failing `merge-approved` on the head before a push,
  also when that commit is no longer part of the pull request (unit test).
- [x] A repeated run of the `label` job approves nothing, whatever the label
  says, and withdraws what stands (unit tests).
- [ ] After a push to a labelled pull request its old head shows a failing
  `merge-approved` titled "New push by ...", and after closing one without a
  merge its head shows one titled "Closed by ..." (seen on GitHub).

### Repository settings

- [x] The protection of `main` lists `test`, `quality / check`, `CodeQL`,
  `e2e` and `merge-approved` as required checks, `merge-approved` with the
  merge App's id, and applies to admins, verified by
  `gh api repos/kevinveenbirkenbach/cosmos/branches/main/protection`.
- [x] `gh api repos/kevinveenbirkenbach/cosmos/environments/updater` shows a
  `deployment_branch_policy` with custom branch policies, and
  `.../environments/updater/deployment-branch-policies` lists only `main`.

### Tests

- Unit: `.github/automerge/automerge.test.mjs` runs the four scripts of
  `.github/automerge/` against a stand-in for `gh`; the `test` job runs it
  with the other unit tests.
- Integration: actionlint and Quality's workflow lint pass on both files.
- E2E: one pull request merges itself after its checks turn green.
