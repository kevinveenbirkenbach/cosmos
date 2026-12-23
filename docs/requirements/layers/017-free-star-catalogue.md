# 017 - A Star Catalogue with a Known Licence

## User Story

Mira wants to show the cosmos sky on the page of her observatory. Her lawyer
reads the notice and stops at the first entry: for the Yale Bright Star
Catalogue, no licence is known. The sky is ready, the page is not.

As somebody who publishes a page with cosmos, I want every star in it to come
from a source whose licence is written down, so that I can use the sky without
a legal question.

## Decisions (proposed 2026-12-23; confirmed with the commit that adds them)

1. **Wikidata, CC0**: position, V magnitude, spectral type, parallax,
   designation and constellation of every star come from Wikidata, which
   cosmos already asks for the articles of the stars. Rejected: the
   Hipparcos catalogue (CC BY-NC 3.0 IGO) and the HYG database (CC BY-SA),
   because both would put their terms on the one file every page loads;
   keeping the Yale catalogue, because nobody can answer for its licence.
2. **The answer is committed**: `tools/stars/stars.json`, written by
   `python3 -m tools.stars`, replaces `tools/wikidata-hr.json` and the pinned
   download of the Yale catalogue. A build asks no server for the stars.
3. **The star, not its system**: the position is that of the item that
   carries the HR number, the brightest one where several do, and the one with
   the lower item number where Wikidata knows no magnitude down to 4.5 to
   compare. A system or a second item only lends its name and its article.
4. **Distance**: the parallax comes from the new Hipparcos reduction of 2007,
   which Wikidata cites for the star or its system. Wikidata often ranks a
   value of Gaia first, but Gaia is dazzled by stars this bright: 40 distances
   on the star card would have been off by more than 15 percent or missing.
   Only where Wikidata has no such value, that of the system or of the star
   itself counts. Wikidata gives 744 of these values its lowest rank. Cosmos
   takes them all the same: by rank, 157 of all parallaxes would change by
   more than 15 percent, those of stars too far for a distance on the card
   included, and Alpha Cassiopeiae would lose its 230 light years there.
5. **A gap is closed by hand with a source**: `tools/stars/exceptions.json`
   holds the magnitudes Wikidata lacks, each a single value with its source:
   a publication, SIMBAD, a variable star index or catalogue, or the Wikidata
   items of the pair. No list was copied. Eleven of them are close pairs of
   two faint stars that cosmos draws only now, such as Gamma Arietis; Zeta
   Bootis and Delta Serpentis, drawn before, now hold the light of both stars
   too. The table also corrects nine names of close
   pairs and twelve spectral types where Wikidata ranks those of the companion
   higher, and it leaves out novae, supernovae, the variable R Horologii,
   47 Tucanae and the companion of Gamma Virginis.
   Rejected: writing the values into Wikidata first, because cosmos would
   wait for an account and for the review there.
6. **Nobody misses a star**: no star that stays moves by more than 0.02
   degrees. Of the 902 stars of 0.10.0 seven go: Mira (HR 681), which the Yale
   catalogue lists near its peak of 3.0 and Wikidata at 6.5; HR 6115, HR 8695
   and HR 8984, a hair fainter than 4.5 in Wikidata; and HR 4058, HR 4826 and
   HR 5788, the companions of Gamma Leonis, Gamma Virginis and Delta
   Serpentis, which lie on the same point of the sky and whose light the
   brighter star now holds. 23 come, which makes 918: the eleven new pairs
   and twelve stars between 4.2 and 4.5.
7. **Where Wikidata has its values from**: for most of these values Wikidata
   names SIMBAD, the star database of the CDS in Strasbourg, which collects
   them from publications. Wikidata publishes them under CC0. SIMBAD itself
   names the Open Database License, which binds whoever takes a substantial
   part of it; for the reduction of 2007 no licence was found. Cosmos uses
   1011 of more than ten million objects of SIMBAD, the 918 stars and 93
   fainter ones the constellation figures need, and at most 918 of about
   118 000 stars of the reduction. The project reads that as an insubstantial
   part, which European database law leaves free. The open point: the licence
   measures a part by its quality and by repeated extraction too, and these
   are the brightest stars, complete, from a query anybody can repeat. This is
   no legal advice; the owner accepts it with the commit that adds this
   requirement. `NOTICE.md` says the same in short.

