# 003 - Star Names

## User Story

As a visitor exploring the cosmos, I want to see which star is which, either
written next to the stars or on a click, and to open a short card with facts,
a picture and a link, so that the background becomes a sky I can learn from.

## Decisions (operator-confirmed 2026-12-05; do not re-litigate)

1. **Names**: the IAU Working Group on Star Names list (CC BY 4.0, credited
   in `NOTICE.md`) for proper names such as Sirius and Betelgeuse; every other
   star keeps its Bayer or Flamsteed designation (from Wikidata since
   requirement 017, 2026-12-23), written with the
   Greek letter and the constellation abbreviation, e.g. `α Ori`. Rejected:
   Bayer designations only, because the well-known names are the point.
2. **Data**: `tools/data.py` writes the name, the designation, the
   constellation, the spectral type, the parallax and
   the Wikidata item of each star into a separate module `names.js`, aligned
   with `DATA.stars` by index; the IAU list is fetched with a pinned sha256
   like the land source. The stars and their Wikidata items come from SPARQL
   queries by HR number, written to `tools/stars/stars.json` and committed, so
   the build stays reproducible without the query service. `names.js` is
   imported only once labels are `always` or explore mode starts, so a page
   that never shows a name loads not one byte more. Rejected: the facts in
   the `DATA` line, because every page would load them.
3. **Label mode**: a `labels` setting with `never` (default), `click` and
   `always`, stored in the `cosmos` cookie and offered in the panel.
   `always` writes the proper name of every visible star of magnitude 2.5
   or brighter next to it, in every mode that draws; `click` names a star
   only on a click in explore mode (002); `never` writes none. Rejected:
   labels on every catalogue star, because 900 labels hide the sky.
4. **Click target**: in explore mode a click picks the star whose drawn
   centre is nearest to the pointer within 16 CSS pixels, a touch within 24;
   nothing is picked when none is that close.
5. **Popup**: a card next to the star with the name, the designation, the
   constellation, magnitude, spectral type with its colour, the distance in
   light years when the parallax is at least 0.010 arcseconds (rounded to
   two significant digits and marked as approximate), and a link to the
   Wikipedia article in the page language through
   `https://www.wikidata.org/wiki/Special:GoToLinkedPage/<lang>wiki/<item>`,
   which falls back to the Wikidata item when no article exists. All of this
   is offline.
6. **Live summary**: the setting `wiki` (`off` by default) lets the card
   fetch the article summary and its thumbnail from the Wikipedia REST API
   of the page language on the click, and only then: first the article
   title from the star's Wikidata item, then the summary. The fetches send
   the item and the title only, never the place. The card shows the
   thumbnail only when it is a Wikimedia Commons file, whose file page names
   a free licence; a language-local upload can be non-free and is left out.
   The picture credit names the author and licence that the page language's
   API returns for the file (amended 2026-12-07); without a licence the
   picture is left out.
   A page that sets `wiki="on"` itself needs its own legal basis or consent
   for the transfer to the US Wikimedia hosts. Core needs a CSP entry
   (`connect-src` for `www.wikidata.org` and `*.wikipedia.org`, `img-src`
   for `upload.wikimedia.org` and `thumb.wikimedia.org`) for pages that
   allow it; that entry ships as a patch to the core owner, not in this
   repository. Rejected: an always-on
   fetch, because it calls out on every click without consent; summaries and
   pictures bundled at build time, because of picture licences and size.
7. **Text**: every new UI string goes through the role's translation files
   like the panel strings of 001.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🗂️ A · Data"]
        A1["⭐ IAU, Bayer, facts, Wikidata"] --> A2{"🧪 Reproducible, unit green?"}
        A2 -- "🔴 no: fix" --> A1
    end
    A2 -- "🟢 yes" --> B1
    subgraph B["🏷️ B · Labels and click"]
        B1["✍️ never, click, always; hit test"] --> B2{"🧪 Unit + Playwright green?"}
        B2 -- "🔴 no: fix" --> B1
        B2 -- "🟢 yes" --> BF{"💬 Operator feedback on screenshots?"}
        BF -- "✏️ changes" --> B1
    end
    BF -- "👍 fits" --> C1
    subgraph C["🪪 C · Popup"]
        C1["📇 Card, link, opt-in summary"] --> C2{"🧪 Unit + Playwright green?"}
        C2 -- "🔴 no: fix" --> C1
        C2 -- "🟢 yes" --> CF{"💬 Operator feedback on screenshots?"}
        CF -- "✏️ changes" --> C1
    end
    CF -- "👍 fits" --> D1["🏁 Review, commit on OK, CSP patch to Core"]
```

## Acceptance Criteria

### Data

- [x] `tools/data.py` run twice writes a byte-identical `DATA` line.
- [x] The star of HR 2061 carries the name `Betelgeuse`, constellation
  `Ori`, a spectral type starting with `M` and the Wikidata item that the
  English article `Betelgeuse` links to (Q12124, compared with the article
  on 2026-12-23).
- [x] A catalogue star without an IAU name carries its Bayer or Flamsteed
  designation in Greek-letter form.
- [x] `NOTICE.md` names the IAU WGSN list, its URL and CC BY 4.0, and
  Wikidata (CC0).

### Labels

- [x] Without a `labels` setting no star name is painted.
- [x] `labels=always` paints `Sirius` next to Sirius when it is above the
  horizon, and no name for a star of magnitude 3.0.
- [x] `labels=click` paints no name until a star is clicked in explore mode.

### Popup

- [x] A click within 16 px of Sirius's drawn centre opens a card titled
  `Sirius`; a click 40 px away from every star opens none.
- [x] The card of Sirius shows its distance as about 8.6 light years, marked
  as approximate; Betelgeuse, whose catalogue parallax is 0.0066 arcseconds,
  shows no distance.
- [x] On a page with `lang="de"` the card links to
  `https://www.wikidata.org/wiki/Special:GoToLinkedPage/dewiki/<item>`.
- [x] With `wiki=off`, opening a card issues no network request.
- [x] With `wiki=on`, opening a card issues requests only to
  `www.wikidata.org`, the page language's `wikipedia.org`,
  `upload.wikimedia.org` and `thumb.wikimedia.org`, and no request carries a
  latitude or longitude.
- [x] With `wiki=on`, the summary and the picture of the card are asked
  without a cookie and without a referrer, in all three browsers.
- [x] With `labels=never` and explore never started, no `names.js` request
  is made.
- [x] The card is reachable and closable by keyboard and has an accessible
  name.

### Tests

- Unit: `tests/names.test.mjs` covers the Bayer formatting, the nearest-star
  hit test with its 16 and 24 px radii, the distance rounding and the link
  building per language.
- Integration: `tools/data.py` output checked against the pinned sources by
  the reproducibility criterion above.
- E2E: the role's `playwright.spec.js` checks each label mode, opens and
  closes the card by pointer and keyboard, asserts no request with `wiki=off`
  and stubs the Wikipedia responses for `wiki=on`.
