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
7. **Ridges in a row** (look picked by the operator 2026-12-26, "gentle
   mountains, real landscape, slightly raised"; the rest is a proposal of
   2026-12-27): where the horizon library offers `ridges()`, the landscape is
   a list of ridges instead of one edge. Cosmos asks for the bands that end 2,
   6, 12, 18 and 25 km away and paints them far to near, in whatever order
   the library answers. Each is mixed from the
   colour of the ground and the sky's own colour at the horizon, with more of
   the sky the farther it is. With `map` on, the map lies over all of them.
   Without `ridges()` the one skyline of decision 5 stays. Rejected: colours
   of their own per layer, because they are wrong at another hour.
8. **Height** (proposal 2026-12-27): the setting `relief` draws the hills 1,
   1.5, 2, 2.5 or 3 times as high as they are, 1 by default. The raised edge
   is worked out in one place and everything that hides behind the hills reads
   it. Rejected: the angle times the factor, because 35 degrees times 3 would
   pass the zenith; a slider, because every other setting is a row of keys.
   A page sets its default as `relief` in `data-cosmos`.
9. **Ground colour** (picked by the operator 2026-12-29 from four pictures,
   "green hills"): the ground is green, light by day and dark at night, and
   fades between the two while the sun stands between 12 degrees above and 8
   below the horizon. A page with a sky of its own keeps the ground in the
   tones of that sky, because green would not suit every page.
   Proposal 2026-12-31: the ground keeps 4.5:1 to `--cosmos-text` at every
   height of the hills. Where that colour changes between light and dark, near
   4.5 degrees of the sun, the ground changes with it in one step.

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

### Ridges and height

- [x] With a library that offers `ridges()`, each ridge is painted behind the
  nearer one and is paler and closer to the colour of the sky the farther it
  is, at noon, at dusk, at night and with light and dark colours of the page
  (`node --test "tests/explore/ridges.test.mjs"`).
- [x] Stars, planets, compass letters and the map end at the raised edge that
  is drawn, in every direction of the view (the same file, and for the map
  `node --test "tests/sky/light.test.mjs"`).
- [x] The hills cosmos asks the pinned library for end at that library's own
  skyline, and its ridges, if it has any, come farthest first
  (`node --test "tests/horizon-pin.test.mjs"`).
- [x] An answer of `ridges()` that lacks a ridge, a distance or an angle counts as a
  failed load: the panel says so and cosmos tries again
  (`node --test "tests/explore/ridges.test.mjs"`).
- [x] Without `ridges()` and with `relief` 1 the ground is one shape along the
  same points as before (the same file).
- [x] The nearest hills are green and stand out from the sky at every height
  of the sun, brighter by day than at night; a page with a sky of its own
  gets a ground in the tones of that sky (the same file).
- [x] A standing view traces its ridges once (the same file).
- [x] `relief` holds as attribute, as setting and as key of the panel, and the
  visitor's choice wins (`node --test "tests/panel/relief.test.mjs"`).

### Map ground

- [x] With `map=on`, looking straight down shows the map tile containing the
  visitor's place at the image centre.
- [x] The map's north on the ground lines up with the compass `N` label.
- [x] While `map` is on, the panel's Credits section shows the map credit
  (009; a line on the sky before).

### Tests

- Unit: `tests/horizon-pin.test.mjs` checks the copy against its lock; `tests/regional.test.mjs`
  covers the profile-to-edge mapping and the azimuthal equidistant ground
  mapping; `tests/explore/ridges.test.mjs` and `tests/panel/relief.test.mjs` cover
  the ridges and their height with the fixture `tests/fixtures/ridges.mjs`.
- Integration: the role deploy serves `horizon.mjs` next to `cosmos.mjs`
  with the same headers.
- E2E: the role's `playwright.spec.js` routes tile requests to fixtures,
  asserts the request lists above and screenshots skyline and map ground.
