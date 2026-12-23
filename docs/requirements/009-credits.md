# 009 - Credits

## User Story

As a visitor, I want the sky free of small print and every source of what I
see listed in the settings panel, and as one of the people whose catalogue,
map, survey or code cosmos draws with, I want to be named with my licence in
one place that the notice file, the panel and the credits roll are built
from, so that no credit is forgotten, shortened or kept in two versions.

## Decisions (operator-confirmed 2026-12-16; do not re-litigate)

The operator answered the credits cards of 2026-12-16 (a1a29490, 5bfc96e9,
4d654e3f, e989e9d6, 16920638, 98995e88, 24fe6d0e, 21605bce, c740fef3,
35f99628, 78d47167, 21f00ad8, e6ba6bc8, 6ef3c020) and denied the first
drafts of this requirement, of 010 and of horizon 002 that morning (feedback
4364e130 and daa7f377). What binds this document:

- NASA Black Marble: yes, use with credit.
- `NOTICE.md` credits every data source and its researchers.
- Horizon credits: no, everything into the panel; nothing stands over the
  sky, also not the map's line.
- Thanks: yes, an own thanks group with ESA Hipparcos and Jean Meeus; no
  HYG.
- The author, Kevin Veen-Birkenbach, is named in both `NOTICE.md` files and
  wherever credits stand.
- `NOTICE.md` opens with the humorous text of the credits roll, English
  only: the title line "In a galaxy not far away, in our own time, on our
  home planet Earth...", the heading "Episode MIT / THE BORROWED SKY" and
  three paragraphs, with the neutral wording "translated into JSON by
  Bretton WADE".
- Split: horizon 002, then this requirement, then 010; a swarm of agents
  implements them in lanes.

Decisions marked *proposal* are the agent's; the operator confirms them with
the approval of this document and may veto each one at review.

This document is written against the tree that requirement 008 leaves on
`main`: the library folders `explore/` and `globe/`, `upstream/land.js`,
`upstream/lights.js`, `tools/lights/`. It also needs a released horizon
with its requirement 002 (`credits.elevationNotices`, `credits.author`).
Work starts only when both are there.

1. **Today** (context, no decision): the class `Credits` in
   `explore/card.js` writes one line of links, joined by " · ", into two
   nodes: a fixed paragraph `.credits` at the lower left of the sky and the
   paragraph `.source` in the panel. Its lines come from three hand-kept
   places: `credits` of the horizon module (through `Landscape` in
   `view.js`), `NAMES_CREDITS` in `explore/card.js`, and `LICENCE` of
   `upstream/constellations.js`, a constant of `tools/constellations.py`.
   The terrain credit is one link of about 900 characters. `NOTICE.md` is
   written by hand, repeats every commit and SHA-256 that the tools hold as
   constants and names no author. Natural Earth and the tz database are
   credited without their people. Requirement 005 decision 6 put the corner
   line on the sky; 007 decision 9 shows the figure source only while its
   layer is on.
2. **One source**: `tools/credits/sources.json` is the only place a credit
   is written by hand. `python3 -m tools.credits` writes from it the whole
   `NOTICE.md`, the module `javascript/upstream/credits.js` and the
   `LICENCE` line of `javascript/upstream/constellations.js`;
   `python3 -m tools.credits --check` writes nothing and exits 1 with the
   list of files that would change. The generator uses the standard
   library only and no network. *Proposal*: JSON, the package layout and
   the command. Rejected: `NOTICE.md` kept by hand and parsed into the
   module, because prose and the joke break a parser; a hand-written module
   with a test that looks for each name in `NOTICE.md`, because such a test
   only pins text and the duplicate stays; `CITATION.cff` or `REUSE.toml`
   as the source, because YAML needs a parser dependency; loading
   `NOTICE.md` from GitHub in the browser, because the library makes no
   third-party request.
3. **Pins by reference**: the source never repeats a URL of a download or a
   SHA-256. A pin is every pair of module-level string constants
   `<NAME>_URL` and `<NAME>_SHA256` in a file `tools/*.py`, read with `ast`
   and not by import, plus `HORIZON` from `tools/horizon.lock.json`. On the
   tree of 008 these are `STARS`, `LAND`, `IAU`, `CULTURE`, `LIGHTS` and
   `HORIZON`. An entry names its pin; the generator prints URL and SHA-256.
   Where a text or a URL of the source needs the commit of a pinned GitHub
   download, as the licence URL of the catalogue conversion and the tree
   URL of the sky culture do, it writes `{<NAME>.commit}`, which the
   generator fills from the pin's URL. Rejected: importing the tools,
   because `tools/lights/` needs Pillow, which CI does not install;
   commit hashes written out in the source, because a new pin would then
   need two edits.
