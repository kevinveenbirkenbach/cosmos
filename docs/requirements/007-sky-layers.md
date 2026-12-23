# 007 - Sky Layers

## User Story

As a visitor who likes to look at the sky behind a page, I want to switch on
the planets, the paths of the sun, the moon, the planets and the stars, the
stars in daylight and the constellations, each on its own and remembered in
my browser, so that I can read the real sky the way I want it, while a
visitor who changes nothing sees cosmos exactly as before.

## Decisions (operator-confirmed 2026-12-12; do not re-litigate)

Picks of 2026-12-12 (cards ffb9037024ba1f9c, 47f2fc210d1ab2c8,
021d4bd16dfed946, 34ac256fa22add0f, 13f7222ad2aed149, d2f0af7973633057,
e3044ff770b6f38f).
Decisions marked *proposal* are confirmed by the operator's `Write it` on
this document.

1. **Today** (context, no decision): cosmos draws the sky colours, the sun,
   the moon and about 900 stars of the Yale Bright Star Catalogue down to
   magnitude 4.5 (`tools/data.py`), no planet, no path and no
   constellation. Stars fade in with `starlight()` (`astro/astro.js`) only once
   the sun is 6° below the horizon. Every visitor setting lives in the
   `cosmos` cookie (`PREFS`, `readPrefs()`, `prefsCookie()` in `prefs.js`,
   one year, `SameSite=Lax`); the panel (`panel.js`) is a popover of icon
   button rows with `aria-pressed`. A star card (003) opens on a click in
   explore mode (002).
2. **Default unchanged**: every layer of this requirement is off until the
   visitor switches it on. A visitor without a `cosmos` cookie, or with a
   cookie from an earlier release, sees the same pixels as in the release
   before this one.
3. **Persistent**: every new setting is a key of the `cosmos` cookie,
   read and written by `readPrefs()` and `prefsCookie()`; an unknown or
   malformed value reads as the default. Nothing goes to `localStorage`
   and no new cookie is set.
