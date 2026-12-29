# 006 - Public Coordinates

## User Story

As a page that draws a layer over the sky, such as the weather layer, I want
the public state of cosmos to carry the latitude and longitude of the place
it draws the sky for, rounded to a precision the deployment controls, so
that the layer shows the weather of that same place without asking the
visitor again, while the deployment default stays the fallback.

## Decisions (operator-confirmed 2026-12-11; do not re-litigate)

Picks of 2026-12-09 plus the operator's "Write all 5" of 2026-12-11
(card 691db65384d5568a), which confirmed the remaining proposals as written.

1. **Cosmos exposes coordinates** (operator pick 2026-12-09, card
   81035a4c0031a242): the public state of cosmos carries latitude and
   longitude beside the place; the weather layer reads them; the deployment
   default stays the fallback. Rejected by the pick: the deployment default
   only (`WEATHER_LATITUDE`, `WEATHER_LONGITUDE`, one place for every app of
   a deployment); the weather role geocoding the place name on the server
   (a third provider and one more cached route).
2. **Today** (context, no decision): `window.cosmos.settings`
   (`wire()` in `ansible/roles/web-app-cst-cosmos/files/javascript/cosmos.mjs`)
   returns the `settings` getter of `CosmosSky` (`sky.js`), whose `place`
   is only the source label of `#placeNow()`: `attribute`, `gps`,
   `timezone`, `default` or `none` (`SOURCE_LABELS`), never coordinates.
   `#placeNow()` takes the `latitude` and `longitude` attributes, then the
   GPS place (`#locate()` rounds it to 0.01°, `keepPlace()` in `prefs.js`
   keeps it in `localStorage`), then `zonePlace()` of the browser's time
   zone with the deployment default `home()` of `data-cosmos` as fallback
   (`astro/astro.js`, set in `mount()`). The coordinates show only in the panel
   note, at one decimal. `cosmos:change` (`emit()` in `dom.js`) fires on a
   stage change, after `#locate()` and after `#forget()`, not when the
   `latitude` or `longitude` attribute changes
   (`attributeChangedCallback()` only calls `refresh()`). The Playwright
   spec (`tests/e2e/playwright/playwright.spec.js`) reads `settings.place` as
   that label. The weather library (its requirement 001, decision 11)
   reads `window.cosmos.settings.place` as an object with `latitude` and
   `longitude` (weather `Embedding.md`, `tests/state.test.mjs`), so with
   today's label it falls back to its `data-weather` default in every
   designed app.
3. **The place the sky is drawn for**: the published
   coordinates are those of `#placeNow()`, rounded as decision 8 sets. A
   `none` source publishes `null` for both, never `0, 0`, so a reader falls
   back to its own default. The same holds whenever the place cosmos
   publishes is unknown, whatever the label: with `no-gps`, a GPS place
   whose time zone place is `none` and that has no deployment default
   publishes `null` for both while `place` stays `gps`.
4. **Change event**: every `cosmos:change` cosmos emits today (settings
   write, entering and leaving explore mode, stage change, after
   `#locate()` and after `#forget()`, all in `sky.js`) stays as it is and
   carries the published coordinates.
   The one new trigger is a change of the `latitude` or `longitude`
   attribute: it fires `cosmos:change` only when the published
   coordinates differ after rounding.
