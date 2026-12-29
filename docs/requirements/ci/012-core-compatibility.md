# 012 - Core Compatibility

## User Story

Infinito.Nexus core takes the cosmos role at a release tag. In two releases
running, core's own lints refused the role only after the work was done, and
once the role used a template that core did not have yet, which would have
stopped every cosmos deploy. Now every cosmos pull request shows within
minutes whether the core that will pin it accepts the role, so no release is
cut for nothing.

As the owner of cosmos, I want core's own rules to judge the role in every
pull request, so that I learn about a refusal while I can still change the
role.

## Decisions (proposed 2026-12-23; the owner confirms them)

1. **Core stays the one source** (*proposal*): the check runs core's lints
   out of a checkout of core. It copies none of them, and nothing changes in
   core. The pytest options come from `scripts/tests/code/run.sh` of that
   checkout, the lint folders and the package pins from its
   `pyproject.toml`. When core rewrites one of these places, the check ends
   with exit code 2 and names the file. Rejected: a copy of a lint or of
   the options, because it goes stale without a sign.
2. **The core that is checked** (*confirmed by the owner on 2026-12-23*):
   the head of core's `main`, because the next pin lands there. The first
   line of the output names its commit. Rejected: the core release that pins
   the role today, because it knows no rule that waits for the next one; a
   fixed core commit, because someone has to keep moving it.
3. **All lints, not a selection** (*proposal*): the check runs core's whole
   lint suite, about 2200 tests that need 15 to 22 minutes of processor
   time; decision 12 spreads them over two runners.
   Nearly every lint walks all roles, and a list of the ones that matter
   would miss the next new one. Rejected: core's `lint_scope`, because only
   two lints honour it.
4. **Whose finding it is** (*proposal*; the owner confirmed the bare name on
   2026-12-23): a failure that names `roles/web-app-cst-cosmos` fails the
   check, with file and line where core gives them. So does a failure that
   names only `web-app-cst-cosmos`: at least five core lints write it that
   way, among them the ones for the licence, the lifecycle and the garbage
   collector. Some lints name the role only in the parameters of a subtest.
   The JUnit report leaves these out, so the check reads them from pytest's
   summary and ends with exit code 2 when report and summary do not fit
   together. Every other failed assertion is about core itself and is only
   counted, in one line; decision 7 says what any other error means. The
   lints that read `locale/` belong there, since the checkout leaves that
   folder out. Rejected: counting the bare name as core's own, because core
   would then refuse a release that was green here.
5. **Includes** (*proposal*): core has a lint for the targets of
   `include_tasks`, but none for Jinja. So the check itself looks up every
   `include`, `import`, `from` and `extends` of a path starting with
   `roles/`, and in `tasks/` and `handlers/` every `include_tasks`,
   `import_tasks`, `include_role` and `import_role`, with the `*_from`
   arguments. A literal path behind `playbook_dir`, `role_path` or core's
   lookup `path_absolute` counts as literal. Jinja is read in the folders
   Ansible renders: `defaults`, `handlers`, `meta`, `tasks`, `templates` and
   `vars`. A path built from variables, or written in a form the check does
   not know, is printed as `not checked`.
6. **Lookups** (*proposal*; the owner confirmed the dotted names on
   2026-12-23): a lookup without a dot in its name needs a plugin in core's
   `plugins/lookup/` or in the role's own `lookup_plugins/`. A lookup of
   Ansible itself is written with its dotted name, as the role does today.
   This is stricter than core, whose own roles write `lookup('env', ...)`.
   Rejected: a list of Ansible's lookups in cosmos, because it goes stale. A
   plugin that belongs to another role is printed as `not checked`, because
   it works only after that role is loaded.
7. **Exit codes** (*proposal*): 0 when core accepts the role, 1 when a
   finding names it, 2 when the checkout is no core, or when a lint of core
   did not load or finish. An error that names the role is a finding like
   any other. A lint that ends with an error that does not name it and is no
   failed assertion did not finish; only a missing file of `locale/` is
   expected.
   A lint that core skips is named and not counted.
   A run that judged nothing never passes as green.
8. **The job** (*proposal*): `core` in `.github/workflows/ci.yml` runs on
   pull requests only: it installs packages without a fixed version, and a
   run on `main` could write caches that later runs trust. It checks out
   cosmos and core side by side, so nothing of core's run lands in the
   cosmos checkout. It installs the packages the lints import, with core's
   own pins; only their names stand in `tools/core/needs.py`. It holds no
   secret and `contents: read` only. Rejected: core's full development
   install, because the lints need less than half of it; an action that
   sets up Python, because the runner brings 3.12, the version core's own
   CI uses.
9. **Not required** (*proposal*): the job shows what core says and blocks no
   merge, because a change in core can turn it red without any fault in
   cosmos. Only the owner can make it a required check.