4. **Entries** (*proposal* for ids, roles and order; the content is today's
   `NOTICE.md`, moved sentence by sentence): the source holds these
   thirteen entries in this order, which is also the order of `NOTICE.md`
   and of the panel. Each has `id`, `role`, `name`, `people`, `url`,
   `licence`, `layers`, and where they apply `citation`, `licenceUrl`,
   `pin`, `files`, `notice` (bullet lines for `NOTICE.md` only), `text` (a
   licence text for `NOTICE.md` only) and `inline`.
   - `cosmos`, Library: cosmos; Kevin Veen-Birkenbach; MIT. The author's
     own entry comes first (denial feedback).
   - `stars`, Bright stars: Yale Bright Star Catalogue, 5th revised
     edition; Dorrit Hoffleit, Wayne H. Warren Jr., JSON conversion by
     Bretton Wade; pin `STARS`; with the full MIT text of the conversion.
     The catalogue itself states no licence (corrected 2026-12-23).
   - `names`, Star names: IAU Catalog of Star Names; IAU Working Group on
     Star Names, list kept by Eric Mamajek; CC BY 4.0; pin `IAU`.
   - `figures`, Constellation figures: Stellarium sky culture
     `western_SnT`; Sky & Telescope, Paul Krizak, Jonathan E. Piskor,
     Stellarium Team; CC BY-SA 2.0; pin `CULTURE`; `inline` holds the
     sentence that travels inside the share-alike file, unchanged from
     today's `LICENCE` line.
   - `wikidata`, Star articles and figure stars: Wikidata; Wikidata
     contributors; CC0 1.0. It joins today's two Wikidata sections.
   - `planets`, Planet positions: JPL approximate Keplerian elements; E.
     Myles Standish, J. G. Williams, JPL Solar System Dynamics; no licence
     stated, published by JPL with permission from the author (corrected
     2026-12-23: the page does not call it a work of the United States
     government). The JPL Horizons test reference stays one of its `notice`
     lines.
   - `land`, Land: Natural Earth 1:110m land; Nathaniel Vaughn Kelso, Tom
     Patterson and the Natural Earth contributors; public domain; pin
     `LAND`.
   - `lights`, City lights: NASA Black Marble, with the credit line, the
     quoted terms and the date exactly as the section that 008 wrote holds
     them; pin `LIGHTS`.
   - `zones`, Time zones: IANA Time Zone Database; Paul Eggert, Arthur
     David Olson and the tz contributors; public domain.
   - `wikipedia`, Star cards: Wikipedia and Wikimedia Commons; the authors
     of each article, reached by the link to it, and of each picture, named
     on the card; CC BY-SA 4.0 for the text, per picture for pictures.
   - `horizon`, Regional horizon: horizon; the author as `credits.author`
     of the pinned copy names him, Kevin Veen-Birkenbach; MIT; pin
     `HORIZON`; layers `skyline` and `map`.
   - `terrain`, Terrain: Terrain Tiles; Mapzen, AWS Open Data and the
     eleven providers, each named as its notice spells it; layer `skyline`.
     Its `notices` are not in the source: the generator reads them from the
     pinned copy `upstream/horizon.js`, the lines between
     `const ELEVATION_NOTICES = [` and `];` (horizon 002 decision 4).
   - `map`, Map: "© OpenStreetMap contributors";
     <https://www.openstreetmap.org/copyright>; ODbL 1.0; layer `map`.

   Every other entry has the layer `always`. A person's name is checked
   against the source's own page before it is written; where they differ,
   the source's spelling wins. Rejected: one entry per file, because one
   catalogue feeds two modules; keeping two Wikidata sections, because the
   panel would list Wikidata twice.
5. **Thanks group** (pick): the source holds a second list, `thanks`, for
   credit without a licence duty: ESA, "The Hipparcos and Tycho Catalogues"
   (ESA SP-1200, 1997), whose numbers identify the figure stars, and Jean
   Meeus, "Astronomical Algorithms", whose series for the sun, the moon and
   the sidereal time `astro/astro.js` computes (the unit tests "the sun
   matches Meeus and NOAA references" and "the moon matches Meeus within
   the low-precision series" already name him). `NOTICE.md` prints the
   group under its own heading after the entries, the panel under its own
   label. HYG is not named anywhere: the code does not use it and 007
   rejected it. Rejected: listing the Hipparcos catalogue as a data source,
   because 007 rejected its licence and only its numbers occur.
6. **Completeness is checked, not promised**: the check mode also fails
   when a pin is named by no entry or by more than one, when an entry names
   an unknown pin, when a module `upstream/*.js` of `modules.json` other
   than `upstream/credits.js` appears in no entry's `files`, when a `files`
   value is not a `src` of `modules.json`, or when an id repeats. A new
   dataset without a credit therefore turns CI red. CI runs the check in
   its unit job.
7. **NOTICE.md opens with the roll's text** (picks on heading, language,
   length and wording): the source holds `author` ("Kevin Veen-Birkenbach")
   and `crawl` with `line`, `episode`, `heading` and three `paragraphs`,
   word for word the section Opening text of this file. The generated file
   starts with the heading `# Notice`, then a fenced `text` block: the
   title line, an empty line, "Episode MIT", "THE BORROWED SKY", an empty
   line, and the three paragraphs separated by empty lines. *Proposal* for
   the block's shape, so that it widens like text coming toward the reader:
   the paragraphs are wrapped anew, line n of them, counted from 0 with
   the empty lines, at most 40 + n columns wide and never more than 72;
   every line of the block is centred on 72 columns without trailing
   spaces. Then the line "Everything below this line is meant literally.",
   then the preamble, which opens "cosmos, by Kevin Veen-Birkenbach, is
   released under the MIT licence" and names the source and the command,
   then one section per entry, `## <role>: <name>`, with the bullets Name
   (the `citation`, else the name), People, Pinned file (URL and SHA-256
   of the pin; for `HORIZON` repository, ref, commit and SHA-256 of the
   lock), URL, Licence, Licence URL, the `notice` lines, for `terrain` the
   notices as a nested list, and the `text` in a fenced block; last the
   section `## With thanks`. Lines outside the block wrap at 78 columns
   without breaking a URL. The file is English. Rejected: the first
   draft's six-line intro, replaced by the operator's feedback; a German
   version (pick "English only"); a marker comment inside a half-generated
   file, because the whole file is cheaper to generate than to guard; the
   opening in HTML, because a text block reads the same in every viewer.
