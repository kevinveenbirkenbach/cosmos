# 005 - Regional Horizon

## User Story

As a visitor, I want the cosmos horizon to show the real hills and
mountains around my place and, when I look down, a map of my region, so that
the sky sits on the landscape I actually stand in.

## Decisions (operator-confirmed 2026-12-05; do not re-litigate)

1. **Library**: skyline and map ground come from the separate repository
   `github.com/kevinveenbirkenbach/horizon` (its requirement 001), an ES
   module without dependencies under MIT, reusable outside cosmos.
   Rejected: a module inside cosmos moved out later, because the operator
   wants the reusable tool in its own repository from the start.
2. **Delivery**: the cosmos role serves a copy of `horizon.mjs`, pinned by
   sha256 in a unit test like the Skills hub pins `cosmos.js`, next to
   `cosmos.mjs`. Cosmos imports it with `import()` only when a switch below
   is on, so a page with both switches off loads not one byte more than
   0.5.1.
3. **Switches**: two settings stored in the `cosmos` cookie and offered as
   panel toggles, `skyline` and `map`, each `off` by default and
   independent. Both act only while the horizon is `on` (002).
4. **Tile source**: the attribute `tiles` names the base URL of a tile
   service with the paths `/elevation/{z}/{x}/{y}.png` and
   `/map/{z}/{x}/{y}.png`, normally the same-origin proxy of the
   `web-app-cst-horizon` role. Without `tiles` both toggles stay hidden, so
   no page ever calls a server it did not name. Rejected: public tile
   servers called from the browser, because they learn the visitor's place,
   OpenStreetMap's usage policy forbids that kind of load and Core's CSP
   would have to open.
5. **Drawing**: the skyline replaces the flat ground edge by the elevation
   angle profile per azimuth; the map is mapped onto the ground below the
   horizon in an azimuthal equidistant layout, straight down being the
   visitor's place and the horizon being the skyline radius, north aligned
   with the sky's north. Rejected: a true perspective from eye height,
   because at standing height the map would show only the first hundred
   metres below ten degrees of depression.
6. **Attribution**: while the map is drawn, the panel and a corner line of
   the sky show the map and elevation credits the horizon library returns.
   Amended by 009 (operator 2026-12-16): no credit stands over the sky; the
   panel's Credits section lists the map and elevation sources while their
   switch is on.
   Amended again (operator 2026-12-23, 009 decision 8): while the map is
   drawn, the line "© OpenStreetMap contributors" stands in the corner of the sky.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> H1["📦 horizon 001 done and released"]
    H1 --> A1
    subgraph A["⛰️ A · Skyline"]
        A1["🏔️ Lazy import, skyline edge"] --> A2{"🧪 Unit + Playwright green?"}
        A2 -- "🔴 no: fix" --> A1
        A2 -- "🟢 yes" --> AF{"💬 Operator feedback on screenshots?"}
        AF -- "✏️ changes" --> A1
    end
    AF -- "👍 fits" --> B1
    subgraph B["🗺️ B · Map ground"]
        B1["🧭 Map below horizon, attribution"] --> B2{"🧪 Unit + Playwright green?"}
        B2 -- "🔴 no: fix" --> B1
        B2 -- "🟢 yes" --> BF{"💬 Operator feedback on screenshots?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> D1["🏁 Review, commit with operator OK, release hand-over"]
```

## Acceptance Criteria

### Loading

- [x] With `skyline` and `map` off, a page load requests no `horizon.mjs`
  and no tile.
- [x] Without the `tiles` attribute the panel shows neither toggle.
- [x] Switching `skyline` on requests `horizon.mjs` once and only tiles under
  the `tiles` base URL.
- [x] The served `horizon.mjs` matches the sha256 recorded in
  `tools/horizon.lock.json`, which `tools/horizon.py <tag|commit>` writes
  together with the copy (operator pick eac59fcc, 2026-12-11), checked by
  `tests/horizon-pin.test.mjs`.

### Skyline

- [x] With `skyline=on`, a stubbed profile with 5 degrees at azimuth 90
  raises the ground edge at east to the drawn position of altitude 5.
- [x] A star at altitude 3 degrees behind that edge is not drawn.

### Map ground

- [x] With `map=on`, looking straight down shows the map tile containing the
  visitor's place at the image centre.
- [x] The map's north on the ground lines up with the compass `N` label.
- [x] While `map` is on, the panel's Credits section shows the map credit
  (009; a line on the sky before).

### Tests

- Unit: `tests/horizon-pin.test.mjs` checks the copy against its lock; `tests/regional.test.mjs`
  covers the profile-to-edge mapping and the azimuthal equidistant ground
  mapping.
- Integration: the role deploy serves `horizon.mjs` next to `cosmos.mjs`
  with the same headers.
- E2E: the role's `playwright.spec.js` routes tile requests to fixtures,
  asserts the request lists above and screenshots skyline and map ground.