10. **Test list** (*proposal*, amends 011): the unit tests of `tools/core/`
    run in the `test` job. `python3 -m tools.core.tests <list>` appends one
    line per test to the list that 011 publishes. They stand in
    `tools/core/tests/`, because `tests/` holds twelve entries.
11. **Room in `tools/`** (*proposal*): `tools/` held twelve entries,
    Quality's limit. `names.py` moves to `tools/stars/`, whose stars it
    names.
12. **Two parts** (*proposal* of 2026-12-27, issue 81): the job runs twice
    side by side, each time with one part of core's lint files
    (`--part <part> <parts>`); GitHub itself counts the parts. The step has
    a limit of eight minutes and needed up to 408 seconds in one piece, all
    of it processor time on four busy cores. The path of a lint file alone
    decides its part, so a lint stays where it is when core adds another
    one, also when one part is run again later against a newer core.
    Without `--part` the command runs all lints. Rejected: every second
    file of the sorted list, because one new file moves all behind it, and
    a lint could then miss both parts; a higher limit, because it hides the
    growth; a third part, because the slower of two stays far below 360
    seconds.

What the check cannot see:

- Filters and modules the role uses; the owner left them out on 2026-12-23.
- Jinja tests the role uses, and roles named in `meta/main.yml`.
- Core files named in any other way, for example in `src`, `vars_files` or
  `lookup('ansible.builtin.template', ...)`, and lookups called as
  `with_<name>`.
- Lints that fail because of the role without naming it, for example a
  limit on a count over all roles.
- Core's integration and unit tests, its tests against external services,
  its other linters such as ansible-lint and ESLint, and a real deploy.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Owner confirms?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🔎 A · The check"]
        A1["📦 Put the role into the core checkout"]
        A1 --> A2["🧩 Look up includes and lookups"]
        A2 --> A3["🧪 Run core's lints"]
        A3 --> A4{"📄 Does a finding name the role?"}
    end
    A4 -- "🔴 yes: exit 1" --> A5["🔧 Fix the role in the same pull request"]
    A5 --> A1
    A4 -- "🟢 no: exit 0" --> B1
    A3 -- "⚠️ run incomplete: exit 2" --> A6["🧰 Repair the checkout or the settings"]
    A6 --> A1
    subgraph B["🚦 B · In every pull request"]
        B1["🏗️ Job core checks core's main in two parts"] --> B2{"💬 Owner feedback?"}
        B2 -- "✏️ changes" --> A1
    end
    B2 -- "👍 fits" --> C1["🏁 The next release goes to core"]
```

## Acceptance Criteria

### The check

- [x] `python3 -m tools.core <core checkout>` exits 0 for the role of
  `main` against core's `main`.
- [x] A copy of the role with `page.waitForTimeout(500)` in a spec exits 1
  and prints that spec and its line.
- [x] A copy with a Jinja include of a core template that does not exist
  exits 1 and prints the template and its line.
- [x] A copy with a lookup that does not exist exits 1 and prints the file
  and its line.
- [x] A copy with a shell template that is no valid Jinja, which core's
  lint names only in a subtest, exits 1 and prints the template.
- [x] An empty folder exits 2 and names what it lacks.
- [x] The first line of the output names the core commit; one line counts
  the failures about core itself.
- [x] `git status --short` in the cosmos checkout prints the same before
  and after `python3 -B -m tools.core <core checkout>`.
- [x] `tools/core/` imports nothing outside the standard library and
  `tools/`.

### The job

- [x] The job `core` checks out infinito-nexus/core at `main` without
  `locale/` and without persisted credentials, and every action is pinned
  to a full commit SHA.
- [x] The job holds `contents: read` and no other permission, and reads no
  secret.
- [x] The job ends within 10 minutes and uploads core's JUnit report and
  log.
- [ ] Each part uploads an artifact of its own, `core-lints-<part>`.
- [ ] The step `Check that core accepts the role` stays under 360 seconds
  in both parts in three runs in a row (issue 81).
- [x] The two parts together run exactly the tests that one run without
  parts runs, each once.
- [x] The job is green on a pull request that leaves the role as it is.
- [x] `actionlint` finds nothing in `.github/workflows/`.

### Tests

- Unit: [x] includes: existing, missing and variable paths of every
  statement and of both task forms, with their lines; [x] lookups: the same
  for `lookup`, `query` and `q`; [x] report: a finding by path, by bare
  name, with details below it and in the parameters of a subtest, a failure
  about core, an empty report, a report that does not fit the log, a lint
  that was skipped or did not load or finish; [x] source: comments, raw
  blocks and text outside Jinja name nothing; [x] settings: the options,
  folders and pins come from core, and a missing one is named; [x] command:
  the exit codes 0, 1 and 2, and the role replaces the one in the checkout;
  [x] parts: every lint file belongs to exactly one, a new file moves no
  other one, and a part that does not exist or holds no lint is an error;
  [x] the test list gets one line per test.
- Integration: [x] the job `core` runs the check against the real core.
- E2E: n/a: the check has no page and no visitor.