5. **Cosmos itself sends nothing**: no new request, cookie or
   storage; the coordinates are only readable by scripts of the page.
   Decision 12 of 001 ("coordinates ... never reach a cookie or a
   server") gets one sentence: cosmos publishes the rounded place to the
   page's scripts, and a consumer that sends it to a server needs its own
   legal basis, as `Embedding.md` already says for a tile service (005).
6. **Documented**: `Embedding.md` names the new fields, the
   precision setting with its default, the `null` case and the event under
   Menus, and lists `precision` with the `data-cosmos` keys and the
   `<cosmos-sky>` attributes.
7. **Fields beside place** (operator pick 2026-12-09, card
   e8a950de85591623 "Add fields beside place"): `place` stays the source
   label; `latitude` and `longitude` join the settings beside it. Nothing
   that reads `place` today breaks; the weather library reads the two new
   fields instead, a change to weather 001 decision 11, its `Embedding.md`
   and its place reading in its own repository. Rejected: `place` becoming
   `{latitude, longitude, source}` (every reader of the label breaks, the
   cosmos Playwright spec included, and the public API changes); a new key
   `where` beside `place` (the same change for weather, plus a second name
   for the same place).
8. **Precision configurable, default 0.1° for every source** (operator
   pick 2026-12-09, card 63bd0cb6c071a867, answer "konfigurierbar default
   1"): the published precision is a setting; without it every source is
   rounded to 0.1° (about 11 km) before it reaches the settings or the
   event, the cell the weather layer sends anyway. The setting lives in
   cosmos's own configuration form: a `data-cosmos` key `precision` that
   the module passes on as the `<cosmos-sky>` attribute `precision`, like
   `tiles` (005); a page that places `<cosmos-sky>` itself sets the
   attribute. It is a deployment or page setting, not a visitor preference
   in the `cosmos` cookie. Its values, the four precisions the card
   offered: `0.1` (default), `0.01` (about 1 km, as cosmos keeps
   a GPS place today), `exact` (each source's own precision: an attribute
   exact, GPS 0.01°) and `no-gps` (for a GPS place the public state carries
   the place cosmos would use without GPS, time zone else default). A
   finer value than the default is a deliberate deployment choice: the
   deployment then publishes a more precise place of its visitors to every
   script of its pages and answers for that itself, which `Embedding.md`
   states. An unknown value reads as `0.1`.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["📍 A · Public coordinates"]
        A1["🧮 latitude and longitude beside place"] --> A2["⚙️ precision setting, default 0.1° for every source"]
        A2 --> A3["🚫 null for an unknown place"]
        A3 --> A4["📣 cosmos:change on a place change"]
        A4 --> A5{"🧪 Unit + Playwright green, negative control red?"}
        A5 -- "🔴 no: fix" --> A1
        A5 -- "🟢 yes" --> AF{"💬 Operator feedback on the Embedding text?"}
        AF -- "✏️ changes" --> A1
    end
    AF -- "👍 fits" --> B1
    subgraph B["🌦️ B · Weather reads it"]
        B1["🔗 Weather repository: reads latitude and longitude beside place"] --> B2["🏠 data-weather stays the fallback"]
        B2 --> B3{"🧪 Weather unit + Playwright green?"}
        B3 -- "🔴 no: fix" --> B1
        B3 -- "🟢 yes" --> BF{"💬 Operator feedback on a designed app with both layers?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> D1["🏁 Review, commit with operator OK, release hand-over"]
```

## Acceptance Criteria

### Public state

- [x] With `latitude="52.5200"` and `longitude="13.4050"` set and no
  `precision`, `window.cosmos.settings` carries `latitude` `52.5`,
  `longitude` `13.4` and `place` `attribute`.
- [x] With a stubbed GPS position of 48.1374, 11.5755 and no `precision`,
  the settings carry `48.1`, `11.6` and `place` `gps`.
- [x] With the time zone `UTC`, or `Etc/UTC` as some systems name it, and
  no `data-cosmos` default, both coordinates are `null` and `place` is
  `none`.
- [x] `settings.place` still returns the source label, and the existing
  Playwright checks of it pass unchanged.

### Precision setting

- [x] Without `precision`, no published value carries more than one
  decimal, for every source (unit test over every source).
- [x] `data-cosmos` `{"precision": "0.01"}` reaches the `<cosmos-sky>`
  attribute `precision`, and the stubbed GPS place is published as
  `48.14`, `11.58`.
- [x] With `precision="exact"`, the attribute place is published exactly
  as set and the GPS place at 0.01°.
- [x] With `precision="no-gps"`, a GPS place is published as the time zone
  place (else the default) with `place` `gps`, and an attribute place at
  0.1°.
- [x] With `precision="no-gps"`, a stubbed GPS position, the time zone
  `Etc/UTC` and no `data-cosmos` default, both coordinates are `null`
  and `place` is `gps`.
- [x] `precision="5"` or any other unknown value publishes like `0.1`.
- [x] The cosmos panel offers no precision control, and the `cosmos`
  cookie holds no precision.

### Event

- [x] Changing the `latitude` attribute to another cell, at a time and
  place where the stage stays the same, fires exactly one `cosmos:change`
  whose detail carries the new coordinates; a change within the same
  rounded cell fires none.
- [x] A change within the same rounded cell that moves the sky into
  another stage fires only the existing stage event, with unchanged
  coordinates.
- [x] `#forget()` after a GPS place fires its `cosmos:change` with the
  fallback place, also with `precision="no-gps"`, where the published
  coordinates stay the same; when the forget also changes the stage, the
  existing stage event fires before it, and the two are not merged.

### No new traffic

- [x] A page load with cosmos alone makes no new request and writes no
  cookie or storage entry beyond the GPS place `keepPlace()` already keeps
  (Playwright request and storage log, compared with the current release).

### Weather

- [x] In a page with both layers, the weather request cell equals the
  published `latitude` and `longitude` rounded to 0.1°; with `null`
  coordinates it equals the `data-weather` default, whatever `place`
  says (Playwright, `tests/e2e/specs/sky-place.spec.js` of the weather
  repository, which loads the released cosmos beside it).

### Tests

- Unit: `tests/cosmos.test.mjs` (or a new `tests/place.test.mjs`) covers
  the two new fields per source, each `precision` value and the unknown
  one, `null` for `none` and the event on a place change, each with a
  negative control that fails on HEAD (today the settings carry no
  coordinate); `tests/mount.test.mjs` covers the `precision` key passed
  from `data-cosmos` to the element.
- Integration: the role deploy serves the changed `cosmos.js` with the same
  headers; weather's `tests/state.test.mjs` runs against the real settings
  shape instead of a stub.
- E2E: the role's `playwright.spec.js` checks the settings for a pinned
  place and a stubbed GPS position with the default and with `0.01`, the
  event on an attribute change, and the request and storage log; with the
  weather role placed, one page shows both layers on the same cell.