8. **Nothing over the sky** (pick): the paragraph `.credits` and the class
   `Credits` go; no credit of any source is drawn on or over the sky, also
   not the map's. Recorded residual risk, accepted by the operator:
   OpenStreetMap's attribution guidance expects its credit on or next to
   the map, while here it stands in the panel, one key press or click away
   from a map the visitor switched on in that same panel. The terrain page
   asks only for "a place that is reasonable to the medium". If
   OpenStreetMap or a deployment objects, the short line "© OpenStreetMap
   contributors" returns through a new decision. Rejected: keeping that
   short line while the map is drawn (the agent's recommendation, declined
   by the operator); a "©" button in a corner of the sky (001 decision 11:
   no floating element in apps).
   Amended (operator 2026-12-23): OpenStreetMap's tile usage policy and
   attribution guidelines ask for the credit on the map, visible without a
   click. The line "© OpenStreetMap contributors" stands in the lower right
   corner while the map is drawn, linked to
   <https://www.openstreetmap.org/copyright>. It lies in front of the page,
   because the sky lies behind it. Every other credit stays in the panel.
9. **Panel section**: the panel ends with a closed
   `<details class="credits">` whose summary reads "Credits". It holds one
   list of the entries shown now, each
   `<li data-credit="<id>">` with the role, the name as a link to `url`,
   the people and the licence as a link to `licenceUrl` where one exists;
   `terrain` carries its notices as a nested list with `lang="en"`. Names,
   people and notices carry `translate="no"`. Below it the label "With
   thanks" and the thanks list, and last a link "All sources and licence
   texts" to `NOTICE.md` in the repository. Shown now are the entries with
   the layer `always`, and, only while the page has `tiles`, the entries
   with the layer `skyline` while that switch is on and those with `map`
   while that switch is on. Links open in a new tab with
   `rel="noopener noreferrer"`. The panel gets a maximum height of the
   viewport less its margins and scrolls inside. *Proposal*: this markup.
   Rejected: keeping the paragraph `.source`, because 900 characters would
   stand open in the panel for good; a second panel view with tabs; a
   credits popover of its own; listing a source only while its layer is on
   for stars, names and figures too, because every embedded source is part
   of the page whether its layer is on or not.
10. **Loaded on demand**: `upstream/credits.js` is imported when the
    section opens for the first time, not before. A failed import shows
    "The credits could not be loaded." in the section, logs a warning and
    is tried again on the next opening. Turning `skyline` or `map` on with
    its panel button opens the section, so the visitor sees the new
    credits at the moment the layer appears. A page that sets `skyline` or
    `map` by attribute opens nothing.
11. **Text** (003 decision 7): the new interface strings go into
    `locale/cosmos.yml`: `credits`, `credits_thanks`, `credits_notice`,
    `credits_failed` and one `credit_<id>` per entry with its role; the
    unused `names_credit` goes. The catalogues under `locale/<code>/` are
    merged by core's `make i18n-extract`, which the hand-over names; they
    are not edited by hand.
12. **Regrouping first** (*proposal*): `javascript/`, `tests/` and `tools/`
    hold twelve items each, Quality's limit, and `sky.js` has 496 lines.
    Before any credit work, in a commit of its own that changes no
    behaviour: `javascript/panel.js` moves to `javascript/panel/panel.js`,
    where the list module joins it; `tests/explore.test.mjs` and
    `tests/names.test.mjs` move to `tests/explore/`, which frees the place
    for `tests/panel/`; `tools/hip.rq` and `tools/wikidata.rq` already
    moved to `tools/queries/` with 008, which frees the place for
    `tools/credits/`.
    `sky.js` gets no new line. If a folder would still exceed twelve items
    after these moves, the implementer stops and asks. Rejected: a waiver
    for the folder limit; new modules next to `sky.js`.
