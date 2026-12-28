# 014 - A Lighter Page and a Smooth Sky

## User Story

Omar sits in a train with an old phone and waits for his calendar. First
comes the sky behind it: eighteen files, although he will never open most of
what they hold. After this work his phone fetches what shows the sky and
nothing else, and when he does look around in it, the stars glide instead of
stutter.

As a visitor with a weak phone or a slow line, I want cosmos to cost as
little as possible, so that the page I came for is there sooner.

## Decisions (proposed 2026-12-22; confirmed with the commit that adds them)

1. **Measure, then change five things**: load, repaint, dragging, globe,
   idle time and memory are measured on one machine, at least five runs
   each. The findings are ranked by what they save times how often a
   visitor pays for it; the first five are changed. A gain under 5 percent
   or inside the spread of the runs is dropped. Rejected: tuning by feel; a
   rewrite.
2. **Same pictures**: a faster drawing gives the same pixels. Rejected:
   fewer stars, a coarser canvas or a slower clock, because they trade the
   sky for the numbers.
3. **No build step**: the modules stay readable files, served as they are.
   Rejected: a bundler, a minifier, a service worker. Compression and cache
   headers belong to the server role in core.
4. **Guards count, they do not time**: every kept gain gets a test that
   counts requests, repaints or calls. Rejected: a limit in milliseconds,
   because it fails on a busy runner and says nothing about the code.
5. **On demand stays honest**: what loads later says so when it fails and
   is tried again on the next use, like the Credits section (009 decision
   10). The first open of the panel answers the keyboard as fast as before.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["📏 A · Measure"]
        A1["⏱️ Six measurements, five runs"] --> A2["🥇 Rank: saving times frequency"]
        A2 --> A3["✂️ Keep the first five"]
    end
    A3 --> B1
    subgraph B["🛠️ B · Change"]
        B1["🧩 One change, one commit"] --> B2{"🧪 Tests green, pixels equal?"}
        B2 -- "🔴 no: fix or drop" --> B1
        B2 -- "🟢 yes" --> B3{"⏱️ Gain over 5 % and spread?"}
        B3 -- "🔴 no: drop" --> B1
    end
    B3 -- "🟢 yes" --> C1
    subgraph C["🔎 C · Second reader"]
        C1["🤖 Review by another model"] --> C2{"💬 Operator feedback?"}
        C2 -- "✏️ changes" --> B1
    end
    C2 -- "👍 fits" --> D1["🏁 Merge, release, hand-over"]
```

## Acceptance Criteria

### Measured

- [x] The pull request holds one table with the six measurements of
  decision 1: median and spread before and after, runs and machine named.
- [ ] Every kept change shows a gain of at least 5 percent that is larger
  than the spread of both series (PR 63: the gains are larger than 5 percent,
  but for the changes 1 and 3 the slowest round after overlaps the fastest
  before).

### Loading

- [x] A page load in which the visitor opens nothing requests exactly the
  modules a test lists as needed for the first sky (Playwright, request
  log).
- [x] Opening the panel by its key, by a click and by
  `window.cosmos.open()` puts the focus on the button of the current mode,
  and `window.cosmos.settings.open` is `true` from then on (Playwright).
- [x] With a module that loads on demand answered 404 the visitor reads a
  message, and the next use asks for the module again (Playwright).
- [x] Proposal of 2026-12-24: `upstream/credits.js`, `upstream/names.js`,
  `upstream/constellations.js`, `upstream/horizon.js`, `upstream/lights.js`,
  `upstream/land.js` and `panel/roll.js` come back in WebKit too, which never
  asks again for a module address that failed: answered 404 twice, each works
  on the third try, and its three addresses differ
  (`node --test "tests/sky/late.test.mjs"`; Playwright, one test per file).

### Drawing

- [x] For twelve fixed moments and views the canvas has the same pixels
  before and after; the pull request says how that was compared (PR 63: 18
  of 18 views).
- [x] One changed setting causes one repaint, and a hidden tab causes none
  (Playwright, `paints` of the sky).

### Unchanged

- [x] The pull request changes neither `docs/embedding.md` nor
  `tests/e2e/package.json` (`git diff --stat main`).
- [x] After twenty times opening and closing the panel and the explore
  mode, the sky's shadow root holds the same elements and style sheets as
  after the first time (Playwright).

### Tests

- Unit: every changed function of `files/javascript/` keeps or gets its
  test under `tests/`.
- Integration: n/a: the change stays inside one library without a service.
- E2E: the criteria above run in the Playwright suite of the role; the
  measurements themselves run by hand and stay out of CI.
- Measuring plan: one machine, Chromium, the processor slowed down four
  times, at least five runs before and after, median and spread.
  - Load at 390 by 844 with a round trip of 150 ms and 1.6 Mbit/s, over
    HTTP/2 with gzip as core serves it: requests, bytes, script time, time to
    the first painted sky.
  - One repaint at rest at noon, dusk and night in three window sizes: plain,
    with every layer, with skyline and map.
  - Five seconds of dragging in the explore mode: time per frame, frames over
    16.7 ms, script per frame.
  - The globe: script and repaints at two sizes.
  - One idle minute: processor time in a visible and in a hidden tab.
  - Memory after opening and closing the panel and the explore mode twenty
    times.
- The first sky needs these sixteen modules, and `cosmos.js` names each of
  them itself, so a slow line waits once after it: `astro/astro.js`,
  `astro/math.js`, `astro/paths.js`, `astro/planets.js`, `cosmos.js`,
  `dom.js`, `explore/phone.js`, `globe/element.js`, `globe/model.js`,
  `globe/shared.js`, `layers.js`, `panel/credits.js`, `prefs.js`, `sky.js`,
  `upstream/data.js` and `view.js`. The first use of the panel asks for
  `panel/panel.js`; the first use of the explore mode, or star names set to
  always, asks for that one, `explore/explore.js` and `explore/card.js`.
