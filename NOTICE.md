# Notice

cosmos is released under the MIT licence (see `LICENSE`), except
`ansible/roles/web-app-cst-cosmos/files/javascript/upstream/constellations.js`,
which is under CC BY-SA 2.0 (see Constellation figures below). It embeds data
from the third-party sources below; its icons are its own. `tools/data.py`
regenerates the `DATA` line of
`ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js`, the star
facts of `names.js`, the figures of `constellations.js` and the fine land
mask of `land.js` next to it from them; it pins each download to a commit or a SHA-256.

## Regional horizon: horizon

- **Name**: horizon, `horizon.mjs`, served as `javascript/upstream/horizon.js`
- **Version**: the ref, commit and SHA-256 recorded in `tools/horizon.lock.json`
- **URL**: <https://github.com/kevinveenbirkenbach/horizon>
- **Licence**: MIT
- **Data**: none embedded. With `skyline` or `map` on, the browser fetches
  elevation and map tiles at run time from the page's own `tiles` service;
  the sky then shows the credits horizon returns: "© OpenStreetMap
  contributors" (<https://www.openstreetmap.org/copyright>) for the map and
  the Terrain Tiles sources
  (<https://github.com/tilezen/joerd/blob/master/docs/attribution.md>) for
  the skyline.

## Bright stars: Yale Bright Star Catalogue

- **Name**: The Bright Star Catalogue, 5th Revised Ed. (Preliminary Version),
  Hoffleit D., Warren Jr W.H., Astronomical Data Center, NSSDC/ADC (1991),
  CDS catalogue V/50; JSON conversion `bsc5-orig.json` by Bretton Wade.
- **Version**: `brettonw/YaleBrightStarCatalog` commit
  `abffb3b7223ae37e879b0a3ff5b49ad06aed5576`, file `bsc5-orig.json`
  (SHA-256 `28cb835cbd2d72ced9ef9d20d9b5d92f05f649dfd39a509b1cf82dbd3c5f2fb9`).
- **URL**: <https://github.com/brettonw/YaleBrightStarCatalog>
- **Licence**: MIT
- **Licence URL**:
  <https://github.com/brettonw/YaleBrightStarCatalog/blob/abffb3b7223ae37e879b0a3ff5b49ad06aed5576/LICENSE>
- **Upstream terms**: the catalogue's own ReadMe (V/50, shipped as
  `bsc5.readme.txt` in the same commit) states no copyright. HEASARC, which
  distributes the catalogue for NASA, states: "HEASARC materials are all
  available freely for your use."
  (<https://heasarc.gsfc.nasa.gov/docs/heasarc/data_policy.html>)
- **Extracted**: `DATA.stars`: the J2000 right ascension and
  declination (fields `RAh` to `DEs`, in degrees, rounded to 0.01) and `Vmag`
  (rounded to 0.1) of the 902 entries with `Vmag` <= 4.50, brightest first.
  890 of them are Johnson V; 12 carry the original HR magnitude
  (`n_Vmag` = `H`). Left out: the Mira R Hor (HR 868) and the recurrent nova
  T CrB (HR 5958), which the catalogue lists at their peak brightness.

```text
MIT License

Copyright (c) 2016 Bretton Wade

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Star names: IAU Working Group on Star Names

- **Name**: IAU Catalog of Star Names (IAU-CSN), IAU Division C Working
  Group on Star Names (WGSN), list maintained by E. Mamajek.
- **Version**: file `IAU-CSN.txt`
  (SHA-256 `84fac0c90f1b19abc491c2793469e0caa7b003ad1bc93a790ca41147010d0eb0`).
- **URL**: <https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt>,
  <https://www.iau.org/WG280/WG280/Home.aspx>
- **Licence**: CC BY 4.0
- **Licence URL**: <https://creativecommons.org/licenses/by/4.0/>
- **Extracted**: the first column of `names.js`: the proper name of each
  catalogue star the list names by its HR number. The Bayer and Flamsteed
  designations, constellations, spectral types, B-V indices and parallaxes
  come from the Yale Bright Star Catalogue above.

## Star articles: Wikidata

- **Name**: Wikidata items of the catalogue stars, found by their `HR <n>`
  catalogue code (property P528), the item with the most Wikipedia articles
  among each star and the system it belongs to.
- **Version**: query result committed as `tools/wikidata-hr.json`, written by
  `python3 -m tools.wikidata tools/wikidata-hr.json`.
- **URL**: <https://www.wikidata.org/>
- **Licence**: CC0 1.0
- **Licence URL**: <https://creativecommons.org/publicdomain/zero/1.0/>
- **Extracted**: the last column of `names.js`, the item id each star card
  links to. With the `wiki` setting on, the card loads the article summary
  and its picture from Wikipedia at click time; that text and picture keep
  their own licences shown on Wikipedia and are never stored.

## Constellation figures: Stellarium sky culture western_SnT

- **Name**: Western (Sky & Telescope) sky culture `western_SnT` of
  Stellarium: the constellation figures of _Sky & Telescope_ magazine, by Paul
  Krizak and Jonathan E. Piskor, reworked by the Stellarium Team.
- **Version**: `Stellarium/stellarium-skycultures` commit
  `2d80ce70984c14bba7da2d31a0f9b27e292861c9`, file `western_SnT/index.json`
  (SHA-256 `7c61c6f88f50b84e43e276c3f9f67422faec63f4a13ca8e60c22bfc3da064340`).
- **URL**: <https://github.com/Stellarium/stellarium-skycultures/tree/2d80ce70984c14bba7da2d31a0f9b27e292861c9/western_SnT>
- **Licence**: CC BY-SA 2.0, as stated in `western_SnT/description.md` of the
  same commit ("## License  CC BY-SA 2.0").
- **Licence URL**: <https://creativecommons.org/licenses/by-sa/2.0/>
- **Extracted**: `upstream/constellations.js`: per constellation its IAU
  abbreviation, its name as the sky culture gives it, a zodiac flag for the
  twelve constellations of the ecliptic and the figure's polylines, without
  the culture's thin and bold style marks. Each vertex is the figure's
  Hipparcos star, resolved through the Wikidata mapping below to its Yale Bright
  Star Catalogue entry (see above), whose J2000 right ascension and
  declination (degrees, rounded to 0.01) and `Vmag` (rounded to 0.1) it
  carries. **This one file is under CC BY-SA 2.0**, not MIT: whoever
  redistributes it, for example by vendoring cosmos, keeps it under CC BY-SA
  2.0 with this attribution.

## Figure stars: Wikidata

- **Name**: Wikidata items carrying the `HIP <n>` catalogue code (property
  P528) of each figure star, with their `HR <n>` codes, the `HR <n>` codes of
  their components (P527) or of the system they belong to (P361), right
  ascension (P6257), declination (P6258) and apparent magnitude (P1215).
- **Version**: query `tools/hip.rq`, result committed as `tools/hip.json`,
  written by `python3 -m tools.hip tools/hip.json`.
- **URL**: <https://www.wikidata.org/>
- **Licence**: CC0 1.0: "All data in Wikidata has a CC0 license."
  (<https://www.wikidata.org/wiki/Wikidata:Licensing>)
- **Licence URL**: <https://creativecommons.org/publicdomain/zero/1.0/>
- **Extracted**: the HR number of every figure star: its own, else the
  brightest catalogue entry among its components or its system. A star with
  neither would take its Wikidata position and V magnitude; at the pinned
  versions every figure star has an HR number.

## Planet positions: JPL approximate Keplerian elements

- **Name**: Keplerian elements for approximate positions of the major
  planets (table 1, valid 1800 AD to 2050 AD), E. M. Standish, Solar System
  Dynamics Group, Jet Propulsion Laboratory, California Institute of
  Technology.
- **URL**: <https://ssd.jpl.nasa.gov/planets/approx_pos.html>
- **Licence**: a work of the United States government, not subject to
  copyright in the United States.
- **Used**: `astro/planets.js` computes the positions of Mercury, Venus, Mars,
  Jupiter and Saturn from these elements and their rates per century.
- **Test reference**: the positions of the same five planets from JPL
  Horizons (<https://ssd.jpl.nasa.gov/api/horizons.api>) for 2026-12-12
  00:00 UTC, committed as `tests/fixtures/horizons-2026-12-12.json`. The unit
  tests compare the computed positions with them; nothing of Horizons ships
  in the library.

## Land mask: Natural Earth

- **Name**: Natural Earth 1:110m physical vectors, Land (`ne_110m_land`)
- **Version**: `nvkelso/natural-earth-vector` commit
  `ca96624a56bd078437bca8184e78163e5039ad19` (`VERSION` file: `5.2.0-pre`),
  file `geojson/ne_110m_land.geojson`
  (SHA-256 `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`).
- **URL**: <https://www.naturalearthdata.com/>,
  <https://github.com/nvkelso/natural-earth-vector>
- **Licence**: public domain: "All versions of Natural Earth raster + vector
  map data found on this website are in the public domain."
- **Licence URL**: <https://www.naturalearthdata.com/about/terms-of-use/>
  (repeated in `LICENSE.md` of the same commit)
- **Extracted**: `DATA.land`: a 180 x 90 equirectangular land
  mask of 2 degree pixels (row 0 covers 90N to 88N, column 0 covers 180W to
  178W), each pixel centre tested even-odd against every polygon ring, packed
  MSB-first and row-major, base64-encoded; and `LAND` of `upstream/land.js`,
  the same test on a 360 x 180 mask of 1 degree cells (row 0 covers 90N to
  89N, column 0 covers 180W to 179W), which large globes load on demand. Made
  with Natural Earth.

## Time zones: IANA tz database

- **Name**: IANA Time Zone Database (tzdata)
- **Version**: 2026e, as installed in `/usr/share/zoneinfo` (`zone.tab`,
  `zone1970.tab`, `tzdata.zi`)
- **URL**: <https://www.iana.org/time-zones>, <https://github.com/eggert/tz>
- **Licence**: public domain: "Unless specified below, all files in the tz
  code and data (including this LICENSE file) are in the public domain."
  (`tzdata.zi` itself: "This zic input file is in the public domain.")
- **Licence URL**: <https://github.com/eggert/tz/blob/2026e/LICENSE>
- **Extracted**: `DATA.zones`: the ISO 6709 coordinates of
  every zone in `zone1970.tab` and `zone.tab`, rounded to 0.1 degree, plus
  every `L` link alias of `tzdata.zi` resolved transitively to a name with
  coordinates. Names without coordinates (`UTC`, `GMT`, `Etc/*`, `Factory`,
  `CST6CDT`, `EST5EDT`, `MST7MDT`, `PST8PDT`) are left out.