13. **Contracts for the lanes** (*proposal*): two shapes are fixed here so
    that lanes build against them without each other's files.
    `upstream/credits.js` exports `NOTICE_URL` and `AUTHOR` (strings),
    `CRAWL` (`{line, episode, heading, paragraphs}`), `CREDITS` (per entry
    `id`, `role`, `name`, `people`, `url`, `licence`, `licenceUrl`,
    `layers`, for `terrain` also `notices`) and `THANKS` (per item `id`,
    `name`, `people`, `for`, `url`). The panel's list class takes its
    loader as a constructor argument, by default the import of that
    module, so its unit test passes a list and needs no generated file.
    `CRAWL` and `AUTHOR` have no reader before 010; they are exported here
    because this requirement owns the generator.
14. **Swarm lanes**: after the serial first step, lane S (source and
    generator) and lane P (panel) run in parallel on disjoint files; lane I
    (integrator) alone touches the files both need and runs the full
    suites. The work order names every lane's files. A lane runs its own
    test file; the whole suite, Playwright and the checkpoints are lane
    I's.
15. **Still binding**: 001 decision 18 (constructable stylesheets and the
    CSSOM, every asset from the own origin), decision 10 (native modules,
    every import stamped by the role), decision 17 (only `--cosmos-*`
    properties); the shape of `window.cosmos.settings`, the cookie and the
    `cosmos:*` events do not change.
16. **Amends 005 and 007**: 005 decision 6 and its criterion on the
    attribution, and 007 decision 9 and its criterion on the panel source
    line, each get the sentence of work order step 5. Rejected: leaving
    them, so that two requirements contradict each other on where a credit
    stands.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
        P3{"📦 008 on main, horizon 002 released?"}
        P2 -- "🤖 yes" --> P3
        P3 -- "⏸️ no: wait" --> P3
    end
    P3 -- "🟢 yes" --> R1
    subgraph R["🗂️ R · Lane I: first step, serial"]
        R1["📁 panel/, tests/explore/"]
        R2["📌 Pin the horizon release"]
        R3{"🧪 Unit + Playwright green, no behaviour change?"}
        R1 --> R2
        R2 --> R3
        R3 -- "🔴 no: fix" --> R1
    end
    R3 -- "🟢 yes" --> S1
    R3 -- "🟢 yes" --> C1
    subgraph S["🧾 S · Lane S: one source"]
        S1["✍️ sources.json from today's NOTICE.md"]
        S2["⚙️ Generator, check mode"]
        S3{"🧪 Check mode + own unit test green?"}
        S1 --> S2
        S2 --> S3
        S3 -- "🔴 no: fix" --> S1
    end
    subgraph C["📋 C · Lane P: panel credits"]
        C1["🧹 Remove the line over the sky"]
        C2["🗒️ Credits section, loaded on demand"]
        C3{"🧪 Own unit test green?"}
        C1 --> C2
        C2 --> C3
        C3 -- "🔴 no: fix" --> C1
    end
    S3 -- "🟢 yes" --> I1
    C3 -- "🟢 yes" --> I1
    subgraph I["🔗 I · Lane I: integration"]
        I1["🧷 Merge lanes, modules.json, strings, CI step"]
        I2{"🧪 Full unit + Playwright green?"}
        I1 --> I2
        I2 -- "🔴 no: back to the lane" --> I1
        I2 -- "🟢 yes" --> IF{"💬 Operator on NOTICE.md and panel shots?"}
        IF -- "✏️ changes" --> I1
    end
    IF -- "👍 fits" --> D1["📝 Amend 005, 007, embedding.md"]
    D1 --> D2["🏁 Review, commit with operator OK, hand-over"]
```

## Work order

Every path is relative to the repository root; `javascript/` stands for
`ansible/roles/web-app-cst-cosmos/files/javascript/`, `playwright/` for
`ansible/roles/web-app-cst-cosmos/tests/e2e/playwright/` and `locale/` for
`ansible/roles/web-app-cst-cosmos/locale/`. Step 1 is serial; steps 2 and 3
are lanes that run in parallel, each in its own clone of the branch; steps 4
to 6 are lane I's, after both lanes are merged. A lane changes only the
files its step lists and hands in with its own test file green. Every step
lands with its tests, the failing test first. Every new `.js` module starts
with the `// nocheck: mirrored-unit-test` line its siblings carry and holds
no other comment. A file, name or behaviour that this section does not list
is not part of the work; where a step leaves a choice open that changes a
public name or a file, the implementer asks instead of choosing.

1. **Lane I, first step: regrouping and pin** (decision 12). With `git mv`:
   `javascript/panel.js` to `javascript/panel/panel.js`;
   `tests/explore.test.mjs` and `tests/names.test.mjs` to `tests/explore/`.
   Follow-ups, nothing else: the relative imports of the moved files; the
   import in `javascript/sky.js`; `src` and `dest` of the panel in
   `modules.json`; the test globs in `README.md` and
   `.github/workflows/ci.yml`, which gain `"tests/explore/*.test.mjs"`.
   Own commit. Then run `python3 -m tools.horizon <tag>` with the release
   tag of horizon 002; in `tests/horizon-pin.test.mjs` the second test
   also asserts that `credits.elevationNotices` is a non-empty array and
   `credits.author` a non-empty string. Must not: change a behaviour, a
   test's assertions or a public URL other than `js/panel.js`, which no
   page loads by itself; edit `upstream/horizon.js` or the lock by hand.
