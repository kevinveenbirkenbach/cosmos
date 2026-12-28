# 015 - Firefox and WebKit

## User Story

Cosmos draws the sky, the globe and the credits roll in every browser its
visitors use, but its browser tests only ever ran in Chromium. Everything
said about Firefox and Safari rested on reading the code. After this work
every pull request shows whether Firefox and WebKit, the engine of Safari
and of every browser on an iPhone, pass the same tests, and the faults
found on the way are repaired.

As the maintainer of cosmos, I want a red Firefox or WebKit to stop a pull
request like a red Chromium does, so that no visitor finds a fault that a
test could have found first.

## Decisions (operator-confirmed 2026-12-23; do not re-litigate)

All eight were written as proposals and confirmed as written. The review of
the same day added to decision 2 the stop after eight minutes, to decision 4
where the package comes from, and to decision 6 the chord that goes on and the
Sound button of a hidden tab. The first run on GitHub raised the limit of
decision 2 from twenty minutes to forty and added the boxes of the words to
decision 7. These additions are confirmed with the commit that adds them.

1. **Three browsers**: every end-to-end test runs in Chromium,
   Firefox and WebKit of the Playwright version that `tests/e2e/package.json`
   locks, one project per browser in `tests/e2e/playwright.config.cjs`. The
   Core deploy keeps running the same specs in Chromium only. Rejected: a
   small set of tests for the two new browsers, because the faults of
   decision 6 sat where nobody expected them.
2. **Side by side**: `ci.yml` runs one part per browser,
   `e2e (chromium)`, `e2e (firefox)` and `e2e (webkit)`. Each installs only
   its own browser, ends after at most forty minutes and runs to its end when
   another part is red. Playwright stops by itself after eight, so that a
   part that hangs still leaves its report and its list: the installation
   before it took between half a minute and nineteen minutes on 2026-12-23.
   Inside a part two tests run at a time, because one after the other they
   came close to the eight minutes (issue 70). No test may rely on another
   one having run before it.
3. **One gate**: the job `e2e` stays, needs the three parts and
   is green only when all of them are. So the required check `e2e` of 004
   keeps its name and its meaning, and no setting has to change. Rejected:
   the three parts as required checks, because the list in the settings
   would have to follow every change of the browsers.
4. **A silent sound device**: each part starts a PulseAudio
   server with a null sink, which plays into nothing. Without an output
   device Firefox leaves every `AudioContext` suspended, and eleven tests of
   the roll's sound could only be skipped. It is a package of
   Ubuntu that only CI installs, not a dependency of the library or its
   tests. Rejected: skipping the eleven
   tests in Firefox.
5. **Same proof everywhere**: a test that used something only
   Chromium has proves the same thing in another way, and no assertion goes
   away. A test is skipped in one browser only when that test browser cannot
   do what the test needs, with the reason in the skip text. Today that is
   two tests, because only Chromium's DevTools protocol has real two-finger
   touches and gives a page the safe area of a phone. The pinch itself is
   proven in all three with pointer events.
6. **Repairs in the library**, each with a test that is red on
   the code before:
   - Firefox did not paint the upper part of the crawl while the text
     entered: the mask and the 3D space sat on the same element. The space is
     now an element of its own, `div.stage > div.space > article.plane`,
     which amends the structure named in 010, decision 25.
   - Firefox clips a click at the rounded corner of a button, so the
     outermost pixels of the screen did not close the roll. The rule that
     squares this corner was there, but a stronger rule overruled it.
   - The music ran behind the picture, because the notes were laid when the
     browser said the sound runs, not when it did. In Firefox and WebKit every
     Pause added to it; after a phone call the music was behind by the length
     of the call in every browser. The fanfare now waits until a silent source
     has ended, which only a moving clock can do. It then compares its place
     with the film and lays the notes anew where they stand more than a tenth
     of a second apart. A chord that sounds at that moment goes on for the rest
     of its length, so there is no hole of up to a bar; this also holds when
     Sound is pressed in the middle of a bar. This amends 010, decisions 16, 17
     and 22: `data-sound` is `on` once the clock moves, the Sound button
     keeps its state while the tab is hidden and shows off when the sound has
     not come back two seconds after the tab, a `ConstantSourceNode`
     joins the nodes in use, and a note can be laid more than once. Rejected:
     holding the film until the sound runs, because a browser that never starts
     the sound would hold it for ever.
7. **Pictures of the real screen**: the tests of the crawl read
   pixels, because the layout was right while Firefox painted nothing. They
   compare them with the boxes of the words, not of the paragraphs: Firefox
   counts the stretched space behind a word that is alone in its line. In
   WebKit they read a frame of Playwright's screencast, since its screenshot
   flattens every 3D transform. While a trace is recorded such a frame is at
   most 800 by 450 pixels, rounded down, so width and height each have their
   own scale. In the other two they read the screenshot, so the Core deploy
   needs no newer Playwright.
