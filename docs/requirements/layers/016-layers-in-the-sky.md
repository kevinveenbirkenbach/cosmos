# 016 - Layers in the Sky

## User Story

It rains in Hamburg. Jona opens the calendar, and behind it hangs a grey sky
over the hills. The clouds pass behind the ridge, single drops fall in front
of it. When Jona turns the sky to the west, the rain stays where it is. In the
control room of the team the same sky stands behind a harbour, and nobody can
see where the harbour ends and the sky begins.

As a page that adds something to the sky, I want fixed places between the
stars, the ground and the page, so that weather and a scene of my own look
like one picture with cosmos.

## Decisions (proposed 2026-12-23; confirmed with the commit that adds them)

1. **Three slots**: `<cosmos-sky>` takes children in the slots `air` (between
   the stars and the ground), `ground` and `near` (in front of the ground).
   Each fills the window. Rejected: a second element in front of cosmos, as
   the weather layer does today, because clouds then hang in front of the
   hills; painting the weather inside cosmos, because cosmos asks no server
   (weather 001 decision 2).
2. **A second picture only for the air**: while a child lies in the slot
   `air`, the ground and everything written over the sky (compass letters,
   names) are painted on a canvas of their own in front of it. Without such a
   child there is one canvas as before, so a page that adds nothing gets the
   same pixels and pays no memory. Rejected: always two canvases; publishing
   the ridge line so that others cut their picture along it, because every
   layer would repeat the work and miss by a pixel.
3. **A foreign ground replaces the own one**: while a child lies in the slot
   `ground` and the horizon is `on`, cosmos paints neither its horizon nor
   the skyline or the map, loads no tile and hides the two landscape switches
   of the panel. Without the child the own ground is back. With the horizon
   `off` neither is shown. Rejected: a new visitor setting, because the page
   that brings the ground also offers the choice.
4. **Cosmos says where it looks**: the property `view` holds `{azimuth,
   altitude, fov, horizon}`, the event `cosmos:view` carries the same, at most
   once per painted frame and only after a change. `horizon` is the height of
   the horizon line as a share of the window, and `--cosmos-horizon` on
   `<cosmos-sky>` is the same as a percentage, which its children inherit.
   Rejected: `cosmos:change` for it, because a drag would fire the settings
   event sixty times a second; the property on `<html>`, because every change
   would then restyle the whole page.
5. **Asking for it**: the property `slots` is `["air", "ground", "near"]`.
   A layer checks it and falls back when it is missing. Rejected: a version
   number to compare.
6. **Pictures only**: the slots lie behind the page and are `inert`: no click,
   no focus, no voice in a screen reader. Rejected: clicks, because the page
   above them would lose its own.
7. **Explore mode**: `air` and `near` stay, `ground` is hidden and the own
   ground is painted, because a fixed picture cannot turn with the sky.
8. **Nothing about a guest in cosmos**: no name, no colour and no size of a
   layer stands in the code or the documents of cosmos beyond an example.
9. **Pictures first**: the operator sees before and after of the sky with a
   stand-in weather and a stand-in scene before the merge.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🎨 A · Two pictures"]
        A1["🌌 Sky canvas, ⛰️ ground canvas"] --> A2{"🧪 Same pixels as 0.10.0?"}
        A2 -- "🔴 no: fix" --> A1
    end
    A2 -- "🟢 yes" --> B1
    subgraph B["🧩 B · Slots and view"]
        B1["🪟 air, ground, near"] --> B2["🧭 view, event, horizon line"]
        B2 --> B3{"🧪 Tests with stand-ins green?"}
        B3 -- "🔴 no: fix" --> B1
        B3 -- "🟢 yes" --> B4{"💬 Operator feedback on the pictures?"}
        B4 -- "✏️ changes" --> B1
    end
    B4 -- "👍 fits" --> D1["🏁 Review, commit with operator OK, release, hand-over"]
```

## Acceptance Criteria

### Two pictures

- [x] Without a child in a slot, the picture equals 0.10.0 pixel for pixel in
  Chromium: 47.6, 11.6 at noon, dusk and night, 1280 x 800 and 390 x 844, at
  rest, with the horizon `off`, turned with star names, and with the skyline
  and the map over stubbed tiles (measured 2026-12-23: 24 of 24 views equal,
  the new map line of 009 aside).
- [x] An empty child in `air` changes no colour of the picture by more than
  2 of 255 (Playwright, "a see-through layer in the air").
- [x] Without a child in `air` there is one canvas, with one there are two,
  and the second goes with the child.

### Slots

- [x] A child in `air` covers the sky and is itself covered by the ground; a
  child in `near` covers the ground (Playwright, one pixel at each place).
- [x] A child in `ground` hides the own ground, stops every tile request while
  it is there, and its removal brings the own ground back without a reload.
- [x] In the modes `colors` and `off`, on a covered sky and inside a frame no
  slot is shown, until the visitor explores the sky there.
- [x] A button in the page above a slot takes its click, and a button inside a
  slot takes neither click nor focus.
- [x] In explore mode `ground` is hidden and the own ground turns with the
  sky; leaving it shows the child again.
- [x] `document.querySelector("cosmos-sky").slots` is
  `["air", "ground", "near"]`.

### View

- [x] `view` follows the attributes, the phone and a drag; its `horizon`
  matches the painted line within one pixel.
- [x] `cosmos:view` fires after a change of direction or zoom, at most once
  per painted frame, and never while nothing moves.
- [x] `--cosmos-horizon` on `<cosmos-sky>` is `horizon` as a percentage.

### Documents

- [x] `docs/embedding.md` explains the slots, the view and the fallback with
  one example.

### Tests

- Unit: [x] `tests/sky/slots.test.mjs`: the strokes of both canvases together are
  those of the one canvas; the view of the desk, a raised phone and a drag.
- Integration: n/a: weather and the control room prove their own side in
  their repositories.
- E2E: [x] `test-slots.js`: the criteria above that a browser can show, with a
  plain coloured stand-in per slot.