2. **Lane S: source and generator** (decisions 2 to 7 and 13). Files:
   `tools/credits/sources.json`, `tools/credits/__init__.py`,
   `tools/credits/__main__.py`, `tools/constellations.py`, `tools/data.py`,
   `NOTICE.md`, `javascript/upstream/credits.js`,
   `tests/panel/source.test.mjs`. The source has the keys `notice` (the
   URL `https://github.com/kevinveenbirkenbach/cosmos/blob/main/NOTICE.md`),
   `author`, `crawl`, `preamble`, `entries` and `thanks`. Every sentence,
   URL and licence text of today's `NOTICE.md` moves into the matching
   entry without rewording; only the lines the generator derives from a
   pin are left out. `__init__.py` holds `load()`, which returns the
   parsed source, and `figure_licence(source)`, which returns the two
   pairs of the `LICENCE` line from the entry `figures` (its `inline` with
   its `url`, its `licence` with its `licenceUrl`); `__main__.py` holds
   the generator and its `--check`. `tools/constellations.py` loses its
   constant `LICENCE`; `module(rows, licence)` takes the pairs, and its
   two callers pass `figure_licence(load())`. The generator writes
   `NOTICE.md`; `upstream/credits.js` as the header line of
   `upstream/data.js` followed by the five exports of decision 13, one
   line each, as compact JSON; and the one line `export const LICENCE = …;`
   of `upstream/constellations.js`. Must not: write a commit hash or
   SHA-256 of a pin into the source, add a source the code does not use,
   name HYG, reword a quoted licence term or a word of the Opening text,
   import a tool module in the generator, open a network connection, write
   when `--check` is given, add a dependency, or change the
   `CONSTELLATIONS` line.
3. **Lane P: panel credits** (decisions 8 to 10 and 13). Files:
   `javascript/panel/credits.js`, `javascript/panel/panel.js`,
   `javascript/dom.js`, `javascript/explore/card.js`,
   `javascript/explore/explore.js`, `javascript/sky.js`,
   `javascript/view.js`, `javascript/layers.js`,
   `tests/panel/credits.test.mjs`. Create `panel/credits.js` with
   `shown(credits, {landscape, skyline, map})`, the entries of decision 9
   in their order, and the class `CreditList` (`node`, `sync(state)`,
   `open()`; its constructor takes the loader of decision 13), which
   builds the section and loads on its first opening. In `panel/panel.js`
   the property `source` goes, the section is the last child, `sync`
   passes `landscape` and the two switch states on, and the buttons
   `skyline` and `map` open the section when they turn their switch on.
   Remove: the class `Credits` and `NAMES_CREDITS` from `explore/card.js`;
   the field, the constructor line, the two calls and the two imported
   names from `sky.js`; `credits` from the region of `Landscape` in
   `view.js`; `credits` from the figures in `layers.js`; `, .credits` from
   the selector in `explore/explore.js`. In `SKY_CSS` of `dom.js` the
   rules for `.source` and for the fixed `.credits` go, the rules of the
   section come, and `.panel` gets `overflow-y: auto`,
   `overscroll-behavior: contain` and a `max-block-size` of the screen
   height less 1rem above and, below, the larger of 1rem and the map line
   (16px) with the safe area under it. Must not: add a
   line to `sky.js`, add a setting, a cookie key, an attribute or an event,
   load `upstream/credits.js` before the section opens, or touch a file of
   lane S or lane I.
4. **Lane I: integration**. Files: `modules.json` (the items
   `upstream/credits.js` and `panel/credits.js`, neither marked
   `"globe": true`), `locale/cosmos.yml` (decision 11),
   `tests/cosmos.test.mjs` (the two modules in the published list and
   outside the globe closure), `.github/workflows/ci.yml` and `README.md`
   (the step `python3 -m tools.credits --check`, the glob
   `"tests/panel/*.test.mjs"`), `playwright/test-regional.js` (the two
   assertions on `.credits` move to the section; a new test covers
   decisions 8 and 10) and `playwright/test-layers.js` (the assertions on
   `.panel .source` become assertions on `li[data-credit="figures"]`,
   present with the layer off and on; the constant `FIGURE_SOURCE` goes).
   Must not: create a new file under `playwright/`, or repair a lane's
   module instead of handing the failure back to that lane. Checkpoint S:
   the generated `NOTICE.md`, shown as text, with the list of sentences of
   the old file that changed. Checkpoint C: screenshots of the panel with
   the section closed, open without `tiles`, and open with `skyline` and
   `map` on, at 1280 x 800 and at 390 x 844, plus the sky with the map on
   and the panel closed.
