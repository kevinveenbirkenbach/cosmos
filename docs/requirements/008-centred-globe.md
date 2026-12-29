# 008 - Centred Globe

## User Story

As a visitor who meets the cosmos globe as a menu icon or large on a page,
I want the Earth turned so that my own place sits exactly in its middle,
with day, twilight and the lit cities of the night moving across it in real
time, and as a page author I want to place that globe at any size, with the
click behaviour I choose and also without the sky, so that the globe shows
at a glance where I am and what time of day it is there, while an embed
that changes nothing keeps its 32 px icon that opens the settings.

## Decisions (operator-confirmed 2026-12-15; do not re-litigate)

Operator picks of 2026-12-15 on the rendering and the embedding brainstorm
of that day: look "Ball + city lights", size "Any size, sharp up to 512
px", embedding "Element + globe-only module", privacy "Published place, can
be switched off".
Decisions marked *proposal* are the agent's; the operator confirms them
with the approval of this document and may veto each one at review.

1. **Today** (context, no decision): `CosmosGlobe` (`globe.js`, published
   as `js/globe.js`) draws an orthographic Earth whose centre follows the
   sun: latitude `GLOBE.tilt` 20°, longitude sub-solar plus `GLOBE.lead`
   50°, so the visitor's place plays no part. Each element recomputes every
   pixel once a minute on its own timer (`globePoint`, `landAt`, `daylight`
   in `astro/astro.js`), reads land from the 180 x 90 mask `DATA.land` by
   nearest cell, blends day and night in one soft step and strokes a ring.
   `size` is clamped to 8..48 px, default 32 (001 criterion "at most 48
   px"; Playwright test "a cosmos-globe asked for 200 px measures at most
   48 px"). The element is always a button (`role`, `tabindex="0"`, title
   `Cosmos settings (<hotkey>)`), its click calls `window.cosmos.open()`,
   and it writes `--size` into its own `style` attribute. The panel
   (`panel.js`) embeds `<cosmos-globe size="28" tabindex="-1">`, which
   still announces as a button. `modules.json` lists 18 modules with one
   entry, `cosmos.mjs`; the unit test "the role publishes every library
   module once, siblings under their own name, and exactly one entry" pins
   that.
2. **Ball with city lights** (pick "Ball + city lights"): the globe stays
   an orthographic ball, one hemisphere seen from far away, drawn with
   Canvas2D, and its night side shows the lights of the cities (decision
   9). Rejected: the whole Earth on one disc, azimuthal equidistant or
   equal-area (the ball won the pick); a satellite or fisheye view of the
   visitor's region (needs a far finer mask); a family of radial profiles
   behind one function (only the ball is built); a WebGL shader (001
   decision 16, and the table of decision 7 beat it).
3. **My place in the middle** (operator, verbatim: "beachten das mein punkt
   genau horizontal und vertikal in der mitte der erde sein soll und die
   erde so gerechnet werden soll das es passt. nacht soll sich weiter
   drehen und tag."): the visitor's place is the centre of the projection
   in latitude and in longitude, so it lies at the disc centre in both
   axes, and the whole map is computed for that centre; it is never a map
   of another centre that is shifted or cropped. *Proposal*: north is
   always up. Rejected: today's sun-following centre as the default (the
   place plays no part); centring the longitude only (the operator asks
   for both axes); a sun-up orientation and a heading-up compass globe
   (both turn the map; the sun mark of decision 5 beat them).
4. **Day and night keep turning**: the map stands still, because its centre
   is fixed, and the Earth's rotation shows as the terminator, the twilight
   and the lit night side moving across it in real time. Twilight is drawn
   as bands at the sky's own limits, the `STAGES` edges 0°, -6°, -12° and
   -18° of the sun altitude (`astro/astro.js`), not as one soft blend.
   Rejected: a second copy of those limits in the globe; a 24 h time-lapse
   on hover (the entrance of decision 6 beat it); limb glow, a rim tinted
   with `--cosmos-sky-top` and moonlight on the night side (brainstorm
   extras, not picked).
5. **Marks**: a sun mark inside the rim at the sun's azimuth as seen from
   the centre, a 24 h hand that goes round once a day; a smaller moon mark
   at the moon's azimuth; a dot on the sub-solar point while it is on the
   visible half; a marker ring around the disc centre, the visitor's
   place. The ring is left out at a rendered size of 16 px and below and
   never pulses or animates. Sun and moon keep the colours they have in
   the sky, `COLORS.sun` and `COLORS.moon` (`astro/paths.js`, 007 decision
   11). Rejected: a sub-lunar dot and a pole pin (brainstorm, not picked);
   an aurora oval (low value); an ISS marker (needs a live feed).
6. **Turns to you**: a render that starts in the place view begins at the
   sun-following centre of decision 1 and turns to the place along the
   great circle in 600 ms, once. Under `prefers-reduced-motion: reduce`
   the first paint already is the place view. A later change of the centre
   is shown at once. Rejected: a turn on every change of the place (an
   entrance was picked, nothing more); the 24 h time-lapse.
7. **Static table, one dot product**: per centre and backing size one
   `Float32Array` holds for every pixel the Earth-fixed unit normal, the
   land share and the light share; a repaint is one dot product with the
   sun direction per pixel. The disc repaints when the terminator can have
   moved one device pixel, every `86400000 / (π × edge)` ms for a backing
   edge in device pixels, yet at most once a minute (001 decision 16), and
   never while the document is hidden. Rejected: recomputing the geometry
   on every repaint (today); a Worker with OffscreenCanvas (effort and
   risk for a picture that changes every few minutes); WebGL.
8. **Smooth coasts**: land is sampled bilinearly between the four nearest
   mask cells and passed through a smoothstep, so a coast is an edge and
   not a staircase of cells. Rejected: vector coastlines as paths
   (bilinear sampling beat it); no land below 14 px (not picked).