4. **Planets off, one switch** (pick 021d4bd16dfed946 "Aus, per
   Schalter"): a setting `planets` (`off` default, `on`) draws Mercury,
   Venus, Mars, Jupiter and Saturn as dots sized and dimmed by their
   magnitude, like stars, with their symbol beside them when labels are
   `always`. Positions come from the JPL approximate Keplerian elements
   (Standish and Williams, JPL Solar System Dynamics, valid 1800 to 2050),
   published there with permission from the author (corrected 2026-12-23).
   Rejected: planets always visible (changes the
   default look); Uranus and Neptune (invisible to the eye).
5. **Paths, day and long, switchable** (pick ffb9037024ba1f9c "Beides,
   umschaltbar"): a path is either the *day* path, the way across the sky
   today from rising to setting with an hour mark, or the *long* path
   among the stars: the sun over one year (the ecliptic), the moon over
   one month, a planet over the 13 months around now, which shows its
   loop. Stars have only the day path: a star's daily circle around the
   celestial pole. A setting `span` (`day` default, `long`) chooses for
   every path at once.
6. **Group toggles plus the card** (pick 47f2fc210d1ab2c8 "Gruppe +
   Karte"): a panel row Paths holds the toggles Sun, Moon, Planets and
   Stars and the span switch. Planets switches the paths of all five; the
   card of a planet, opened by a click in explore mode like a star card,
   switches its own path, and the Planets toggle then reads
   `aria-pressed="mixed"`. The setting `paths` holds the set of bodies
   with a path (`sun`, `moon`, `stars`, `mercury`, `venus`, `mars`,
   `jupiter`, `saturn`), empty by default. A planet whose path is on is
   drawn even with `planets=off`, since a path without its body reads as
   a stray line. *Proposal*: star paths are drawn for the stars of
   magnitude 2.0 or brighter and for the star whose card is open, because
   900 circles hide the sky.
7. **Stars by day, one switch** (pick 34ac256fa22add0f "Nur nachts / auch
   am Tag"): a setting `daystars` (`off` default, `on`). With `on`, stars,
   planets and constellation lines stay visible while the sun is up, at a
   reduced opacity with a dark outline so that every drawn star keeps a
   contrast of at least 3:1 against the sky colour behind it. Night stays
   as today.
8. **88 constellations, zodiac highlighted** (pick 13f7222ad2aed149):
   a setting `constellations` (`off` default, `on`) draws the stick
   figures and the names of all 88 IAU constellations; the 12 zodiac
   constellations of the ecliptic (Aries to Pisces) are drawn in a
   highlight colour with the ecliptic as a thin line. Rejected: zodiac
   only (same data path, less value); astrological 30° signs (not the
   sky). *Proposal*: names are the IAU Latin names, which are facts and
   need no language data; a localised name can follow later.
9. **Lines from Stellarium western_SnT** (pick d2f0af7973633057
   "Stellarium SnT, CC BY-SA"): the figures are Stellarium's `western_SnT`
   sky culture (the Sky & Telescope figures by Krizak and Piskor), CC
   BY-SA 2.0. They live in their own data file under that licence with
   the attribution in `NOTICE.md` and in the panel source line while the
   layer is on; the code stays MIT. A consumer that vendors cosmos (core,
   skills) carries the share-alike duty for that one file. Amended by 009:
   the panel's Credits section names the figures whether the layer is on or
   not. Rejected: an
   own line set (about 700 lines drawn by hand); d3-celestial (no data
   licence stated).
   **Vertices from the Yale catalogue through Wikidata** (pick
   e3044ff770b6f38f "Wikidata CC0 + Yale BSC"): `tools/data.py` maps the
   Hipparcos numbers of the figures to HR numbers through Wikidata (CC0)
   and takes position (J2000) and magnitude from the Yale Bright Star
   Catalogue it already pins; a figure star without an HR number takes
   its coordinates from Wikidata. The line file carries its own vertices,
   and the stars fainter than 4.5 on a line (about 12 %) are drawn only
   while the layer is on. Rejected: the Hipparcos main catalogue (ESA,
   CC BY-NC 3.0 IGO, non-commercial, incompatible with CC BY-SA and MIT);
   the HYG database (would move the file to CC BY-SA 4.0).
10. **One panel, one rhythm** (*proposal*): two new rows below Star names,
    Sky (Planets, Constellations, Stars by day) and Paths (Sun, Moon,
    Planets, Stars, span), with new icons in the existing stroke style of
    `ICONS` (`dom.js`), each button with a title and an `aria-label` that
    says what it shows. Both rows show only in mode `full`, like the
    Landscape row shows only with the horizon. Every layer follows the
    horizon setting: with the horizon on, nothing is drawn below it; with
    it off, paths continue dashed below it.
11. **Readable at a glance** (*proposal*): each body keeps one colour in
    its dot, its path and its card (sun gold, moon silver, each planet its
    own hue); a day path is solid before now and dashed after now, with
    small hour marks; all lines stay thinner and dimmer than the stars, so
    the sky stays the subject. Labels never overlap a star name of 003.
12. **Public state**: `window.cosmos.settings` carries the new settings
    like the existing ones; `cosmos:change` fires on each change, as it
    does for every setting write today. Cosmos sends nothing new: no
    request, no storage, no cookie beyond the `cosmos` cookie.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🪐 A · Planets and paths"]
        A1["🧮 Planet positions from JPL elements"]
        A2["🖊️ Day and long paths of all bodies"]
        A3["🎛️ Paths row, planet card, cookie keys"]
        A4{"🧪 Tests green, default pixels unchanged?"}
        A1 --> A2
        A2 --> A3
        A3 --> A4
        A4 -- "🔴 no: fix" --> A1
        A4 -- "🟢 yes" --> AF{"💬 Operator feedback on screenshots?"}
        AF -- "✏️ changes" --> A1
    end
    AF -- "👍 fits" --> B1
    subgraph B["☀️ B · Stars by day"]
        B1["🌟 daystars switch, outline and opacity"]
        B2{"🧪 Contrast check + Playwright green?"}
        B1 --> B2
        B2 -- "🔴 no: fix" --> B1
        B2 -- "🟢 yes" --> BF{"💬 Operator feedback on noon screenshots?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> C1
    subgraph C["✨ C · Constellations"]
        C1["📦 Line file: western_SnT + Hipparcos"]
        C2["🖊️ 88 figures, zodiac highlighted"]
        C1 --> C2
        C2 --> C3{"🧪 Unit + Playwright green?"}
        C3 -- "🔴 no: fix" --> C1
        C3 -- "🟢 yes" --> CF{"💬 Operator feedback on screenshots?"}
        CF -- "✏️ changes" --> C1
    end
    CF -- "👍 fits" --> D1["🏁 Review, commit with operator OK, release hand-over"]
```

## Acceptance Criteria

### Default and persistence

- [x] Without a `cosmos` cookie, a page at a pinned time and place renders
  the same canvas pixels as the release before this one, at noon and at
  night (Playwright screenshot diff 0).
- [x] A `cosmos` cookie written by the release before this one reads with
  every new setting at its default.
- [x] Switching each new setting in the panel, then reloading, keeps it
  (Playwright: cookie value and `aria-pressed` after reload).
- [x] `readPrefs("cosmos=planets=maybe&paths=sun.pluto&span=x")` returns
  `paths` `["sun"]` and no `planets` or `span` (unit test).
- [x] No new request, `localStorage` entry or cookie appears with any
  layer on (Playwright request and storage log).

### Planets

- [x] With `planets=on`, the computed right ascension and declination of
  each of the five planets for 2026-12-12 00:00 UTC lie within 0.1° of
  JPL Horizons for that instant (unit test with the Horizons values as the
  reference).
- [x] With `planets=off` and no planet path, no planet is drawn.
- [x] A click in explore mode within 16 px of Jupiter's drawn centre opens
  a card titled `Jupiter` with its magnitude, rising and setting time and
  a path toggle.

### Paths

- [x] With `paths=sun` and `span=day`, the sun's path starts at today's
  sunrise azimuth and ends at today's sunset azimuth within 1°, with an
  hour mark per hour (unit test over the path points).
- [x] With `span=long`, the sun's path is the ecliptic, the moon's path
  covers 27.3 days and Mars's path for a date of its 2027 opposition
  shows its retrograde loop (unit test: right ascension decreases on part
  of the path).
- [x] With `paths=stars`, every star of magnitude 2.0 or brighter has a
  path whose points keep the star's declination within 0.01°.
- [x] The Planets toggle reads `aria-pressed="true"` with all five planet
  paths on, `"mixed"` with some, `"false"` with none; pressing it from
  `mixed` switches all five on.
- [x] With the horizon on no path point below the horizon is drawn; with
  it off those points are drawn dashed.

### Stars by day

- [x] With `daystars=off`, no star is drawn while the sun is above -6°
  (as today).
- [x] With `daystars=on` at noon, Sirius's dot is drawn when Sirius is
  above the horizon, and every drawn star dot has a contrast of at least
  3:1 against the sky colour behind it (unit test of the colour math).
- [x] With `daystars=on` at night, the canvas equals the `daystars=off`
  canvas (screenshot diff 0).

### Constellations

- [x] The line file holds 88 constellations, each with its IAU
  abbreviation and Latin name, and every vertex within 0.01° of its
  Yale catalogue position, or its Wikidata position for a star without an
  HR number (unit test against the fixture the data tool wrote).
- [x] With `constellations=on`, `Orion` is written near Orion's figure
  and the 12 zodiac figures use the highlight colour; with `off`, no line
  and no line-only star is drawn.
- [x] `NOTICE.md` names Stellarium western_SnT, Krizak and Piskor, CC
  BY-SA 2.0 with its URL, and Wikidata (CC0) for the Hipparcos to HR
  mapping; the panel's Credits section names the figures (009).

### Panel and accessibility

- [x] The rows Sky and Paths show in mode `full` and are hidden in
  `colors` and `off`.
- [x] Every new button has a title, an `aria-label` and `aria-pressed`,
  is reachable by Tab and switches with Enter and Space (Playwright
  keyboard run).
- [x] With every layer on, the panel still fits a 360 px wide viewport
  without horizontal scrolling (Playwright phone viewport).

### Tests

- Unit: a new `tests/sky/planets.test.mjs` (JPL positions against Horizons,
  paths, retrograde loop), `tests/sky/paths.test.mjs` (day and long paths,
  star circles, horizon cut), `tests/sky/constellations.test.mjs` (line file
  shape and vertices), `tests/prefs.test.mjs` or the existing prefs tests
  (new keys, malformed values, old cookie), each with a negative control
  that fails on the release before this one.
- Integration: the role deploy serves the new modules and the line file
  with the same headers; `tools/data.py` rebuilds the line file
  reproducibly from pinned sha256 inputs.
- E2E: the role's Playwright spec checks the default screenshot diff,
  every toggle with reload persistence, the planet card, noon with
  `daystars=on`, the constellation names, the request and storage log,
  keyboard use and the phone viewport, and saves screenshots of each
  layer for the operator feedback steps.