### Magnitudes that changed by more than 0.15 against 0.10.0

Wikidata names the measurement behind each new value.

- Close pairs, now with the light of both stars or with another split of it:
  Gamma Andromedae 2.3 to 2.1, Gamma Leonis 2.6 to 2.0, Epsilon Bootis 2.7 to
  2.4, Zeta Bootis 4.4 to 3.8, Alpha Piscium 4.3 to 4.1, Gamma Virginis 3.7
  twice to 2.7 once, Zeta Orionis 2.1 and 4.2 to 1.9 and 3.7, Theta Eridani
  3.2 and 4.4 to 3.2 and 4.1, and Rho Ophiuchi, which only its constellation
  figure draws, 5.0 to 4.6.
- Another measurement: Delta Orionis 2.2 to 2.4, Pi Puppis 2.7 to 2.9, Mu
  Centauri 3.0 to 3.4, Iota Leonis 3.9 to 4.1, Kappa-1 Lupi 3.9 to 3.7.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🌟 A · Data"]
        A1["🔎 Query, one item per star"] --> A2["📊 Compare with 0.10.0"]
        A2 --> A3{"🧪 Every star within the limits?"}
        A3 -- "🔴 no: fix the item or the query" --> A1
    end
    A3 -- "🟢 yes" --> B1
    subgraph B["🧾 B · Build and notice"]
        B1["🛠️ tools.data reads the new file"] --> B2["📝 Notice and credits"]
        B2 --> B3{"🧪 Tests and pictures green?"}
        B3 -- "🔴 no: fix" --> B1
        B3 -- "🟢 yes" --> B4{"💬 Operator feedback on the pictures?"}
        B4 -- "✏️ changes" --> B1
    end
    B4 -- "👍 fits" --> D1["🏁 Review, commit with operator OK, hand-over"]
```

## Acceptance Criteria

### Data

- [x] `tools/stars/stars.json` holds position, V magnitude, designation,
  constellation and Wikidata item for every star cosmos draws, and a spectral
  type for all but Omicron Persei, for which Wikidata has none.
- [x] No star drawn in 0.10.0 moved by more than 0.02 degrees; the stars that
  went and every change of a magnitude by more than 0.15 stand in this
  document.
- [x] No star of ESA's Hipparcos list brighter than 4.42 is missing, and no
  distance the star card shows is more than 30 percent off that list. The
  list only served this comparison; no value of it ships.
- [x] `grep -rnE "bsc5|wikidata-hr" tools ansible tests` finds nothing.
- [x] The land mask, the time zones, the fine land mask and the city lights
  are byte for byte those of 0.10.0.

### Notice

- [x] `NOTICE.md` names Wikidata with CC0 as the source of the stars, thanks
  the authors of the Bright Star Catalogue for the numbers, and says where no
  licence is known: for the planet elements of JPL and for the Hipparcos
  reduction of 2007.
- [x] `python3 -m tools.credits --check` passes.

### Picture

- [x] Berlin at night, 1280 x 800 and 390 x 844, before and after: the same
  sky apart from the stars this document names.
- [x] The star card shows a colour for every spectral type that names one of
  the classes O, B, A, F, G, K and M, also inside a longer one such as
  `kA4hA5mA5V` (`tests/explore/names.test.mjs`).

### Tests

- Unit: [x] `tests/sky/stars.test.mjs`: of two items with one HR number the
  brighter one gives the place; a system lends its name, never its place; the
  exceptions; a star without a position stops the build with its number.
- Integration: n/a: the data is committed, no service takes part.
- E2E: [x] the star names, the star card and the constellation figures of the
  existing browser tests stay green.
