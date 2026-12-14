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
   Since 2026-12-14 (operator pick on decision fdc51df5, after PR 22
   merged with its `e2e` job red): the `enable` job runs only when the label
   `automerge` is added by a user that `.github/CODEOWNERS` of the base
   commit lists for `*`; a later push drops the label and disables
   auto-merge, so every new head needs a new label. `e2e` is a required
   check and the protection applies to admins too. Rejected: merging every
   pull request from this repository once green, because push access then
   equals merge access and a pull request can edit the workflow behind its
   own required checks; no auto-merge at all and a bot author with a
   required review, both safer but slower or needing a new App identity.
3. **Operator steps**: the operator creates the environment `updater` with
   `BOT_APP_CLIENT_ID` and `BOT_APP_PRIVATE_KEY`, enables auto-merge in the
   repository settings and adds a ruleset on `main` that requires the
   `test` and `quality` checks. Agents never touch secrets or settings.
   Since 2026-12-11 (operator pick 6a3bbe25): Dependabot runs cannot read
   environment secrets, so the operator also stores both names, for the
   same App, as Dependabot secrets
   (`gh secret set <name> --app dependabot`); the `dependabot` job of
   `automerge.yml` reads them there.
4. **Pins**: every third-party action is pinned to a full SHA with its
   version as a comment; Dependabot's existing grouped weekly update keeps
   them fresh and merges through auto-merge once green.
   Operator note 2026-12-12 (pick c4957197): Dependabot waits a 7-day
   cooldown before proposing a release, and the `dependabot` job enables
   auto-merge only for the two `github-actions-*` groups. Bumps of
   `actions/create-github-app-token` and the Quality pin
   (`infinito-nexus/quality*`) land in their own `key-handler-*` group, and
   a single-dependency security pull request carries no group name, so a
   human merges both. A pull request written by an agent or a person still
   goes through the `enable` job.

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
- [ ] A pull request with a failing unit test shows the `test` check red.
- [ ] `quality check --base origin/main` run locally on the branch, the
  differential check the `quality` job runs, reports 0 findings.

### Auto-merge

- [ ] `.github/workflows/automerge.yml` triggers on `pull_request_target`
  and its job condition excludes drafts and forks.
- [x] The workflow grants `contents: read` at the top level and nothing more.
- [ ] A non-draft pull request from this repository shows auto-merge enabled
  within five minutes after a code owner adds the label `automerge`, and
  stays without auto-merge when anyone else adds it.
- [ ] A push to a labelled pull request removes the label `automerge` and
  disables its auto-merge.
- [ ] A Dependabot pull request shows auto-merge enabled by the `dependabot`
  job, which reads `BOT_APP_CLIENT_ID` and `BOT_APP_PRIVATE_KEY` from the
  Dependabot secrets.
- [ ] `.github/dependabot.yml` sets `cooldown.default-days: 7`, and the
  `dependabot` job condition of `automerge.yml` admits only a
  `github.head_ref` starting with `dependabot/github_actions/github-actions-`
  followed by `version-` or `security-`.

### Repository settings

- [ ] The ruleset on `main` lists `test` and `quality` as required checks,
  verified by `gh api repos/kevinveenbirkenbach/cosmos/rulesets`.
- [ ] `gh secret list --app dependabot` lists `BOT_APP_CLIENT_ID` and
  `BOT_APP_PRIVATE_KEY`.

### Tests

- Unit: n/a: the change is workflow configuration; the `test` job runs the
  existing unit tests.
- Integration: actionlint and Quality's workflow lint pass on both files.
- E2E: one pull request merges itself after its checks turn green.
