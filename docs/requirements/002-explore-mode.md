# 002 - Explore Mode

## User Story

As a visitor of any page that carries the cosmos, I want to bring the sky to
the front, look around it in every direction and switch the horizon off, so
that I can explore the real sky above and below me without the host page
losing a single click while I do not.

## Decisions (operator-confirmed 2026-12-05; do not re-litigate)

1. **Interaction model**: an explore mode. While it is off, `<cosmos-sky>`
   keeps `pointer-events: none` and `z-index: -1` exactly as in 001, so
   Core, Security and Skills pages behave as before. While it is on, the sky
   takes the pointer, the page content fades out and stays untouchable, and
   `Esc` or the close button leaves. Rejected: matching clicks on the empty
   page background to stars, because it steals clicks and breaks host page
   tests; names and look-around only on the role's standalone page, because
   every embedding site should offer it.
2. **Entry points**: an `Explore` button in the settings panel, the global
   `cosmos.explore()` / `cosmos.leave()` pair, the `#cosmos-explore` hash and
   the attribute `explore-hotkey`, parsed like `hotkey`. Its default
   `alt+shift+x` sits next to the panel's `alt+shift+c` and is unbound in
   Firefox, Chromium and Safari. Explore needs mode `full`; entering it from
   `colors` or `off` switches the drawing on for the session only and leaves
   the cookie untouched.
3. **Look-around**: pointer drag turns azimuth and altitude, the wheel and a
   two-finger pinch change the field of view between 20 and 180 degrees,
   arrow keys turn by 5 degrees and `+`/`-` zoom, so it works without a
   pointer. Device orientation on phones keeps steering as in 001.
4. **Horizon switch**: a `horizon` setting, `on` (default, today's ground)
   or `off`. Off paints no ground, draws stars, sun and moon below the
   horizon dimmed to 40 % and lets the altitude range span -90 to +90
   degrees, which together with the full azimuth is the 360 degree
   all-direction view. It is stored in the `cosmos` cookie like `mode` and
   offered as a toggle in the panel; the attribute `horizon` sets the
   default a cookie overrides. Rejected: the 360 view only while explore is
   on, because a page may want a horizonless background.
5. **Compatibility**: every new attribute and setting is opt-in; a page
   that sets none of them renders pixel-identical to 0.5.1. The change ships
   as a minor release 0.6.0. Rejected: a major release, because nothing
   existing changes.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🔭 A · Explore mode"]
        A1["🖱️ Front layer, fade, Esc, entry"] --> A2{"🧪 Tests green?"}
        A2 -- "🔴 no: fix" --> A1
        A2 -- "🟢 yes" --> AF{"💬 Operator feedback on screenshots?"}
        AF -- "✏️ changes" --> A1
    end
    AF -- "👍 fits" --> B1
    subgraph B["🌐 B · Look-around and horizon switch"]
        B1["🧭 Drag, zoom, keys, horizon off"] --> B2{"🧪 Unit + Playwright green?"}
        B2 -- "🔴 no: fix" --> B1
        B2 -- "🟢 yes" --> BF{"💬 Operator feedback on screenshots?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> D1["🏁 Review, commit on OK, 0.6.0 hand-over"]
```

## Acceptance Criteria

### Explore mode

- [x] With no explore attribute, setting or hash, the computed style of
  `cosmos-sky` keeps `pointer-events: none` and `z-index: -1`.
- [x] `cosmos.explore()` sets `data-cosmos-explore` on `<html>`, gives the
  sky `pointer-events: auto` above the page and fades the page content to
  opacity 0 within 300 ms.
- [x] While exploring, a click at the position of a page button does not
  fire that button's click handler.
- [x] `Esc`, the close button and `cosmos.leave()` each restore the state
  before entry, including focus on the element that had it.
- [x] The panel `Explore` button, `#cosmos-explore` and the default
  `alt+shift+x` each enter explore; `explore-hotkey="ctrl+alt+e"` replaces the
  default.
- [x] Entering from mode `colors` draws the canvas and leaves the `cosmos`
  cookie's `mode` unchanged.
- [x] `prefers-reduced-motion: reduce` skips the fade transition.

### Look-around

- [x] A horizontal drag as long as the viewport height turns the azimuth by
  the current field of view.
- [x] Wheel and pinch clamp the field of view to 20..180 degrees.
- [x] Arrow keys turn by 5 degrees and `+`/`-` zoom while exploring.

### Horizon switch

- [x] `settings = {horizon: "off"}` writes `horizon=off` into the `cosmos`
  cookie and the panel toggle reflects it.
- [x] With horizon off, no ground polygon is painted and a star at altitude
  -30 degrees is drawn at 40 % of its above-horizon alpha.
- [x] With horizon off, the altitude can be turned to -90 degrees.
- [x] Attribute `horizon="off"` applies when the cookie has no `horizon`.

### Compatibility

- [x] A page with none of the new attributes renders a screenshot identical
  to 0.5.1 at the same pinned time and place (compared once on 2026-12-23:
  the library of the tags v0.6.0 and v0.10.0 against v0.5.1 in Chromium,
  one `<cosmos-sky>` in Berlin with `time` at noon, dusk and night, at
  1280 x 800 and 390 x 844; no pixel differs).

### Tests

- Unit: `tests/explore/explore.test.mjs` covers the drag-to-angle mapping, the
  field-of-view clamp, the hotkey parse of `explore-hotkey` and the cookie
  round trip of `horizon`.
- Integration: n/a: the library has no server side; the role only serves
  the file.
- E2E: the role's `explore/test-explore.js` enters explore through each entry
  point, proves the blocked page click, leaves through each exit and turns
  to altitude -90 with horizon off.
