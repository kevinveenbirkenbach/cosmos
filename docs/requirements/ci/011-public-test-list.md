# 011 - Public Test List

## User Story

As an agent or reviewer who proves a requirement criterion from CI, I want
every CI run to publish the names and results of the tests it ran as a
check run that the public GitHub API serves, so that I can cite the exact
passing test for a commit without a login, since job logs answer an
anonymous request with 403.

## Decisions (operator-confirmed 2026-12-18; do not re-litigate)

1. **Goal**: CI publishes the list of tests it ran, each with its result,
   as public check-run text (operator pick d6cd6c22). Rejected: the job
   summary, because the API does not serve it; downloading job logs or
   artifacts, because both need a login.
2. **Mechanism**: CI writes the list into an artifact; a separate workflow
   `.github/workflows/test-list.yml`, started by `workflow_run` when `CI`
   completes, reads that artifact and creates the check run `test-list` on
   `github.event.workflow_run.head_sha`, the head commit of the pull request
   or the pushed commit of `main`, not the merge commit a pull request run
   checks out (operator pick a85e2ceb). A cancelled CI run or one missing
   either artifact ends `test-list.yml` with success and no check run, since
   a newer push replaced it. Amended by 015, decision 8: there are four
   artifacts, one of the unit tests and one per browser, and a missing one no
   longer holds back the others. Only this workflow holds
   `checks: write`; no job that runs code of a pull request gets it.
   GitHub runs a `workflow_run` workflow only from the default branch, so
   the pull request that adds `test-list.yml` cannot show the check run;
   the first proof is the first pull request opened after that merge.
   Rejected: `checks: write` on the CI jobs, because code of any pull
   request could then write check runs under any name and fork pull
   requests get no write token at all; `::notice::` annotations, because
   GitHub keeps at most ten per step, too few for a full list.
3. **Producers**: the list comes from reporters kept in this repository:
   a reporter module for `node --test` and a reporter for Playwright, both
   writing the same line format, `<result> <file> > <test name>` with the
   result `pass`, `fail` or `skip`. The default console reporters stay, so
   the job logs keep their output. Amended by 015, decision 8: an end-to-end
   line reads `<result> [<browser>] <file> > <test name>`. Amended by 012,
   decision 10: the `test` job adds the Python tests of `tools/core/`.
4. **Untrusted artifact**: `test-list.yml` never checks out or runs code of
   the tested commit; it runs its own script from `main`, treats the
   artifact as text, drops control characters other than the line feed,
   and clips the text to the API limit of 65535 characters with a closing
   line that names how many lines were dropped.
5. **Effect on merging**: the check run concludes `neutral`, whatever the
   results, and is never a required check; the test jobs stay the gate.
   Its title counts the results of the full list, before any clipping,
   `<p> passed, <f> failed, <s> skipped`.
6. **Scope**: the `test` and `e2e` jobs each upload their list; the check
   run holds both, unit tests first. horizon gets the same workflow in its
   requirement 003, which follows the same rules for its single `test` job.
   Amended by 015, decision 8: the end-to-end tests of each browser have a
   check run of their own, `test-list (<browser>)`; `test-list` holds the unit
   tests.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🛠️ A · Reporters"]
        A1["🧩 Unit and Playwright reporters"] --> A2{"🧪 Format tests green?"}
        A2 -- "🔴 no: fix" --> A1
    end
    A2 -- "🟢 yes" --> B1
    subgraph B["📤 B · Publishing"]
        B1["📦 CI uploads test-list artifacts"] --> B2["🔐 test-list.yml posts"]
        B2 --> B3{"🧪 Clipping and count tests green?"}
        B3 -- "🔴 no: fix" --> B2
    end
    B3 -- "🟢 yes" --> D1["🏁 Review, commit with operator OK, merge"]
    D1 --> C1
    subgraph C["🔎 C · Proof on GitHub after the merge"]
        C1["🚀 First PR after the merge"] --> C2{"🌐 Public test-list?"}
        C2 -- "🔴 no: fix" --> B1
        C2 -- "🟢 yes" --> CF{"💬 Operator feedback?"}
        CF -- "✏️ changes" --> A1
    end
    CF -- "👍 fits" --> E1["🤝 Hand-over"]
```

## Acceptance Criteria

### Reporters

- [x] `node --test` in the `test` job runs with the repository's reporter
  module besides the default reporter and writes one line per test in the
  format of decision 3.
- [x] Playwright in the `e2e` job runs with the repository's reporter
  besides its default reporter and writes one line per test in the same
  format.
- [ ] Both jobs upload their list as an artifact, also when a test fails
  (seen for the `e2e` job in the CI run 51941373031, which failed in
  Firefox; the `test` job has not failed on GitHub yet).

### Publishing

- [x] `.github/workflows/test-list.yml` triggers only on `workflow_run` of
  `CI` with `types: [completed]`, declares `checks: write` and
  `actions: read` and no other write permission.
- [x] `test-list.yml` checks out nothing from the tested commit and runs
  no file from the artifact.
- [x] After a CI run of a pull request, with `<head>` the pull request's
  head commit, `curl -s
  https://api.github.com/repos/kevinveenbirkenbach/cosmos/commits/<head>/check-runs`
  without a token lists a check run `test-list` with conclusion `neutral`.
- [x] Its `output.text` holds one line for every test of the `test` and `e2e`
  jobs of that run, unit tests first (amended by 015, decision 8: the lines of
  each browser stand in a check run of their own, and by 012, decision 10: the
  Python tests of `tools/core/` follow): the line count equals the test counts
  `node --test`, `python3 -m tools.core.tests <list>` and `npx playwright test
  --list` report in a local checkout of `refs/pull/<n>/merge`, the commit that
  run tested, and the title counts the same lines.
- [x] A list longer than 65535 characters is clipped and ends with a line
  naming the number of dropped lines.
- [x] A cancelled CI run leaves no `test-list` check run and no failed
  `test-list.yml` run.
- [x] `test-list` is not among the required checks of `main`: `curl -s
  https://api.github.com/repos/kevinveenbirkenbach/cosmos/rules/branches/main`
  lists no `test-list` status check, and the operator confirms the same
  for the classic branch protection.

### Tests

- Unit: [x] a test feeds the node reporter module a recorded event stream
  and checks one line per test with the right result; [x] a test checks
  that the clipping keeps the text within 65535 characters and names the
  dropped lines; [x] a test checks that control characters other than the
  line feed are removed while every line survives; [x] a test checks that
  the title counts the full list when the text is clipped; [x] a test
  feeds the Playwright reporter recorded results and checks the same line
  format; [x] a test checks that a cancelled run and a run missing an
  artifact end the posting script with success and no check run request
  (amended by 015, decision 8: a run missing a list posts the others).
- Integration: n/a: the reporters and the posting script are plain modules
  without a service between them; the proof on GitHub covers the joint.
- E2E: [x] the anonymous API, line count and required-check criteria
  above, read from the check run of the first pull request opened after
  the implementation is on `main`; [x] the cancelled-run criterion, read
  from the `test-list.yml` run that follows a CI run superseded by a
  second push to that pull request (the CI runs 51474839549, 51398447756
  and 51337146757 were cancelled; the runs of `test-list.yml` after them
  ended green and their commits carry no `test-list` check run).
