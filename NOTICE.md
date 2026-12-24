# Notice

```text
 In a galaxy not far away, in our own time, on our home planet Earth...

                              Episode MIT
                            THE BORROWED SKY

                The night sky is fully booked. Some nine
                hundred stars, counted at YALE by Dorrit
                HOFFLEIT and Wayne WARREN and described
               for everyone by volunteers, have agreed to
                appear as themselves. The INTERNATIONAL
               ASTRONOMICAL UNION, armed with the list of
             Eric MAMAJEK, insists on calling each of them
                          by its proper name.

              Joining the dots has been entrusted to SKY &
            TELESCOPE, Paul KRIZAK, Jonathan PISKOR and the
              STELLARIUM team, who find their stars by the
               numbers of ESA's HIPPARCOS mission and the
             volunteers of WIKIDATA. The planets keep their
          appointments thanks to Myles STANDISH at JPL, while
           sun and moon run on the arithmetic of Jean MEEUS.

         Meanwhile, on the home planet, NATURAL EARTH has drawn
        the coasts, NASA's BLACK MARBLE has lit the cities, and
        the keepers of the TZ DATABASE have settled what time it
      is. MAPZEN and eleven surveys from the Arctic to New Zealand
      raised the hills, OPENSTREETMAP mapped the ground, WIKIPEDIA
     supplied the small print. Kevin VEEN-BIRKENBACH, who only did
     the wiring, now faces the most dangerous mission in software:
                        giving proper credit...
```

Everything below this line is meant literally.

cosmos, by Kevin Veen-Birkenbach, is released under the MIT licence (see
`LICENSE`). That licence does not cover the data cosmos embeds from the
third-party sources below: each stays under the terms its section names, and
where none are known the section says so.
`ansible/roles/web-app-cst-cosmos/files/javascript/upstream/constellations.js`
is under CC BY-SA 2.0 (see Constellation figures below). The icons of cosmos
are its own. From these sources `tools/data.py` regenerates the `DATA` line of
`ansible/roles/web-app-cst-cosmos/files/javascript/upstream/data.js`, the star
facts of `names.js`, the figures of `constellations.js`, the fine land mask of
`land.js` and the city lights of `lights.js` next to it; it pins each download
to a commit or a SHA-256.

`tools/credits/sources.json` is the only place a credit is written by hand.
`python3 -m tools.credits` writes this file, `upstream/credits.js` and the
`LICENCE` line of `upstream/constellations.js` from it and prints the URL and
SHA-256 of each pinned download from the tool that pins it;
`python3 -m tools.credits --check` writes nothing and fails when one of them
is out of date or when a pin or a generated module has no credit.

The fanfare of the credits roll is an original composition for cosmos,
synthesized in the browser; it embeds no recording.

## Library: cosmos

- **Name**: cosmos
- **People**: Kevin Veen-Birkenbach
- **URL**: <https://github.com/kevinveenbirkenbach/cosmos>
- **Licence**: MIT
- **Licence URL**:
  <https://github.com/kevinveenbirkenbach/cosmos/blob/main/LICENSE>

## Bright stars: Wikidata