5. **Lane I: documents** (decision 16). `docs/embedding.md`: the sentence
   "While a layer is drawn, a corner line of the sky and the panel credit
   its source." becomes "While a switch is on, the Credits section of the
   panel lists its sources; nothing is written over the sky.".
   `docs/requirements/005-regional-horizon.md`: decision 6 gets "Amended by
   009 (operator 2026-12-16): no credit stands over the sky; the panel's
   Credits section lists the map and elevation sources while their switch
   is on.", and its criterion becomes "While `map` is on, the panel's
   Credits section shows the map credit (009; a line on the sky before).".
   `docs/requirements/layers/007-sky-layers.md`: decision 9 gets "Amended by 009:
   the panel's Credits section names the figures whether the layer is on or
   not.", and in its criterion "the panel source line names the figures
   while the layer is on" becomes "the panel's Credits section names the
   figures (009)". `.qualityignore.yml`: the entry for `explore/card.js`
   loses its half sentence on `NAMES_CREDITS`, and two entries of the rule
   `legal.foreign-origin` come for `tools/credits/sources.json` and
   `javascript/upstream/credits.js`, with the reason that both hold the
   names, notices and licence texts of third parties as their licences
   require, generated from one source. Must not: edit `CHANGELOG.md`, a
   version, a file under `locale/<code>/`, `index.html`, `index.css`,
   `vars/`, `tasks/`, `templates/` or `tests/e2e/`.
6. **Lane I: hand-over**. Tick a criterion of this file only with its
   proof; review; commit only with the operator's OK. The hand-over names
   two steps that are not the swarm's: core's `make i18n-extract` for the
   new strings, and the new pin of the role in core at the release. Must
   not: push, tag, release, or change the core or horizon repository.

### Out of scope

- The credits roll, its triggers, any sound, any reader of `CRAWL`: that
  is 010. No change to `cosmos.mjs`.