8. **One list per browser** (amends 011, decisions 2, 3 and 6): an
   end-to-end line reads `<result> [<browser>] <file> > <test name>`. The unit
   tests stay in the check run `test-list`; each browser gets its own,
   `test-list (chromium)`, `test-list (firefox)` and `test-list (webkit)`.
   Together they are longer than the 65535 characters GitHub takes, so one
   check run would drop lines. Rejected: one line for several browsers,
   because a line would no longer name one result. When a part ends without a
   list, for example at its time limit, the lists that exist are posted and
   `test-list.yml` ends with success and a warning that names the missing one;
   a cancelled run still posts nothing (operator pick 2026-12-23).

## Approach

```mermaid
flowchart TD
    subgraph M["🔎 0 · Measure"]
        M1["🧪 Unchanged suite in three browsers"]
        M1 --> M2["🗂️ Sort every failure: A, B or C"]
    end
    M2 --> R1
    subgraph R["🛠️ A · Repair"]
        R1["🔴 Test that fails on the old code"] --> R2["🧩 Repair library or test"]
        R2 --> R3{"🧪 Green in all three?"}
        R3 -- "🔴 no: fix" --> R2
    end
    R3 -- "🟢 yes" --> C1
    subgraph C["🚦 B · CI"]
        C1["🌐 One part per browser"] --> C2["🚪 Gate e2e"]
        C1 --> C3["📋 One test list per browser"]
        C2 --> C4{"🧪 Pull request green?"}
        C4 -- "🔴 no: fix" --> R1
    end
    C4 -- "🟢 yes" --> D1{"👤 Owner confirms the proposals?"}
    D1 -- "✏️ changes" --> R1
    D1 -- "👍 fits" --> D2["🏁 Merge and hand-over"]
```

## Acceptance Criteria

### Continuous integration

- [x] A pull request shows the checks `e2e (chromium)`, `e2e (firefox)`,
  `e2e (webkit)` and `e2e`, and each of the three parts ends within forty
  minutes.
- [x] Each part installs one browser and uploads its own artifacts
  `playwright-<browser>` and `test-list-e2e-<browser>`.
- [x] A failing test in one browser leaves the other parts running and turns
  `e2e` red.
- [x] After the merge, a pull request shows the four check runs of
  decision 8, and every end-to-end line names its browser.

- [x] In three runs in a row the step that runs the specs stays below 360
  seconds in every browser, with no fewer tests than before (eight runs in
  a row, among them 52083982017, 52144421994 and 52144453342: at most 273
  seconds, 330 tests in every browser).

### Library

- [x] In all three browsers every legible line of the crawl on screen is
  painted in its full colour where the layout has it, at desktop and phone
  size, and the far end fades into the black (Playwright, pixels).
- [x] After a turn of the window during the text, in both directions, the
  running crawl is painted where a roll opened in that window has it, and it
  ends with bar 36, with nothing left on screen (Playwright, pixels).
- [x] At the start, after each of three Pauses and after a call, music and
  picture stand less than 0.3 s apart, and the fanfare plays once, not twice
  (Playwright spy).
- [x] After five taps in a browser that keeps the sound back, Sound shows
  "off", and one press starts the fanfare at once, in the middle of the bar
  the film has reached (Playwright, emulated).
- [x] In the outermost corner of the screen a click meets Close (Playwright).
- [x] Drag, pinch, wheel and keys turn and zoom the explored sky, each by the
  same step as its counterpart (Playwright).
- [x] The panel lies above the page, a click beside it closes it, Tab walks
  through its buttons in order and Escape gives the focus back (Playwright).
- [x] `globe.js` alone draws the globe under the policy
  `default-src 'none'; script-src 'self'` without a violation, apart from the
  browser's own request for an icon (Playwright).

### Tests

- Unit: `.github/test-list/test-list.test.mjs` checks the browser in every
  end-to-end line, one check run per list, and an error for a project or a
  list without a name. `tests/panel/fanfare.test.mjs` checks that every chord
  goes on wherever the fanfare is taken up again.
- Integration: n/a: the workflows have no local stand-in; the first pull
  request proves them.
- E2E: the whole suite in all three browsers. New are `roll/test-crawl.js`,
  the tests of music and film in `roll/test-controls.js`, and those of the
  gestures, the panel and the lone globe.

### What no test here can prove

- Safari itself. Playwright's WebKit on Linux is the engine without Apple's
  sound, touch and power management. It also plays sound without a gesture,
  so the gesture rule is only emulated.
- The trackpad pinch of Safari on a Mac. It sends gesture events of its own,
  which no Playwright browser has and the library does not listen to.
- What the screen of a real Firefox shows in the first moment after a turn
  of the window. Its screenshot may paint the page anew instead of showing
  what stood there.
- How far the music was behind for a visitor. The size depends on the sound
  device; the tests measure it on the silent one.