9. **City lights from NASA's Black Marble, behind a licence gate**: the
   lights are an offline grid generated by the repository's data tool,
   360 x 180 cells of 1° with 2 bits each, loaded on demand as
   `upstream/lights.js`. Source to be verified by the implementer before
   any use: the grayscale 0.1° map of NASA's "Earth at Night" 2016,
   <https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg>,
   listed on
   <https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/>.
   Checked while writing, 2026-12-15: the file answered 200 as
   `image/jpeg` with 365655 bytes; its SHA-256, its credit line and its
   licence are **not verified**. The gate comes before any download into
   the repository: the file is used only if NASA's published terms
   (starting at
   <https://www.nasa.gov/nasa-brand-center/images-and-media/>) show that
   it is in the public domain or under terms compatible with shipping a
   derived grid inside this MIT project, that is (a) anyone may copy,
   change and redistribute it, also commercially, (b) no third party is
   named as its copyright holder, and (c) no visible credit on the
   rendered image is required, since a 16 px icon cannot carry one; the
   credit goes into `NOTICE.md`. That page said on 2026-12-15 that NASA
   media "generally are not subject to copyright in the United States",
   while its page description adds "for non-commercial use": this is
   exactly what the check has to settle, and this document does not settle
   it. If one of the three points fails or stays unclear: stop the lights
   (work order steps 8 and 9), commit no lights file and no lights code,
   and ask the operator with the quoted terms. No substitute dataset is
   used without a new operator decision. *Proposal*: the JPEG is decoded
   by Pillow, a tool-only dependency pinned in `tools/requirements.txt`;
   the decoded grid is committed as `tools/lights.json`, as
   `tools/stars/stars.json` is, so `tools/data.py` stays free of
   third-party packages. Rejected: another night-lights product on a
   failed check (operator: stop and ask); shipping the JPEG itself (365
   KB and a decoder in the browser); a 180 x 90 grid (blocks at 512 px).
10. **Any size, sharp up to 512 px** (pick; amends 001): `size` takes a
    number of CSS pixels from 8 to 512, `text` (1em, follows the font
    size) or `fill` (the inline size of its box, aspect ratio 1). The CSS
    custom property `--cosmos-globe-size` wins over the attribute. The
    canvas backing store is the rendered size times
    `min(devicePixelRatio, 2)`, capped at 512 device pixels; beyond that
    CSS scales the picture. *Proposal*: the default stays 32 px, so an
    embed without `size` does not change, and `size="text"` sits on the
    text line like an icon. An embed that asked for more than 48 px and
    got 48 now gets what it asked for; the release notes say so.
    Rejected: keeping the 48 px cap; an uncapped backing store (memory
    and paint time grow with the square); presets `xs` to `xl` (the
    custom property beat them); a default of 1em (changes every embed).
11. **Finer land mask on demand**: a render whose backing edge exceeds 96
    device pixels loads a 360 x 180 land mask, `upstream/land.js`,
    generated by `tools/data.py` from the Natural Earth file it already
    pins (public domain). Up to 96 device pixels the 180 x 90 mask of
    `DATA.land` is used and nothing is loaded, so a 48 px globe on a
    dense screen loads nothing new. *Proposal*: the operator's "above
    about 96 px" counts device pixels of the backing store, because they
    decide how large a mask cell appears. Rejected: the fine mask inside
    `data.js` (every page would pay for it); Natural Earth 1:50m (a new
    pinned download for detail a 1° cell does not show).
12. **Action** (pick "Element + globe-only module"): `action` is
    `settings`, `explore`, `event` or `none`. `settings` opens the panel
    and `explore` enters explore mode; both need a sky on the page and
    behave as `none` without one. `event` fires `cosmos:globe` on the
    element, bubbling and composed, with the sky's settings as `detail`
    (`null` without a sky), and does nothing else. `none` is decorative:
    no `role`, no `tabindex`, no `title`, `aria-hidden="true"`. Without
    `action`, or with an unknown value, the action is `settings`, so with
    a sky the globe opens the settings as today and without a sky it is
    decorative (*proposal*: a click opens settings only when a sky
    exists). `label` replaces the accessible name. The panel's own globe
    becomes `action="none"` and is pinned to its 28 px, whatever
    `--cosmos-globe-size` the page sets. Rejected: a globe that is
    always a button (a dead button without a sky, a button inside a
    page's own button); a host placeholder `data-cosmos-globe` that
    cosmos fills, and a `data-cosmos` key naming a selector (not picked;
    a subtree observer in every app); a Jinja snippet in the role (the
    placeholder beat it in the brainstorm).
13. **Theming and fallback**: `--cosmos-globe-ring` (a colour) and
    `--cosmos-globe-ring-width` (a length) theme the ring, which becomes
    CSS instead of canvas pixels, and the canvas is exposed as
    `::part(canvas)`. A light-DOM child, for example the emoji 🌍, shows
    until the element upgrades and is never removed. Rejected: a second
    asset `cosmos.css` for the not-yet-defined element (not picked; the
    page reserves the box with one rule of its own); the globe as a CSS
    image through a `blob:` or `data:` URL (needs `img-src` changes in
    app CSPs, 001 decision 9); a design-system component with slots.
14. **Globe-only module**: a new entry `globe.mjs`, published as
    `js/globe.js`, registers `<cosmos-globe>` and nothing else: no sky,
    no cookie, no hotkey, no `window.cosmos`. Both entries guard against
    a second registration. `modules.json` marks every module of the
    globe's import closure with `"globe": true`, so a host that vendors
    only the globe copies exactly those files plus `LICENSE` and
    `NOTICE.md`. The element's class therefore moves from `globe.js` to
    `globe/element.js`, since `js/globe.js` becomes the entry. Rejected:
    one bundled file (001 decision 10: no build step); a server-side PNG
    or SVG endpoint and a `toBlob` snapshot (not picked).
15. **One render per centre, one timer**: all globes of a page with the
    same centre and the same `time` share one shaded disc, painted once
    at the largest backing size among them and copied into each canvas;
    one timer drives all of them. Marks and ring are drawn per element,
    since they depend on its size. Rejected: a timer and a full render
    per element (today).
16. **Published place, can be switched off** (pick): the centre is the
    place requirement 006 publishes, `latitude` and `longitude` of the
    sky's settings, with the same `precision`, so `no-gps` centres on
    the timezone place and a GPS place never shows finer than the page
    already publishes; it follows `cosmos:change`. Without a sky the
    centre is the timezone place of the browser. The globe never asks
    for the position and never reads the stored GPS place. An unknown
    place (`null` coordinates, or a hidden timezone without a sky) shows
    today's sun-following view without the marker ring. *Proposal*: the
    element's own `latitude` and `longitude`, both set, win over every
    other source, as they do on `<cosmos-sky>`. *Proposal*: the switch
    is the attribute `center` with `place` (default) and `sun`, which
    brings back today's sun-following view; it is spelled like the
    library's other identifiers (`colors`), and it is a page setting
    like `precision`, not a visitor setting: no panel control, no cookie
    key. Rejected: `centre` as the attribute name (the API is spelled
    the American way); a visitor switch in the panel (not picked); an
    exact GPS centre (006 decision 8 sets the precision).
17. **Still binding from 001**: native ES modules without a bundler or
    build step (decision 10); no change to any app CSP and no inline
    style, the element writes no `style` attribute (decisions 9 and 18);
    Canvas2D only (decision 16); only `--cosmos-*` custom properties
    (decision 17); elements, not a function API (decision 3). Rejected,
    as 001 already did: WebGL, a bundler, inline styles, a function API.
18. **Amends 001**: the criterion "`<cosmos-globe>` is at most 48 px"
    becomes 8 to 512 px with 32 px as the default, and decisions 11, 15
    and 16 of 001 each get one sentence that points here (work order
    step 12), as 006 did for decision 12. Rejected: leaving 001 as it
    is, so that two requirements contradict each other on the size.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> L1
    subgraph L["🧾 L · Licence gate"]
        L1["🔎 Read NASA's terms for the lights file"]
        L2{"⚖️ Free to ship inside MIT?"}
        L3["🛑 Lights stop, ask the operator"]
        L1 --> L2
        L2 -- "🔴 no or unclear" --> L3
    end
    L2 -- "🟢 yes" --> A1
    L3 -- "⏭️ the rest goes on" --> A1
    subgraph A["🌍 A · Centred ball"]
        A1["📦 Move the element, projection helpers"]
        A2["🧮 Table, twilight bands, marks"]
        A3["🎯 Centre on the published place, turn"]
        A4{"🧪 Unit + Playwright green?"}
        A1 --> A2
        A2 --> A3
        A3 --> A4
        A4 -- "🔴 no: fix" --> A1
        A4 -- "🟢 yes" --> AF{"💬 Operator on 32 px shots?"}
        AF -- "✏️ changes" --> A2
    end
    AF -- "👍 fits" --> B1
    subgraph B["📐 B · Any size"]
        B1["📏 size in px, text, fill, 512 px cap"]
        B2["🗺️ Fine land mask on demand"]
        B3{"🧪 Unit + Playwright green?"}
        B1 --> B2
        B2 --> B3
        B3 -- "🔴 no: fix" --> B1
        B3 -- "🟢 yes" --> BF{"💬 Operator on 32, 128, 512 px?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> C0
    subgraph C["🌃 C · City lights"]
        C0{"🧾 Licence gate passed?"}
        C1["🛰️ Lights grid from the data tool"]
        C2["💡 Lights on the night side"]
        C3{"🧪 Unit + Playwright green?"}
        C0 -- "🟢 yes" --> C1
        C1 --> C2
        C2 --> C3
        C3 -- "🔴 no: fix" --> C1
        C3 -- "🟢 yes" --> CF{"💬 Operator on night shots?"}
        CF -- "✏️ changes" --> C1
    end
    C0 -- "⏸️ no: waits for the operator" --> D1
    CF -- "👍 fits" --> D1
    subgraph D["🧩 D · Embedding"]
        D1["🖱️ action, label, ring, fallback child"]
        D2["📦 globe.js entry, closure in modules.json"]
        D3{"🧪 Unit + Playwright green?"}
        D1 --> D2
        D2 --> D3
        D3 -- "🔴 no: fix" --> D1
        D3 -- "🟢 yes" --> DF{"💬 Operator on menu shot, docs?"}
        DF -- "✏️ changes" --> D1
    end
    DF -- "👍 fits" --> E1["🏁 Review, commit with operator OK, hand-over"]
```

## Work order

The steps run in this order. Every path below is relative to the repository
root; `javascript/` stands for
`ansible/roles/web-app-cst-cosmos/files/javascript/` and `playwright/` for
`ansible/roles/web-app-cst-cosmos/tests/e2e/playwright/`. Every step lands with
its tests, the failing test first; the Playwright checks of a stage are in
place before that stage's operator checkpoint. Every new `.js` or `.mjs`
module starts with the `// nocheck: mirrored-unit-test` line its siblings
carry and holds no other comment. A file, name or behaviour that this
section does not list is not part of the work; where a step leaves a choice
open that changes a public name or a file, the implementer asks instead of
choosing.

1. **Licence gate** (decision 9). Files: none. Read NASA's terms for the
   file of decision 9 and decide points (a), (b) and (c). Record the
   quoted sentences, their URLs and the date for step 8. On a fail or an
   unclear result: ask the operator, skip steps 8 and 9, go on with step
   2. Must not: download the file into the repository before the gate
   passes, pick another dataset, or treat this document as the licence
   check.
2. **Move the element** (decision 14). Move `javascript/globe.js` to
   `javascript/globe/element.js` with `git mv`; fix its relative imports;
   `javascript/cosmos.mjs` imports `CosmosGlobe` from
   `./globe/element.js`; in `modules.json` the item becomes `src` and
   `dest` `globe/element.js`. Must not: change behaviour, rename
   `CosmosGlobe` or `GLOBE`, or change what `cosmos.mjs` exports; the
   existing unit and Playwright tests stay green untouched.
3. **Projection and grid helpers**. Change `javascript/astro/astro.js`,
   create `tests/globe.test.mjs`. New exports:
   `globeSpot(point, center)` returns `{x, y, visible}`, the forward
   orthographic projection and inverse of `globePoint` (x to the east, y
   to the north, unit disc; `visible` is true on the near half);
   `gridOf(text, width, height, depth)` unpacks a base64 grid, row-major
   and MSB-first like `DATA.land`, into
   `{width, height, depth, cells}` with `cells` a `Uint8Array` of one
   value per cell; `gridShare(latitude, longitude, grid)` returns 0..1,
   the bilinear mix of the four nearest cell centres, wrapping across
   ±180° and clamping at the poles. Must not: change the signature or
   the results of `landAt`, `globePoint`, `daylight`, `subsolar`, `sun`
   or `moon`.
4. **Model** (decisions 4 to 8). Create `javascript/globe/model.js`,
   free of DOM access, holding `GLOBE` (moved from `element.js`) and:
   `sunView(ms)`, the centre of decision 1; `globeCentre(own, sky,
   zoned, ms)`, the centre and its view (`place` or `sun`) by the order
   of decision 16, where `own` holds the element's `center`, `latitude`
   and `longitude`, `sky` the sky's settings or `null`, `zoned` the
   result of `zonePlace(<browser timezone>, null)`; `globeTable(edge,
   center, grids)`, the `Float32Array` of five values per pixel (normal
   x, y, z, land share, light share); `globeShare(sine)`, the share of
   day colour for the sine of a sun altitude, in bands; `shade(table,
   light, pixels)`, which fills RGBA pixels; `globeMarks(ms, center)`
   and `paintMarks(paint, marks, edge, size)` for decision 5;
   `turn(from, to, share)`, the great-circle point; `repaintDelay(edge)`
   of decision 7. Starting values, changed only on operator feedback at
   a checkpoint:
   - colours: land night `[24, 34, 30]`, land day `[96, 140, 84]`, sea
     night `[8, 16, 34]`, sea day `[38, 98, 168]` (today's four), light
     `[255, 214, 138]`;
   - shares of day colour: day and golden 1, civil 0.55, nautical 0.3,
     astronomical 0.12, night 0; within 0.5° of a limit the two
     neighbouring bands blend linearly; a light shows with the weight
     light share times (1 - share of day colour);
   - land share: `gridShare` through a smoothstep from 0.25 to 0.75;
   - sun mark: a filled circle of 0.14 of the disc diameter (at least 3
     device pixels) that touches the rim from inside; moon mark 0.09 (at
     least 2); sub-solar dot 0.06 (at least 2);
   - marker ring: radius 0.09 and stroke 0.03 of the disc diameter (at
     least 1 device pixel), white with a dark outline, drawn only in the
     place view and only above a rendered size of 16 px;
   - `GLOBE`: `min` 8, `max` 512, `size` 32, `backing` 512, `fine` 96,
     `marker` 16, `turn` 600, next to today's `tilt` 20 and `lead` 50.

   The band limits come from `STAGES`, compared as sines. Must not:
   write the numbers -6, -12 or -18 into the globe, read the clock
   inside the model, or use WebGL.
5. **Shared stage** (decisions 6, 7, 15). Create
   `javascript/globe/shared.js`: the renders keyed by view, centre and
   `time`; the one timer; the pause while `document.visibilityState` is
   `hidden` with one repaint on return; the 600 ms turn, during which
   the backing edge is at most 128 device pixels and whose target
   follows a centre change; the on-demand imports of step 7 and step 9.
   The shaded disc is put on a shared canvas with one `putImageData` per
   render and repaint, and each element copies it with `drawImage`. In
   `javascript/dom.js` add `watchSky(listener)` and `skyChanged()`; in
   `javascript/sky.js` call `skyChanged()` once in `connectedCallback()`
   and once in `disconnectedCallback()`, on every path. The stage also
   listens to `cosmos:change` on `document`. In the sun view the table
   is rebuilt on each repaint. Must not: add or change any other line of
   `sky.js`, add a `cosmos:*` event or a new trigger of `cosmos:change`,
   observe a DOM subtree, or keep state that breaks when
   `tests/browser.mjs` loads the entry several times in one process.
6. **Element: centre** (decisions 3, 16). Change
   `javascript/globe/element.js`: observed attributes `center`
   (`place`, `sun`; anything else reads as `place`), `latitude`,
   `longitude`, next to `size` and `time`; the centre comes from
   `globeCentre`; the element joins and leaves its render in the stage;
   a getter `paints` counts the paints of its canvas, as
   `CosmosSky.paints` does. Must not: call `navigator.geolocation`,
   read `localStorage` or a cookie, or document `paints` in
   `docs/embedding.md`. Checkpoint A: screenshots of a 32 px globe by
   day and by night, with a place and without.
7. **Size** (decisions 10, 11, 17). Change `javascript/globe/element.js`
   and `GLOBE_CSS` in `javascript/dom.js`, add `globeSize(value)` to
   `javascript/globe/model.js`, the CSS length of a `size` value as
   decision 10 sets it (`<n>px`, `1em`, `100%`, else `32px`); the size
   reaches the host through a constructable stylesheet of
   its shadow root as
   `inline-size: var(--cosmos-globe-size, <attribute size>)` with
   `aspect-ratio: 1 / 1`, never through the `style` attribute or a
   custom property outside `--cosmos-*`; `size="text"` adds
   `vertical-align: -0.125em`; one `ResizeObserver` per element reports
   the rendered size, from which the backing edge follows. In
   `tools/data.py` `land()` takes the width and the height and tests
   each cell centre; the tool writes `javascript/upstream/land.js` as
   `export const LAND = {width: 360, height: 180, depth: 1, cells:
   "<base64>"};` after the header line of `data.js`, and `modules.json`
   lists it. Must not: change the `land` value of `DATA`, add a download
   or change the tool's command line. Checkpoint B: screenshots at 32,
   128 and 512 px.
8. **City lights data** (decision 9; only after step 1 passed). Create
   `tools/lights.py`, run as `python3 -m tools.lights
   tools/lights.json`: it downloads the file through `fetch()` of
   `tools/data.py` with `LIGHTS_URL` and `LIGHTS_SHA256`, aborts unless
   the image is 3600 x 1800, decodes it with Pillow as 8-bit grey, takes
   the mean `m` of the 10 x 10 pixels of each 1° cell and stores the
   level `min(3, floor(4 × sqrt(m / 255)))`, 2 bits per cell, row 0 from
   90° N, column 0 from 180° W, packed like `DATA.land`. Create
   `tools/requirements.txt` with Pillow pinned to one exact version and
   the committed result `tools/lights.json` (`source`, `sha256`,
   `width`, `height`, `depth`, `cells`). `tools/data.py` reads it and
   writes `javascript/upstream/lights.js` as `export const LIGHTS =
   {width: 360, height: 180, depth: 2, cells: "<base64>"};`;
   `modules.json` lists it; `NOTICE.md` gets the section
   `## City lights: NASA Black Marble` with name, version, SHA-256, URL,
   credit, the quoted licence terms with their URL and check date, and
   what is extracted. If open ocean does not come out as level 0 under
   this rule, stop and show the operator the histogram of the cell
   means. Must not: import Pillow in `tools/data.py`, add a job or a
   dependency to CI, commit the JPEG, or retune the level rule without
   the operator.
9. **City lights on the ball** (decision 9; only after step 8). Change
   `javascript/globe/shared.js` and `javascript/globe/model.js`: the
   stage imports `../upstream/lights.js` when its first render is
   created and repaints when it has arrived; with
   `n = round(114.6 / edge)`, the cells one device pixel spans at the
   disc centre, the light share of a pixel is the mean of the n x n
   block of cells centred nearest to its place for an n of 2 and more,
   else `gridShare` on the lights grid. Must not: block the first paint
   on the import, or load the file on a page without a globe.
   Checkpoint C: night screenshots at 32, 128 and 512 px.
10. **Action, label, ring, fallback** (decisions 12, 13). Change
    `javascript/globe/element.js`, add `globeAction(value, sky)` to
    `javascript/globe/model.js`, change `GLOBE_CSS` and `SKY_CSS` in
    `javascript/dom.js` and the header globe of `javascript/panel.js`.
    Names:
    attribute `action` (`settings`, `explore`, `event`, `none`),
    attribute `label`, event `cosmos:globe` (`bubbles`, `composed`, not
    cancelable, `detail` the sky's settings or `null`), properties
    `--cosmos-globe-ring` (default `rgb(150 190 255 / 0.55)`) and
    `--cosmos-globe-ring-width` (default `1px`) on a `:host::after`
    border, `part="canvas"` on the canvas. An interactive globe has
    `role="button"`, `tabindex="0"`, and the same text as `title` and
    `aria-label`: `label` if set, else `Cosmos settings (<hotkey>)`,
    `Explore the sky: look around in every direction (<explore
    hotkey>)` or `Cosmos` for `settings`, `explore` and `event`; Enter
    and Space act like a click. A decorative globe has none of the four
    and `aria-hidden="true"`. The element re-evaluates on connect, on an
    attribute change, on `watchSky` and on `cosmos:change`; it writes
    and removes only values it wrote itself, so a `role` or `tabindex`
    of the page stays. The panel's globe becomes
    `element("cosmos-globe", {size: "28", action: "none"})`, and
    `SKY_CSS` pins it with `header cosmos-globe { --cosmos-globe-size:
    28px; }`. The canvas no longer strokes a ring. Must not: add a
    `<slot>`, remove or change light-DOM children, add a string to
    `locale/`, or add a panel control.
11. **Globe-only entry** (decision 14). Create `javascript/globe.mjs`:
    it imports `CosmosGlobe` and defines `cosmos-globe` only if
    `customElements` exists and has no `cosmos-globe` yet. In
    `javascript/cosmos.mjs` `wire()` defines `cosmos-sky` and runs
    `mount()` before it defines `cosmos-globe`, and defines
    `cosmos-globe` only if it is not defined yet. `modules.json`:
    `cosmos.mjs` stays the first item and an entry; `globe.mjs` is a
    second entry with `dest` `globe.js`; every module of the import
    closure of `globe.mjs`, static and dynamic, carries `"globe":
    true`, expected `globe.mjs`, `globe/element.js`, `globe/model.js`,
    `globe/shared.js`, `dom.js`, `astro/astro.js`, `astro/math.js`,
    `astro/paths.js`, `astro/planets.js`, `upstream/data.js`,
    `upstream/land.js`, `upstream/lights.js`. In
    `tests/cosmos.test.mjs` the one-entry test becomes a test of the
    two entries, and a new test computes the closure from the sources
    and compares it with the marks. `globe/element.js` no longer imports
    `prefs.js`. Must not: touch `vars/main.yml`, `tasks/`, `templates/`
    or `tests/e2e/`, add an environment variable, or let `globe.mjs`
    import `sky.js`, `prefs.js` or `panel.js`.
12. **Tests and documents**. Create `playwright/test-globe.js`,
    required from `playwright/playwright.spec.js` after `./test-place`;
    delete the test "a cosmos-globe asked for 200 px measures at most
    48 px" there; the globe-only path is `COSMOS_LIBRARY_PATH` with
    `cosmos.js` replaced by `globe.js`. Extend `tests/browser.mjs` and
    `tests/mount.test.mjs` only as the new unit tests need. Update
    `docs/embedding.md` (the `<cosmos-globe>` row of Elements, a new
    section Globe: centre, size, action, label, theming, the fallback
    child with the page's own rule `cosmos-globe:not(:defined)` that
    reserves the box, the globe-only module, the vendoring rule, the
    two on-demand files, the privacy sentence of decision 16),
    `README.md` (the Menus feature line, the Development lines for
    `globe.mjs` and `tools.lights`), `NOTICE.md` (land entry: the 360 x
    180 mask; the lights section of step 8) and
    `docs/requirements/001-cosmos.md`: the criterion becomes
    "`<cosmos-globe>` measures 8 to 512 px, 32 px by default (008; at
    most 48 px before), draws the Natural Earth land mask lit by the
    current sun, and its sub-solar point matches reference values
    within 1° at two fixed instants."; decision 11 gets "Amended by
    008: the globe is centred on the viewer's published place, takes 8
    to 512 px and its action is configurable."; decision 15 gets "The
    city lights of the globe's night side come from NASA's Black Marble
    (008)." only if step 8 ran; decision 16 gets "The globe repaints
    when its terminator moved one device pixel, at most once a minute;
    its 600 ms entrance turn is the one further continuous repaint
    (008).". Must not: edit `CHANGELOG.md`, a version, the role
    `README.md`, `index.html`, `index.css`, `locale/` or a workflow.
    Checkpoint D: a screenshot of `<button data-cosmos-open><cosmos-globe
    size="text" action="none">🌍</cosmos-globe> Sky</button>` in a page
    and the new text of `docs/embedding.md`.
13. **Hand-over**. Tick a criterion of this file only with its proof;
    review; commit only with the operator's OK. Must not: push, tag,
    release, or change the core, skills or weather repositories.

### Out of scope

- WebGL, WebGPU, a Worker or OffscreenCanvas, a bundler or any build step.
- Server-side export as PNG or SVG, a `toBlob` snapshot, a live favicon.
- Filling host placeholders: `data-cosmos-globe`, a `data-cosmos` key
  `globe`, a Jinja snippet, a second asset `cosmos.css`, the globe as a
  CSS image.
- Other projections and orientations: whole-Earth, satellite, fisheye,
  heading-up, sun-up; a turn on every change of the place.
- Aurora, ISS, a sub-lunar dot, a pole pin, limb glow, a tinted rim,
  moonlight, a 24 h time-lapse, hiding the land below 14 px.
- Drag-to-rotate, zoom, slots, size presets.
- A visitor setting for the globe: a cookie key, a panel control, a
  `window.cosmos.settings` field; a new `data-cosmos` key.
- Any change to how `<cosmos-sky>` renders, to the shape of
  `window.cosmos.settings` or to when `cosmos:change` fires.
- Translating the globe's labels; changes to `locale/`.
- `index.html`, `index.css`, `vars/`, `tasks/`, `templates/`, `meta/`,
  the workflows, `tests/e2e/`, `CHANGELOG.md`, a release.
- The core injection, the Skills orchestrator and the weather layer.

## Acceptance Criteria

`javascript/` and `playwright/` are the shorthands of the work order;
`<js>` in a command stands for
`ansible/roles/web-app-cst-cosmos/files/javascript`. The Playwright checks
run at device scale factor 1 unless a criterion names another one. While
the licence gate of decision 9 is not passed, every criterion that names
the lights stays open, and the requirement is complete only with them or
with a new operator decision.

### Licence and data

- [x] `NOTICE.md` holds the section `## City lights: NASA Black Marble`
  with the file URL, its SHA-256, its credit and NASA's licence terms
  quoted with their URL and the date of the check
  (`grep -n "City lights" NOTICE.md`).
- [x] `tools/lights/__main__.py` names the source only through `LIGHTS_URL`
  and `LIGHTS_SHA256` and downloads through `fetch()` of `tools/data.py`
  (`grep -n "LIGHTS_\|fetch(" tools/lights/__main__.py`; `tools/lights/` is
  a package since 0.8.0, its grid and its Pillow pin beside it).
- [x] `git ls-files` lists no `.jpg`, `.jpeg` or `.tif` file.
- [x] `tools/data.py` imports nothing outside the standard library and
  `tools/` (`grep -n "^import\|^from" tools/data.py`).
- [x] Two runs of the README's `python3 -m tools.data` command in a row
  leave `javascript/upstream/land.js` and `javascript/upstream/lights.js`
  byte-identical (`sha256sum` before and after).
- [x] After a run of the tool, `git diff main -- <js>/upstream/data.js`
  shows the same `land` string on both sides: the 180 x 90 mask is
  unchanged bit for bit (run on 2026-12-23: every file of `upstream/` the
  tool writes equals `main`, and the string equals that of the tag v0.7.1).
- [x] `LAND.cells` decodes to 8100 bytes and `LIGHTS.cells` to 16200
  bytes (unit test).
- [x] The land fraction of the 360 x 180 mask lies within 0.02 of the
  land fraction of `DATA.land`, and `gridShare` on it gives 1 at 52.5° N
  13.5° E and 25.5° S 135.5° E and 0 at 0.5° N 30.5° W and 30.5° N
  150.5° W (unit test).
- [x] The lights cell of Tokyo (35.5° N 139.5° E) holds level 2 or 3, the
  cell at 40.5° S 120.5° W holds 0, and at most 20 % of all cells are
  above 0 (unit test).

### Centre and projection

- [x] For 1000 points with x² + y² ≤ 0.98 and five centres (52.5/13.4,
  -0.2/-78.5, 69.6/18.9, -18.1/178.4, -77.8/166.7),
  `globeSpot(globePoint(x, y, c), c)` returns x and y within 1e-9 (unit
  test).
- [x] For each of those five places as the centre and an edge of 16, 32,
  96 and 512 device pixels, `globeSpot(place, place)` is 0, 0 within
  1e-12, and each of the four table pixels around the canvas centre lies
  `asin(√2 / edge)` from the place within 1e-6 rad: the place is at the
  canvas centre within half a device pixel in both axes (unit test).
- [x] `globeCentre` returns, in this order of precedence: the sun view
  for `center="sun"`; the element's own `latitude` and `longitude` when
  both are numbers; the sky's published coordinates; the sun view when a
  sky publishes `null`; without a sky the timezone place; without a sky
  and with the timezone `Etc/UTC` the sun view (unit test, one row per
  case).
- [x] `sunView(ms)` is latitude 20 and `subsolar(ms).longitude + 50` for
  `2024-06-20T20:51:00Z` and `2024-11-03T12:00:00Z` (unit test).
- [x] With a sky at `latitude="52.5200"` `longitude="13.4050"` and a 128
  px globe at `time="2026-06-21T11:10:00Z"`, the pixel at the canvas
  centre has a green channel of at least 100 (day land); after the sky
  moves to `latitude="0"` `longitude="-150"` the globe's `paints` has
  grown and that pixel's green channel is at most 40 (night sea)
  (Playwright).
- [x] With `precision="no-gps"`, a stubbed GPS position of 0, -150 and
  the timezone `Europe/Berlin`, that centre pixel at the same `time` is
  day land; with `precision="0.1"` it is night sea (Playwright).
- [x] With the timezone `UTC`, no `data-cosmos` default and no
  coordinates, the canvas `toDataURL()` of a globe equals that of a
  `center="sun"` globe of the same size and `time` (Playwright).
- [x] On a page with only `js/globe.js`, a globe with `latitude="0"`
  `longitude="-150"` shows night sea at its centre at
  `2026-06-21T11:10:00Z`, and one without coordinates under the timezone
  `Europe/Berlin` shows day land (Playwright).

### Light, twilight and marks

- [x] For the centre latitude 0 and longitude `subsolar(ms).longitude +
  90`, at `2024-03-20T03:06:00Z` and at `2024-06-20T20:51:00Z`, and for
  an edge of 32, 128 and 512, the table pixel left of the canvas centre
  in the row below it has a positive dot product with the sun direction
  and the pixel right of it a negative one: the terminator passes the
  canvas centre within half a device pixel (unit test).
- [x] For every pixel of a 128 px table at `2026-06-21T11:10:00Z` over
  Berlin whose sun altitude is more than 1° from 0°, the sign of the dot
  product equals the sign of `daylight(globePoint(pixel), subsolar(ms))`
  (unit test).
- [x] `globeShare` gives the same value for sun altitudes of -1° and
  -5°, of -7° and -11°, of -13° and -17°, another value in each of those
  bands, 1 at +1° and at +10°, 0 at -19° and at -60°, and never rises as
  the altitude falls (unit test).
- [x] `grep -n "STAGES" <js>/globe/model.js` shows the import of
  `STAGES` from `astro/astro.js` and its use for the band limits; the
  file holds no second list of twilight limits.
- [x] `globeMarks` puts the sun mark at `sun(ms, lat, lon).az` and the
  moon mark at `moon(ms, lat, lon).az` within 1e-9°, clockwise from
  north, for Berlin at three instants (unit test).
- [x] The sub-solar dot is present exactly when
  `globeSpot(subsolar(ms), center).visible` is true, and while present
  its direction from the disc centre differs from the sun mark's by at
  most 0.5° (unit test over Berlin at three instants, one at night).
- [x] The recorded paint log of `paintMarks` holds an arc centred on the
  canvas centre for a place-view globe of 32 px and of 17 px, and none
  for 16 px, for 8 px or for the sun view (unit test with the recorder
  of `tests/fixtures/canvas.mjs`).
- [x] With a fixed `time`, two `toDataURL()` reads of a settled 128 px
  globe 2 s apart are equal: nothing pulses (Playwright).
- [x] On the canvas of a 128 px globe at `latitude="0"`
  `longitude="-140"` and `time="2024-03-20T04:00:00Z"`, the mean of the
  colour channels over the 9 x 9 pixels around the point 32, 64 (day
  sea) is at least twice that around 96, 64 (night sea): the terminator
  lies where the sub-solar point of that instant puts it (Playwright).

### Motion and repaint

- [x] `turn(from, to, 0)` is `from`, `turn(from, to, 1)` is `to`, and
  `turn(from, to, 0.5)` lies on the great circle at the same angular
  distance from both, within 1e-6°, for Berlin to Sydney and for two
  points across the date line (unit test).
- [x] With the clock installed, a 32 px place-view globe counts at least
  10 `paints` after `page.clock.runFor(1000)`; under
  `prefers-reduced-motion: reduce` it counts at most 2 (Playwright).
- [x] `repaintDelay` is 859437 for an edge of 32, 214859 for 128 and
  60000 for 512, each within 1 ms (unit test).
- [x] Once a 128 px globe has settled (reduced motion, both on-demand
  files loaded, one more second of clock time), 213 s of clock time add
  no paint and the next 3 s add exactly one (Playwright clock).
- [x] While `document.visibilityState` is `hidden`, 30 min of clock time
  add no paint; the return to `visible` adds exactly one (Playwright).
- [x] After the clock has jumped back by 30 days, the one pending timeout
  adds one paint and the next one waits the usual `repaintDelay` again
  (unit test, issue 87).
- [x] On a page with only `js/globe.js` and three globes, exactly one
  timeout is pending after their first paints (Playwright init script
  that counts `setTimeout` and `clearTimeout`).
- [x] One repaint of three globes with the same centre calls
  `putImageData` once and `drawImage` three times; with two centres
  among them `putImageData` twice (Playwright init script that counts
  both).

### Size

- [x] `globeSize` maps `"200"` to `200px`, `"600"` to `512px`, `"4"` to
  `8px`, `"47.6"` to `48px`, `"text"` to `1em`, `"fill"` to `100%`, and
  `null`, `"0"` and `"x"` to `32px` (unit test).
- [x] The rendered box is 200 x 200 for `size="200"`, 512 x 512 for
  `size="600"`, 8 x 8 for `size="4"`, 32 x 32 without `size` and 48 x 48
  for `size="48"` (Playwright).
- [x] `size="text"` inside an element with `font-size: 20px` renders 20
  x 20, and 40 x 40 after the font size becomes 40 px (Playwright).
- [x] `size="fill"` inside a 300 px wide block renders 300 x 300
  (Playwright).
- [x] With `--cosmos-globe-size: 64px` on an ancestor, `size="200"`
  renders 64 x 64 (Playwright).
- [x] At device scale factor 2 the canvas `width` is 512 for
  `size="512"` and 96 for `size="48"`; at device scale factor 3 it is 64
  for `size="32"`; with `--cosmos-globe-size: 800px` the box is 800 x 800
  and the canvas `width` 512 (Playwright).
- [x] No `<cosmos-globe>` of the test pages carries a `style` attribute
  after its first paint (Playwright).
- [x] At device scale factor 2 a page whose only globe has `size="48"`
  requests no `upstream/land.js`, and a page whose only globe has
  `size="128"` requests it exactly once (Playwright request log).
- [x] `grep -rn "at most 48" docs/embedding.md
  ansible/roles/web-app-cst-cosmos/tests/e2e/playwright` finds nothing.

### City lights

- [x] A page with the full library, no `<cosmos-globe>` and the panel
  closed requests no `upstream/lights.js`; a page with one globe
  requests it exactly once (Playwright request log).
- [x] The mean of the colour channels over the central 3 x 3 pixels of a
  128 px globe centred on 35.5/139.5 at `time="2026-12-21T15:00:00Z"`
  exceeds that of one centred on -40.5/-120.5 at
  `time="2026-12-21T09:00:00Z"` by at least 15 of 255, both at night
  (Playwright).
- [x] `shade` gives the same pixel for a light share of 0 and of 1 when
  the share of day colour is 1 (unit test).
- [x] For an edge of 32 the light share of a table pixel is the mean of
  the 4 x 4 lights cells around it, for 64 of 2 x 2, and for 96 it
  equals `gridShare` (unit test on one pixel each).
- [x] The first paint of a globe happens while the request for
  `upstream/lights.js` is still held back (Playwright route that delays
  it).

### Action and accessibility

- [x] `globeAction` returns `settings` for no value, for `settings` and
  for an unknown value with a sky, `explore` and `event` for those
  values, `none` for `none`, and without a sky `none` for everything but
  `event` (unit test, one row per case).
- [x] With a sky, a globe without `action` has `role="button"`,
  `tabindex="0"` and `title` and `aria-label` equal to
  `Cosmos settings (Alt+Shift+C)`; a click, Enter and Space each open
  the panel (Playwright).
- [x] `action="explore"` sets `window.cosmos.settings.explore` to `true`
  on a click, and its `aria-label` ends with `(Alt+Shift+X)`
  (Playwright).
- [x] `action="event"` fires exactly one `cosmos:globe` per click, seen
  by a listener on `document` although the globe sits in another
  element's shadow root, with the globe as the first item of
  `composedPath()` and a `detail` deep-equal to
  `window.cosmos.settings`; the panel stays closed (Playwright).
- [x] `action="none"` has no `role`, `tabindex`, `title` or
  `aria-label`, has `aria-hidden="true"`, is skipped by Tab, and a click
  leaves the panel closed (Playwright).
- [x] On a page with only `js/globe.js`, a globe without `action` and
  one with `action="settings"` both look like `action="none"`, and one
  with `action="event"` fires `cosmos:globe` with `detail` `null`
  (Playwright).
- [x] With the cookie `cosmos=mode=off`, a globe gets `role="button"`
  after the body is replaced and the sky is mounted again, and loses it
  after the sky is removed (Playwright).
- [x] `label="Himmel"` makes `title` and `aria-label` `Himmel`
  (Playwright).
- [x] `<cosmos-globe role="img" tabindex="-1">` keeps both values after
  upgrade and after a sky left and returned (Playwright).
- [x] The panel's globe has `action="none"` and `aria-hidden="true"` and
  measures 28 x 28 while `:root` sets `--cosmos-globe-size: 64px`
  (Playwright).
- [x] `<button data-cosmos-open><cosmos-globe action="none"></cosmos-globe>
  Sky</button>` opens the panel on a click on the globe and exposes one
  button named `Sky` in the accessibility tree (Playwright).

### Theming and fallback

- [x] `getComputedStyle(globe, "::after")` reports a border of
  `rgba(150, 190, 255, 0.55)` and 1 px by default, and of
  `rgb(255, 0, 0)` and 3 px once an ancestor sets
  `--cosmos-globe-ring: rgb(255 0 0)` and `--cosmos-globe-ring-width:
  3px`, without a new paint (Playwright).
- [x] The page rule `cosmos-globe::part(canvas) { opacity: 0.5; }` gives
  the canvas a computed opacity of 0.5 (Playwright).
- [x] While the module request is held back,
  `<cosmos-globe size="text">🌍</cosmos-globe>` shows the emoji
  (`innerText` is `🌍`); after the upgrade its `textContent` still is
  `🌍` (Playwright).
- [x] With the reserving rule of `docs/embedding.md` on the page, the
  bounding boxes of that globe and of its next sibling are equal before
  and after the upgrade to 0.01 px, and no `layout-shift` entry is
  recorded (Playwright).
- [x] No custom property outside `--cosmos-*` appears in `GLOBE_CSS` or
  in a file under `javascript/globe/`, and none of them contains
  `webgl`, `innerHTML` or `setAttribute("style"` (unit test over the
  sources).
- [x] A page under `default-src 'self'; script-src 'self'; style-src
  'self'` with a sky and two globes reports no CSP violation
  (Playwright).

### Globe-only module

- [x] `js/globe.js` answers 200 with a JavaScript MIME type and
  `Access-Control-Allow-Origin: *` on the standalone page's host
  (Playwright request).
- [x] After a page loaded only `js/globe.js`,
  `customElements.get("cosmos-globe")` is defined,
  `customElements.get("cosmos-sky")` and `window.cosmos` are undefined,
  `document.cookie` is empty and no `cosmos-sky` element exists
  (Playwright).
- [x] Every request of that page for a file under `js/` is a `dest` of a
  `modules.json` item with `"globe": true` (Playwright request log).
- [x] The set of `modules.json` items with `"globe": true` equals the
  static and dynamic import closure of `globe.mjs` computed from the
  sources (unit test).
- [x] `upstream/constellations.js`, `upstream/names.js`,
  `upstream/horizon.js`, `sky.js`, `panel.js`, `prefs.js`, `view.js`,
  `layers.js`, `card.js`, `explore.js` and `cosmos.mjs` carry no
  `"globe": true` (unit test).
- [x] `modules.json` has exactly the entries `cosmos.mjs`, first, with
  `dest` `cosmos.js`, and `globe.mjs` with `dest` `globe.js`; every other
  item has `dest` equal to `src` (unit test).
- [x] A page that loads `js/globe.js` and then `js/cosmos.js`, and a
  page that loads them the other way round, both end with `cosmos-sky`
  and `cosmos-globe` defined and no page error (Playwright).
- [x] With init-script spies, the globe-only page with three globes
  makes no call of `navigator.geolocation`, of `localStorage.getItem` or
  of `localStorage.setItem` (Playwright).
- [x] `git diff --stat main -- ansible/roles/web-app-cst-cosmos/vars
  ansible/roles/web-app-cst-cosmos/tasks
  ansible/roles/web-app-cst-cosmos/templates tests/e2e` is empty.

### Privacy and traffic

- [x] The keys of `window.cosmos.settings` are the same before and after
  this requirement (Playwright against the list in
  `docs/embedding.md`).
- [x] A page with a sky and two globes writes no cookie and no storage
  entry beyond those of the release before (Playwright storage log).
- [x] With the full library, a globe on the page and the panel closed,
  the only requests beyond the release before are `upstream/lights.js`
  and, above 96 device pixels, `upstream/land.js`, both same-origin
  (Playwright request log).
- [x] `grep -n "geolocation\|localStorage\|document.cookie"
  <js>/globe.mjs <js>/globe/*.js` finds nothing.

### Amended documents

- [x] `docs/requirements/001-cosmos.md` holds the criterion and the
  sentences of work order step 12 word for word
  (`grep -n "008" docs/requirements/001-cosmos.md`).
- [x] The Elements table of `docs/embedding.md` lists `size`, `action`,
  `label`, `center`, `latitude`, `longitude` and `time` for
  `<cosmos-globe>`, and a section `## Globe` names `cosmos:globe`,
  `--cosmos-globe-size`, `--cosmos-globe-ring`,
  `--cosmos-globe-ring-width`, `::part(canvas)`, `js/globe.js` and the
  `"globe": true` vendoring rule (`grep -n` for each name).
- [x] The Land mask section of `NOTICE.md` names `upstream/land.js` and
  its 360 x 180 cells (`grep -n "360 x 180" NOTICE.md`).
- [x] `README.md` names `globe.mjs` and `python3 -m tools.lights
  tools/lights/lights.json`
  (`grep -n "globe.mjs\|tools.lights" README.md`).

### Tests

- Unit: `tests/globe.test.mjs` covers the helpers of step 3, the model
  of step 4 (centre, table, bands, marks, turn, repaint delay, sizes,
  actions) and the two data files; `tests/cosmos.test.mjs` covers the
  two entries, the globe closure and the source guards;
  `tests/mount.test.mjs` covers `globe.mjs` alone and both load orders
  in the stub browser. Each new test fails on the release before this
  one.
- Integration: a role deploy serves
  `/_infinito/cdn/roles/web-app-cst-cosmos/latest/js/globe.js` and
  every `"globe": true` file with a JavaScript MIME type on an app
  vhost, and the job `core` finds no error that names the role
  ([012](ci/012-core-compatibility.md) says what that covers); the two
  tool commands rebuild `land.js`, `lights.json` and `lights.js`
  byte-identically from their pinned SHA-256 inputs.
- E2E: `playwright/test-globe.js` runs the Playwright checks above
  against the standalone page and attaches twelve screenshots for the
  operator checkpoints, named `globe-<size>-<moment>-<centre>`: sizes
  32, 128 and 512 px, the moments `noon` and `night` of `MOMENTS`, with
  a place (Berlin) and without one (timezone `UTC`, the sun view),
  under `prefers-reduced-motion: reduce`; plus one screenshot of the
  menu button of checkpoint D.
