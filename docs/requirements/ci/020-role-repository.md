# 020 - The Role in Its Own Repository

## User Story

This repository holds two things: the sky library, which any page can use,
and the role that installs it on an Infinito.Nexus server. Infinito.Nexus
wants every role in a repository of its own, under a normal name, tested by
the checks of core. Whenever core places the role today, it warns that the
name `web-app-cst-cosmos` is out of date, and it will stop to accept such
names once the last role has moved.

As the owner of cosmos, I want the role in a repository of its own that
takes a released library by version and checksum, so that the library stays
free of server matters and every new sky on a server is one visible change.

As a visitor, I want to notice nothing of it: the same sky, the same
settings, the same address.

## Decisions (2026-12-25; the owner confirms the proposals)

1. **When** (*accepted by the owner, card `320111b5c486359b`*): after the
   next small release of cosmos and after the slot for walle, one line in
   the proxy template that lets core's access rules reach this page. So no
   open work has to move along. Rejected: at once, because both would have
   to be built twice; waiting until core refuses the old names, because
   then the move is urgent.
2. **How the role gets the library** (*accepted by the owner, the same
   card*): by version and checksum from a release of cosmos. Rejected: a
   copy inside the role repository, because then two places hold the same
   code and nobody sees which one is right.
3. **Names** (*proposal*): the repository is `infinito-nexus/i8-role-cosmos`,
   the role `web-app-cosmos`, as core requirement
   [142](https://github.com/infinito-nexus/core/blob/main/docs/requirements/142-official-roles.md)
   asks in D1 and D2. The service key `cosmos` and the address
   `cosmos.<DOMAIN_PRIMARY>` stay.
4. **A file to download** (*proposal*): cosmos has only tags today. From now
   on a release also holds one archive with the published files,
   `modules.json` and the texts of the panel, built by a workflow from the
   tagged commit. Rejected: the archive GitHub builds for a tag, because its
   checksum may change; single files by commit, because about thirty
   downloads can fail one by one.
5. **Download once** (*proposal*): the role downloads the archive on the
   machine that deploys, checks its SHA-256 and keeps it. A later deploy of
   the same version needs no network. A wrong checksum stops the deploy
   before a file on the server changes. Rejected: a download by the
   visitor's browser, because the sky comes from the own server only.
6. **The mark of the version** (*proposal*): core writes the change time of
   `files/javascript/cosmos.mjs` inside the role into the address of the
   script. That file will not be there any more. The role names its library
   version in `meta/`, and core takes the mark from there. This is a change
   in core and is on its `main` before the role moves, in a form that works
   for both roles.
7. **Where the library lives** (*proposal*): `library/` at the root of this
   repository takes `files/` and `locale/` of today's role. The tests, the
   tools and the guide follow the new path; no line of the library changes.
8. **Which tests go where** (*proposal*): everything a page without a server
   can prove stays here and keeps running in three browsers. The role keeps
   a short spec: the page of its own, the script on the page of another app,
   the strict content security policy.
9. **The check against core** (*proposal*, amends 012): the job `core` moves
   with the role, where core's own verify replaces it. This repository no
   longer needs a checkout of core.
10. **Licence** (*proposal*): MIT, as today.
11. **A clean cut** (*proposal*): on the shared address of a server the
    folder changes from `roles/web-app-cst-cosmos/` to
    `roles/web-app-cosmos/`. Core builds that address itself. A page that
    names it by hand has to change it, so the release that drops the role
    from this repository says so as a breaking change. Rejected: serving
    both folders, because the old one would never leave.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Owner confirms?"}
        P2 -- "✏️ corrections" --> P1
        P2 -- "🤖 yes" --> P3["🌌 Small release and slot are out"]
        P3 --> P4["👤 Owner creates the empty repository"]
    end
    P4 --> A1
    subgraph A["📦 A · Library as a release"]
        A1["🗂️ Library moves to library/"] --> A2["🏷️ Release with archive"]
        A2 --> A3{"🧪 Archive equals the tagged files?"}
        A3 -- "🔴 no: fix" --> A2
    end
    A3 -- "🟢 yes" --> B1
    subgraph B["🔗 B · Core gets ready"]
        B1["🏷️ Mark of the version from meta/, for both roles"]
        B1 --> B2{"🧪 Old role still green on core's main?"}
        B2 -- "🔴 no: fix" --> B1
    end
    B2 -- "🟢 yes" --> C1
    subgraph C["🧱 C · Role repository"]
        C1["🧰 Core's tool renders the frame"]
        C1 --> C2["🚚 Role moves and downloads the archive"]
        C2 --> C3{"🧪 Verify of core green?"}
        C3 -- "🔴 no: fix" --> C2
    end
    C3 -- "🟢 yes" --> D1
    subgraph D["📇 D · Core takes the new role"]
        D1["📇 New entry replaces the old one"]
        D1 --> D2{"💬 Owner feedback on a test server?"}
        D2 -- "✏️ changes" --> C2
    end
    D2 -- "👍 fits" --> E1["🧹 Role leaves this repository"]
```

## Acceptance Criteria

### Library

- [ ] A release of cosmos holds one archive, and its SHA-256 stands in the
  release text.
- [ ] The files of the archive are byte for byte the files of `library/` at
  the tagged commit (the workflow compares them and fails otherwise).
- [ ] Building the archive twice from one commit gives the same checksum
  (unit test).
- [ ] `git log --follow` finds the history of `cosmos.mjs` behind the move,
  and the unit and browser tests that ran before it all run after it.

### Role

- [ ] `python -m cli.contributing.role.audit <path>` of core reports nothing
  for the checkout of `i8-role-cosmos`.
- [ ] Its workflow `verify.yml` is green on `main` and calls
  `call-role-verify.yml` at the commit that `infinito.yml` names.
- [ ] With a wrong checksum the deploy stops with a message that names file,
  expected and found checksum, and no file on the server has changed
  (integration test).
- [ ] A second deploy of the same version sends no request for the archive
  (integration test).
- [ ] No file of the library is tracked in the role repository
  (`git ls-files`).

### Core

- [ ] Before the role moves, core's `main` takes the mark of the version from
  `meta/` where a role names it there, and a deploy of the old role is still
  green.
- [ ] `meta/official_roles.yml` lists `web-app-cosmos` with `bundled: true`,
  and a run of core prints no warning about an old role name.
- [ ] The address of the script carries a mark that changes with the library
  version and with nothing else (unit test in core).
- [ ] No file of core outside `docs/` names `web-app-cst-cosmos`.

### Visitor

- [ ] A visitor who chose a mode before the move still has it afterwards, on
  the page of cosmos and on the page of another app (Playwright, the same
  cookie before and after).
- [ ] The standalone page answers at `https://cosmos.<DOMAIN_PRIMARY>/` and
  passes its spec in a deploy.

### Tests

- Unit: [ ] building the archive; [ ] the mark of the version in core.
- Integration: [ ] wrong checksum and second deploy, against a small web
  server of the test.
- E2E: [ ] the spec of the role in the verify run of core, and the browser
  tests of the library here.

## Only the owner can do this

- Create the empty repository `infinito-nexus/i8-role-cosmos`.
- Rename the group in the inventory of a server that already runs the role.