- A credit drawn on or over the sky, in any form (since 2026-12-23 except
  the map's line, decision 8).
- A new setting, cookie key, attribute, event or `window.cosmos` field.
- HYG, the Hipparcos catalogue as data, any source the code does not use.
- A German or any other translated `NOTICE.md` or opening text.
- `CITATION.cff`, `REUSE.toml`, a software bill of materials.
- Translating names, people or notices; editing a `.po` file.
- A change to what `tools/data.py` downloads or to any other generated
  module than the three outputs of decision 2.
- A new file under `playwright/`; a change to the globe or to
  `globe.mjs`.
- `CHANGELOG.md`, a release, the core pin, the horizon repository.

## Opening text

The source's `crawl`, word for word; line breaks inside a paragraph are
this document's and not part of the text. Requirement 010 holds the same
text as the roll's normative text; if the two ever differ, 010 wins and the
source is corrected. Names in capitals are part of the text.

```text
In a galaxy not far away, in our own time, on our home planet Earth...

Episode MIT
THE BORROWED SKY

The night sky is fully booked. Some nine hundred stars, counted at
YALE by Dorrit HOFFLEIT and Wayne WARREN and translated into JSON by
Bretton WADE, have agreed to appear as themselves. The INTERNATIONAL
ASTRONOMICAL UNION, armed with the list of Eric MAMAJEK, insists on
calling each of them by its proper name.

Joining the dots has been entrusted to SKY & TELESCOPE, Paul KRIZAK,
Jonathan PISKOR and the STELLARIUM team, who find their stars by the
numbers of ESA's HIPPARCOS mission and the volunteers of WIKIDATA. The
planets keep their appointments thanks to Myles STANDISH at JPL, while
sun and moon run on the arithmetic of Jean MEEUS.

Meanwhile, on the home planet, NATURAL EARTH has drawn the coasts,
NASA's BLACK MARBLE has lit the cities, and the keepers of the TZ
DATABASE have settled what time it is. MAPZEN and eleven surveys from
the Arctic to New Zealand raised the hills, OPENSTREETMAP mapped the
ground, WIKIPEDIA supplied the small print. Kevin VEEN-BIRKENBACH, who
only did the wiring, now faces the most dangerous mission in software:
giving proper credit...
```

## Acceptance Criteria

`javascript/`, `playwright/` and `locale/` are the shorthands of the work
order; `<js>` in a command stands for
`ansible/roles/web-app-cst-cosmos/files/javascript`.

### Regrouping

- [x] `javascript/`, `tests/` and `tools/` hold at most twelve items each
  (`ls -A <dir> | wc -l` for each of the three).
- [x] `wc -l <js>/sky.js` prints at most 496.
- [x] The regrouping commit changes no assertion: `git show --stat` of it
  lists only renames, the follow-up files of work order step 1 and the
  import path of the panel in `tests/prefs.test.mjs`.
- [x] `python3 -m tools.hip --help` and `python3 -m tools.wikidata --help`
  exit 0 after the move of their query files.

### Source and generator

- [x] `python3 -m tools.credits --check` exits 0 on the committed tree.
- [x] Two runs of `python3 -m tools.credits` in a row leave `NOTICE.md`,
  `<js>/upstream/credits.js` and `<js>/upstream/constellations.js`
  byte-identical (`sha256sum` before and after).
- [x] After a changed character in `NOTICE.md`,
  `python3 -m tools.credits --check` exits 1, names `NOTICE.md` and leaves
  the file as it was changed (`git status --short` shows no further file).
- [x] After the `pin` of the entry `land` is removed from a copy of the
  source, the check exits 1 and names `LAND`.
- [x] After the item `upstream/lights.js` is removed from the `files` of
  the entry `lights` in a copy of the source, the check exits 1 and names
  that module.
- [x] `grep -cE "[0-9a-f]{40}" tools/credits/sources.json` prints 0: no
  commit hash and no SHA-256 stands in the source.
- [x] `grep -n "^import\|^from" tools/credits/__init__.py
  tools/credits/__main__.py` shows only the standard library and
  `tools.credits`.
- [x] `grep -n "LICENCE = \[" tools/constellations.py` finds nothing.
- [x] `git diff --stat main -- <js>/upstream/constellations.js` is empty:
  the generated `LICENCE` line equals the one the file already carries.
- [x] The unit job of `.github/workflows/ci.yml` runs
  `python3 -m tools.credits --check`
  (`grep -n "tools.credits --check" .github/workflows/ci.yml`).

### NOTICE.md

- [x] `NOTICE.md` starts with `# Notice`, then a fenced `text` block whose
  first line, trimmed, is the title line of the Opening text
  (`head -n 4 NOTICE.md`).
- [x] The block, with every run of white space read as one space, equals
  the Opening text of this file read the same way (`diff` of the two after
  `tr -s " \n" " "`).
- [x] No line of the block is longer than 72 columns or ends in a space,
  and its paragraph lines grow: the first is at most 40 columns wide
  (`awk` over the block).
- [x] The line `Everything below this line is meant literally.` follows
  the block (`grep -n "meant literally" NOTICE.md`).
- [x] The preamble names the author
  (`grep -n "cosmos, by Kevin Veen-Birkenbach" NOTICE.md`).
- [x] `grep -c "^## " NOTICE.md` prints 14: thirteen entries and
  `## With thanks`.
- [x] Every URL of the `NOTICE.md` on `main` still stands in the new file
  (`grep -oE "https?://[^>) ]+"` on both, compared with `comm`).
- [x] Every SHA-256 of the `NOTICE.md` on `main` still stands in the new
  file (`grep -oE "[0-9a-f]{64}"` on both, compared with `comm`).
- [x] The MIT text of the catalogue conversion stands in a fenced block
  (`grep -n "Copyright (c) 2016 Bretton Wade" NOTICE.md`).
- [x] The section of `terrain` lists eleven notices as a nested list, equal
  to `credits.elevationNotices` of `upstream/horizon.js` (unit test that
  compares `CREDITS` with the horizon module).
- [x] The section `## With thanks` names ESA with the Hipparcos and Tycho
  Catalogues and Jean Meeus (`grep -n "Hipparcos\|Meeus" NOTICE.md`).
- [x] `grep -ci "hyg" NOTICE.md tools/credits/sources.json` prints 0 for
  both files.
- [x] The section of `lights` holds the credit line and the quoted terms
  of the section that 008 wrote, word for word (`git diff main --
  NOTICE.md`, read at checkpoint S).
- [x] `markdownlint-cli2 NOTICE.md` reports 0 errors.

### Module

- [x] `upstream/credits.js` exports `NOTICE_URL`, `AUTHOR`, `CRAWL` with
  `line`, `episode`, `heading` and three `paragraphs`, `CREDITS` with
  thirteen entries in the order of decision 4 and `THANKS` with two (the
  unit test holds the shape, `python3 -m tools.credits --check` the
  content).
- [x] Every entry of `CREDITS` has a non-empty `role`, `name`, `licence`
  and `people`, an `https:` `url`, and `layers` out of `always`, `skyline`
  and `map`; no id repeats (unit test).
- [x] The entry `map` carries the `name` and the `url` that `credits.map`
  and `credits.mapUrl` of `upstream/horizon.js` hold, and the people of
  the entries `cosmos` and `horizon` are `AUTHOR`, which equals
  `credits.author` of that module (unit test).
- [x] `modules.json` lists `upstream/credits.js` and `panel/credits.js`
  without `"globe": true` (unit test on the globe closure, extended).

### Panel

- [x] `shown` returns the ten `always` entries for a page without `tiles`,
  whatever the switches say (unit test).
- [x] With `tiles`, `shown` adds `horizon` and `terrain` for `skyline` on,
  `horizon` and `map` for `map` on, and all three for both (unit test).
- [x] The panel ends with `details.credits`, closed, whose summary reads
  "Credits" (Playwright).
- [x] Opening it on a page without `tiles` shows ten items
  `li[data-credit]`, the first of them `cosmos` with "Kevin
  Veen-Birkenbach", and the two thanks, and no item `terrain`, `map` or
  `horizon` (Playwright).
- [x] With `tiles` and `skyline` on, `li[data-credit="terrain"]` holds
  eleven nested items with `lang="en"`, and its text contains
  "Terrain Tiles" (Playwright).
- [x] With `tiles` and `map` on, `li[data-credit="map"] a` reads
  "© OpenStreetMap contributors" and points to
  `https://www.openstreetmap.org/copyright` (Playwright).
- [x] A click on the panel's `skyline` button that turns the switch on
  sets `details.credits` open; the click that turns it off leaves the
  section as it is (Playwright).
- [x] `li[data-credit="figures"]` is present with `constellations` off and
  with it on (Playwright).
- [x] Every link of the section has `target="_blank"` and
  `rel="noopener noreferrer"`, and the last link points to `NOTICE_URL`
  (Playwright).
- [x] At 390 x 844 with the section open and `skyline` and `map` on, the
  panel's bottom edge lies inside the viewport and the panel scrolls
  (`scrollHeight > clientHeight`, Playwright).
- [x] With the import of `upstream/credits.js` answered 404, the section
  shows "The credits could not be loaded."; closing and reopening it
  requests the module again (Playwright request log).

### Sky

- [x] The sky's shadow root holds no element `p.credits`, and outside
  `.panel` the only element whose text contains "OpenStreetMap" or
  "Terrain Tiles" is the link `.map-line`, with `skyline` and `map` on and
  the panel closed (Playwright).
- [x] While the map is drawn, `.map-line` reads "© OpenStreetMap
  contributors", points to `https://www.openstreetmap.org/copyright`, ends
  in the lower right corner of the window and takes a click although the
  page's own content covers the sky, at 1280 x 800 and 390 x 844; it is no
  Tab stop, because the Credits section has the same link (Playwright).
- [x] With the map or the horizon off, in the modes `colors` and `off` and
  on a covered sky, `.map-line` is not visible (Playwright).
- [x] `grep -n "NAMES_CREDITS\|class Credits" <js>/explore/card.js
  <js>/sky.js` finds nothing.
- [x] `grep -n "position: fixed; inset: auto auto" <js>/dom.js` finds
  nothing: the fixed credit line's rule is gone.

### Loading and privacy

- [x] A page load with the panel never opened, and one with the panel
  opened and the section closed, request no `upstream/credits.js`
  (Playwright request log).
- [x] Opening the section requests `upstream/credits.js` once, same-origin,
  and nothing else (Playwright request log).
- [x] The keys of `window.cosmos.settings` and the content of the `cosmos`
  cookie are the same before and after the section was opened
  (Playwright).
- [x] A page under `default-src 'self'; script-src 'self'; style-src
  'self'` with the section open reports no CSP violation (Playwright).

### Strings and documents

- [x] `locale/cosmos.yml` holds `credits`, `credits_thanks`,
  `credits_notice`, `credits_failed` and thirteen keys `credit_<id>`, and
  no `names_credit` (`grep -n "^credit\|names_credit" locale/cosmos.yml`).
- [x] `git diff --stat main -- ansible/roles/web-app-cst-cosmos/locale`
  lists `cosmos.yml` only.
- [x] `docs/embedding.md`, `docs/requirements/005-regional-horizon.md` and
  `docs/requirements/layers/007-sky-layers.md` hold the sentences of work order
  step 5 word for word (`grep -n "009"` on the two requirements,
  `grep -n "no other credit is written over the sky" docs/embedding.md`,
  the wording since the amendment of decision 8).
- [x] `README.md` names `python3 -m tools.credits` and the globs
  `tests/explore/*.test.mjs` and `tests/panel/*.test.mjs`
  (`grep -n "tools.credits\|tests/explore\|tests/panel" README.md`).
- n/a: the merge commits of lane S and lane P touch no common file. Both
  lanes landed as one commit each in a row (e50718b, e37e0e8), so no merge
  commit exists to compare; both list `modules.json`.
- [x] Quality reports no finding on the change (the `quality` job of
  `.github/workflows/ci.yml`, which gates `base..HEAD`).

### Tests

- Unit: `tests/panel/source.test.mjs` (lane S) covers the five exports of
  `upstream/credits.js`: shape, order, the terrain notices, the map credit
  and the author against `upstream/horizon.js`.
  `tests/panel/credits.test.mjs` (lane P) covers `shown` for the four
  switch states with and without `tiles`, and `CreditList` in the stub
  browser of `tests/fixtures/browser.mjs` with a loader passed in (closed
  at first, items after opening, the failure text after a rejected
  loader). `tests/cosmos.test.mjs` (lane I) covers the two new modules in
  the published list and outside the globe closure;
  `tests/horizon-pin.test.mjs` covers `credits.elevationNotices` and
  `credits.author`. Each new test fails on the release before this one.
- Integration: `python3 -m tools.credits --check` in CI's unit job proves
  that `NOTICE.md`, `upstream/credits.js` and the `LICENCE` line follow the
  source and that every pin and every generated module has its credit; a
  role deploy serves `js/upstream/credits.js` and `js/panel/credits.js`
  with a JavaScript MIME type on an app vhost.
- E2E: `playwright/test-regional.js` and `playwright/test-layers.js` run
  the Playwright checks above against the standalone page and attach the
  seven screenshots of checkpoint C, named `credits-<state>-<viewport>`:
  the states `closed`, `open` and `landscape` at `desktop` and `phone`,
  plus `credits-sky-map-desktop` with the panel closed.