- **Name**: Wikidata
- **People**: Wikidata contributors
- **URL**: <https://www.wikidata.org/>
- **Licence**: CC0 1.0
- **Licence URL**: <https://creativecommons.org/publicdomain/zero/1.0/>
- **Licence terms**: "All data in Wikidata has a CC0 license."
  (<https://www.wikidata.org/wiki/Wikidata:Licensing>)
- **Version**: queries `tools/queries/bright.rq` and `tools/queries/stars.rq`,
  result committed as `tools/stars/stars.json`, written by
  `python3 -m tools.stars tools/stars/stars.json`.
- **Extracted**: every star down to V magnitude 4.5 with an `HR <n>` catalogue
  code (property P528): J2000 right ascension (P6257) and declination (P6258),
  V magnitude (P1215), spectral type (P215), parallax (P2214, first the one
  Wikidata cites from F. van Leeuwen, Validation of the new Hipparcos
  reduction, 2007), constellation (P59) and its Bayer or Flamsteed designation
  (P528). `DATA.stars` holds the position rounded to 0.01 degrees and the
  magnitude rounded to 0.1, brightest first; `names.js` holds the rest.
- **Origin**: for most of these values Wikidata names SIMBAD as its source,
  the astronomical database of the CDS, Strasbourg
  (<https://simbad.cds.unistra.fr/>), which collects them from publications.
  SIMBAD itself is under the Open Database License, and for the reduction of
  2007 no licence was found; cosmos takes the values from Wikidata under CC0
  and reads these few stars as an insubstantial part of both. That is the
  project's own reading, explained in decision 7 of
  `docs/requirements/layers/017-free-star-catalogue.md`.
- **Added by hand**: `tools/stars/exceptions.json` holds what Wikidata lacks:
  single magnitudes, each with its source (a publication, SIMBAD, the AAVSO
  Variable Star Index, the General Catalogue of Variable Stars or the Wikidata
  items of a close pair) and nine designations. It gives the spectral type of
  the brighter star of twelve pairs, where Wikidata ranks that of the fainter
  one higher, and names the novae, supernovae, variables at their peak, the
  star cluster and the companion of Gamma Virginis cosmos leaves out.

## Star names: IAU Catalog of Star Names

- **Name**: IAU Catalog of Star Names (IAU-CSN), IAU Division C Working Group
  on Star Names (WGSN), list maintained by E. Mamajek.
- **People**: IAU Working Group on Star Names, list kept by Eric Mamajek
- **Pinned file**: <https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt>
  (SHA-256 `84fac0c90f1b19abc491c2793469e0caa7b003ad1bc93a790ca41147010d0eb0`)
- **URL**: <https://exopla.net/star-names/modern-iau-star-names/>
- **Licence**: CC BY 4.0
- **Licence URL**: <https://creativecommons.org/licenses/by/4.0/>
- **Licence terms**: the list states: "All IAU-produced products (Images,
  Videos, Texts) are released under Creative Commons Attribution"; the IAU
  names version 4.0 for its website
  (<https://www.iau.org/IAU/Iau/Copyright.aspx>). The working group adds that
  the names themselves "belong to the public domain and are not owned by
  anybody (neither the IAU nor WGSN)"
  (<https://exopla.net/star-names/modern-iau-star-names/>, read on
  2026-12-23).
- **Extracted**: the first column of `names.js`: the proper name of each
  catalogue star the list names by its HR number. The designations,
  constellations, spectral types and parallaxes come from Wikidata, see Bright
  stars above.

## Constellation figures: Stellarium sky culture western_SnT

- **Name**: Western (Sky & Telescope) sky culture `western_SnT` of Stellarium:
  the constellation figures of _Sky & Telescope_ magazine, by Paul Krizak and
  Jonathan E. Piskor, reworked by the Stellarium Team.
- **People**: Sky & Telescope, Paul Krizak, Jonathan E. Piskor, Stellarium
  Team
- **Pinned file**:
  <https://raw.githubusercontent.com/Stellarium/stellarium-skycultures/2d80ce70984c14bba7da2d31a0f9b27e292861c9/western_SnT/index.json>
  (SHA-256 `7c61c6f88f50b84e43e276c3f9f67422faec63f4a13ca8e60c22bfc3da064340`)
- **URL**:
  <https://github.com/Stellarium/stellarium-skycultures/tree/2d80ce70984c14bba7da2d31a0f9b27e292861c9/western_SnT>
- **Licence**: CC BY-SA 2.0
- **Licence URL**: <https://creativecommons.org/licenses/by-sa/2.0/>
- **Licence terms**: as stated in `western_SnT/description.md` of the same
  commit ("## License  CC BY-SA 2.0").
- **Extracted**: `upstream/constellations.js`: per constellation its IAU
  abbreviation, its name as the sky culture gives it, a zodiac flag for the
  twelve constellations of the ecliptic and the figure's polylines, without
  the culture's thin and bold style marks. Each vertex is the figure's
  Hipparcos star, resolved through the Wikidata mapping below to the star
  cosmos draws (see Bright stars above), else to its own Wikidata item, whose
  J2000 right ascension and declination (degrees, rounded to 0.01) and V
  magnitude (rounded to 0.1) it carries. **This one file is under CC BY-SA
  2.0**, not MIT: whoever redistributes it, for example by vendoring cosmos,
  keeps it under CC BY-SA 2.0 with this attribution.

## Star articles and figure stars: Wikidata

- **Name**: Wikidata
- **People**: Wikidata contributors
- **URL**: <https://www.wikidata.org/>
- **Licence**: CC0 1.0
- **Licence URL**: <https://creativecommons.org/publicdomain/zero/1.0/>
- **Licence terms**: "All data in Wikidata has a CC0 license."
  (<https://www.wikidata.org/wiki/Wikidata:Licensing>)
- **Star articles**: per star the Wikidata item with the most Wikipedia
  articles among the star's own items and the system it belongs to; it comes
  with the stars above.
- **Star articles extracted**: the last column of `names.js`, the item id each
  star card links to. With the `wiki` setting on, the card loads the article
  summary and its picture from Wikipedia at click time; that text and picture
  keep their own licences shown on Wikipedia and are never stored.
- **Figure stars**: Wikidata items carrying the `HIP <n>` catalogue code
  (property P528) of each figure star, with their `HR <n>` codes, the `HR <n>`
  codes of their components (P527) or of the system they belong to (P361),
  right ascension (P6257), declination (P6258) and apparent magnitude (P1215).
- **Figure stars version**: query `tools/queries/hip.rq`, result committed as
  `tools/hip/hip.json`, written by `python3 -m tools.hip tools/hip/hip.json`.
- **Figure stars extracted**: the HR number of every figure star cosmos draws:
  its own, else the brightest one among its components or its system; for the
  93 others the Wikidata position and V magnitude; cosmos counts them as taken
  from SIMBAD too, see Origin under Bright stars above.

## Planet positions: JPL approximate Keplerian elements

- **Name**: Keplerian elements for approximate positions of the major planets
  (table 1, valid 1800 AD to 2050 AD), from an article by E. M. Standish and
  J. G. Williams (1992), Solar System Dynamics Group, Jet Propulsion
  Laboratory, California Institute of Technology.
- **People**: E. Myles Standish, J. G. Williams, JPL Solar System Dynamics
- **URL**: <https://ssd.jpl.nasa.gov/planets/approx_pos.html>
- **Licence**: none stated; published by JPL with permission from the author
- **Upstream terms**: the page names no licence. It states: "This content is
  from an article written by E.M. Standish and J.G. Williams in 1992. It has
  been published here with permission from the author and reformatted for
  optimal web-based presentation." (read on 2026-12-23)
- **Used**: `astro/planets.js` computes the positions of Mercury, Venus, Mars,
  Jupiter and Saturn from these elements and their rates per century.
- **Test reference**: the positions of the same five planets from JPL Horizons
  (<https://ssd.jpl.nasa.gov/api/horizons.api>) for 2026-12-12 00:00 UTC,
  committed as `tests/fixtures/horizons-2026-12-12.json`. The unit tests
  compare the computed positions with them; nothing of Horizons ships in the
  library.
- **Brightness**: the curves for Mercury and for Venus close to the sun are
  the polynomials of A. Mallama and J. L. Hilton, Computing apparent planetary
  magnitudes for The Astronomical Almanac, Astronomy and Computing 25 (2018),
  <https://arxiv.org/abs/1808.01973>.
- **Test values**: `tests/fixtures/truth/` holds where the sun, the moon, the
  five planets and ten bright stars stand from 1900 to 2050, computed with
  Skyfield 1.55 (MIT, Brandon Rhodes, <https://rhodesmill.org/skyfield/>) from
  the JPL ephemeris DE421 (W. M. Folkner, J. G. Williams, D. H. Boggs, 2009,
  <https://ipnpr.jpl.nasa.gov/progress_report/42-178/178C.pdf>; no licence
  stated), taken from skyfield-data 7.0.0 (Bruno Bord, whose code is MIT). The
  stars were computed from their places in PyEphem 4.2.1 (MIT, Brandon Rhodes,
  <https://rhodesmill.org/pyephem/>), which come from the Hipparcos catalogue
  of ESA. Only the computed numbers are in the repository, not the data they
  come from, and none of them ships in the library.

## Land: Natural Earth 1:110m land

- **Name**: Natural Earth 1:110m physical vectors, Land (`ne_110m_land`)
- **People**: Nathaniel Vaughn Kelso, Tom Patterson and the Natural Earth
  contributors
- **Pinned file**:
  <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_110m_land.geojson>
  (SHA-256 `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`)
- **URL**: <https://www.naturalearthdata.com/>
- **Licence**: public domain
- **Licence URL**: <https://www.naturalearthdata.com/about/terms-of-use/>
- **Repository**: <https://github.com/nvkelso/natural-earth-vector>, `VERSION`
  file of the pinned commit: `5.2.0-pre`
- **Licence terms**: "All versions of Natural Earth raster + vector map data
  found on this website are in the public domain." (repeated in `LICENSE.md`
  of the same commit)
- **Extracted**: `DATA.land`: a 180 x 90 equirectangular land mask of 2 degree
  pixels (row 0 covers 90N to 88N, column 0 covers 180W to 178W), each pixel
  centre tested even-odd against every polygon ring, packed MSB-first and
  row-major, base64-encoded; and `LAND` of `upstream/land.js`, the same test
  on a 360 x 180 mask of 1 degree cells (row 0 covers 90N to 89N, column 0
  covers 180W to 179W), which large globes load on demand. Made with Natural
  Earth.

## City lights: NASA Black Marble

- **Name**: Earth at Night (Black Marble) 2016, grayscale global map of 0.1
  degree pixels (3600 x 1800), `BlackMarble_2016_01deg_gray.jpg`, by NASA
  Earth Observatory from Suomi NPP VIIRS night-light data.
- **People**: NASA Earth Observatory
- **Pinned file**:
  <https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg>
  (SHA-256 `4d2158f59123dadf0696a1cf8909c45018a1de8d0daab40da04122a5aa7f27c6`)
- **URL**:
  <https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/>
- **Licence**: generally not subject to copyright in the United States
- **Licence URL**: <https://www.nasa.gov/nasa-brand-center/images-and-media/>
- **Credit**: NASA Earth Observatory / Black Marble
- **Version**: the 2016 map, a JPEG of 365655 bytes, pinned as `LIGHTS_URL`
  and `LIGHTS_SHA256` in `tools/lights/__main__.py`; the decoded grid is
  committed as `tools/lights/lights.json`, written by
  `python3 -m tools.lights tools/lights/lights.json` with the Pillow version
  pinned in `tools/lights/requirements.txt`. The JPEG itself is not part of
  this repository.
- **Licence terms**: as NASA's Images and Media Usage Guidelines say
  (<https://www.nasa.gov/nasa-brand-center/images-and-media/>): "NASA content
  – images, audio, video, and media files used in the rendition of
  3-dimensional models, such as texture maps and polygon data in any format –
  generally are not subject to copyright in the United States." "NASA should
  be acknowledged as the source of the material. NASA occasionally uses
  copyright-protected material of third parties with permission on its
  website. Those images will be marked identified as copyright protected with
  the name of the copyright holder." "If the NASA material is to be used for
  commercial purposes, including advertisements, it must not explicitly or
  implicitly convey NASA’s endorsement of commercial goods or services." "The
  NASA Insignia, Logotype, identifiers, and imagery are not in the public
  domain." Operator reading 2026-12-16: this concerns NASA branding, not the
  science data. The maps page names no third-party copyright holder and gives
  "NASA Earth Observatory" as the creator. The "for non-commercial use" of
  that page's description concerns NASA's insignia, logos and branding, none
  of which cosmos uses; the operator decided this licence check on 2026-12-16
  (card a1a29490): use with this credit.
- **Checked**: 2026-12-16, against the copies of both pages saved on
  2026-12-15.
- **Extracted**: `LIGHTS` of `upstream/lights.js`: 360 x 180 cells of 1 degree
  (row 0 covers 90N to 89N, column 0 covers 180W to 179W), each the level
  `min(3, floor(4 * sqrt(m / 255)))` of the mean `m` of its 10 x 10 grey
  pixels, 2 bits per cell packed MSB-first and row-major, base64-encoded.
  Globes load it on demand and light their night side with it.

## Time zones: IANA Time Zone Database

- **Name**: IANA Time Zone Database (tzdata)
- **People**: Paul Eggert, Arthur David Olson and the tz contributors
- **URL**: <https://www.iana.org/time-zones>
- **Licence**: public domain
- **Licence URL**: <https://github.com/eggert/tz/blob/2026e/LICENSE>
- **Repository**: <https://github.com/eggert/tz>
- **Version**: 2026e, as installed in `/usr/share/zoneinfo` (`zone.tab`,
  `zone1970.tab`, `tzdata.zi`)
- **Licence terms**: "Unless specified below, all files in the tz code and
  data (including this LICENSE file) are in the public domain." (`tzdata.zi`
  itself: "This zic input file is in the public domain.")
- **Extracted**: `DATA.zones`: the ISO 6709 coordinates of every zone in
  `zone1970.tab` and `zone.tab`, rounded to 0.1 degree, plus every `L` link
  alias of `tzdata.zi` resolved transitively to a name with coordinates. Names
  without coordinates (`UTC`, `GMT`, `Etc/*`, `Factory`, `CST6CDT`, `EST5EDT`,
  `MST7MDT`, `PST8PDT`) are left out.

## Star cards: Wikipedia and Wikimedia Commons

- **Name**: Wikipedia and Wikimedia Commons
- **People**: the authors of each article, reached by the link to it, and of
  each picture, named on the card
- **URL**: <https://www.wikipedia.org/>
- **Licence**: CC BY-SA 4.0 for the text, per picture for pictures
- **Licence URL**: <https://creativecommons.org/licenses/by-sa/4.0/>

## Regional horizon: horizon

- **Name**: horizon, `horizon.mjs`, served as `javascript/upstream/horizon.js`
- **People**: Kevin Veen-Birkenbach
- **Pinned file**: <https://github.com/kevinveenbirkenbach/horizon>, ref
  `v0.2.0`, commit `7c3d5937a9fc24cb5f4252e6ccd3ae93c6bd6477` (SHA-256
  `a5e5b75960e85a64d799db2820701a5baf65f32e845dd2a48845446d81ea7ea2`),
  recorded in `tools/horizon.lock.json`
- **URL**: <https://github.com/kevinveenbirkenbach/horizon>
- **Licence**: MIT
- **Licence URL**:
  <https://github.com/kevinveenbirkenbach/horizon/blob/7c3d5937a9fc24cb5f4252e6ccd3ae93c6bd6477/LICENSE>
- **Data**: none embedded. With `skyline` or `map` on, the browser fetches
  elevation and map tiles at run time from the page's own `tiles` service; the
  Credits section of the panel then lists the credits horizon returns, Terrain
  and Map below.

## Terrain: Terrain Tiles

- **Name**: Terrain Tiles
- **People**: Mapzen, AWS Open Data and eleven providers, each named in its
  notice
- **URL**: <https://github.com/tilezen/joerd/blob/master/docs/attribution.md>
- **Licence**: one per provider, named in the notice file
- **Provider licences**, as the attribution page of Terrain Tiles names them:
  Australia: CC BY 4.0 (<https://creativecommons.org/licenses/by/4.0/>).
  Austria: CC BY 3.0 AT (<https://creativecommons.org/licenses/by/3.0/at/>).
  Canada: Open Government Licence – Canada
  (<https://open.canada.ca/en/open-government-licence-canada>). Mexico: INEGI,
  free use of information (<https://www.inegi.org.mx/inegi/terminos.html>).
  New Zealand: CC BY 3.0 NZ
  (<https://creativecommons.org/licenses/by/3.0/nz/>). Norway: CC BY 4.0
  (<https://creativecommons.org/licenses/by/4.0/>). United Kingdom: Open
  Government Licence v3.0
  (<https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/>).
  Europe: EU-DEM, attribution to Copernicus. ArcticDEM: use, distribution and
  change without permission. 3DEP, GMTED2010, ETOPO1 and SRTM: called public
  domain there, with two limits it quotes: ETOPO1 is "not subject to copyright
  protection within the United States", and for SRTM products distributed
  outside of the United States "copyright protection is asserted".
- **Changes**: Terrain Tiles merges the providers' data into one grid of
  tiles; horizon computes the skyline from those tiles. No provider endorses
  cosmos.
- **Notices**:
  - ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc.,
    imagery and funded under National Science Foundation awards 1043681,
    1559691, and 1542736
  - Australia terrain data © Commonwealth of Australia (Geoscience Australia)
    2017
  - Austria terrain data © offene Daten Österreichs – Digitales Geländemodell
    (DGM) Österreich
  - Canada terrain data contains information licensed under the Open
    Government Licence – Canada
  - Europe terrain data produced using Copernicus data and information funded
    by the European Union - EU-DEM layers
  - Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric
    Administration
  - Mexico terrain data source: INEGI, Continental relief, 2016
  - New Zealand terrain data Copyright 2011 Crown copyright (c) Land
    Information New Zealand and the New Zealand Government (All rights
    reserved)
  - Norway terrain data © Kartverket
  - United Kingdom terrain data © Environment Agency copyright and/or database
    right 2015. All rights reserved
  - United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain
    data courtesy of the U.S. Geological Survey.

## Map: © OpenStreetMap contributors

- **Name**: © OpenStreetMap contributors
- **People**: OpenStreetMap contributors
- **URL**: <https://www.openstreetmap.org/copyright>
- **Licence**: ODbL 1.0
- **Licence URL**: <https://opendatacommons.org/licenses/odbl/1-0/>
- **Attribution**: shown in the corner of the sky while the map is drawn,
  linked to <https://www.openstreetmap.org/copyright>, as the Attribution
  Guidelines of the OpenStreetMap Foundation
  (<https://osmfoundation.org/wiki/Licence/Attribution_Guidelines>) and its
  Tile Usage Policy (<https://operations.osmfoundation.org/policies/tiles/>)
  ask.

## With thanks

- Dorrit Hoffleit and Wayne H. Warren Jr.: The Bright Star Catalogue, whose HR
  numbers name the bright stars; no data of the catalogue ships
  (<https://en.wikipedia.org/wiki/Bright_Star_Catalogue>).
- ESA: The Hipparcos and Tycho Catalogues (ESA SP-1200, 1997), whose numbers
  identify the figure stars; no data of the catalogue ships
  (<https://www.cosmos.esa.int/web/hipparcos/catalogues>).
- Jean Meeus: Astronomical Algorithms, whose series for the sun, the moon, the
  sidereal time and the precession astro/astro.js computes
  (<https://en.wikipedia.org/wiki/Jean_Meeus>).
