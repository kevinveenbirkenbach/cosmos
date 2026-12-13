# Embedding

## Load

Infinito.Nexus apps load the library same-origin from the CDN path every vhost serves, so no Content Security Policy changes:

```html
<script type="module"
        src="/_infinito/cdn/roles/web-app-cst-cosmos/latest/js/cosmos.js?v=<version>"
        data-cosmos='{"zone": "Europe/Berlin", "cookieDomain": "example.org"}'></script>
```

- The script tag goes into `<head>`; never put `<cosmos-sky>` there, the module mounts it into `<body>` itself and mounts it again after a page replaces its body.
- `?v=` busts the cache of `cosmos.js` after a release. Inside the library, the role stamps every import with `?v=` and the content hash of the whole library, so a cached old module never meets a new one.
- `data-cosmos` keys, all optional:
  - `zone`: the IANA timezone of the deployment (core passes `HOST_TIMEZONE`); its place is the deployment default, used only when the browser's timezone hides the place (`UTC`, `Etc/*`, as Tor Browser reports).
  - `latitude`, `longitude`: exact coordinates for that default; they win over `zone`.
  - `cookieDomain`: the parent domain all apps share, so switching cosmos off once holds everywhere; without it the setting holds for this host only.
  - `hotkey`: replaces `alt+shift+c`, for example `ctrl+alt+k`.
  - `mode`: the app's default mode (`full`, `colors`, `off`), for example `colors` for an app whose own surfaces cover the sky; the visitor's choice still wins.
  - `precision`: how precisely `window.cosmos.settings` publishes the place (see Menus), passed on as the `precision` attribute of the sky.

Other pages load the public build, which every origin may fetch, and place the elements themselves:

```html
<script type="module" src="https://cosmos.infinito.nexus/js/cosmos.js"></script>
<cosmos-sky></cosmos-sky>
```

## Elements

| Element | Attributes |
| --- | --- |
| `<cosmos-sky>` | `latitude`, `longitude` (pin the place), `time` (an ISO instant that freezes the sky), `mode` (`full`, `colors`, `off`; the user's choice wins), `hotkey`, `explore-hotkey` (replaces `alt+shift+x`), `horizon` (`on`, `off`; the user's choice wins), `labels` (`never`, `click`, `always`; the user's choice wins), `wiki` (`on`, `off`; the user's choice wins), `tiles` (base URL of a tile service, see Regional horizon), `skyline`, `map` (`on`, `off`; the user's choice wins), `precision` (`0.1`, `0.01`, `exact`, `no-gps`; see Menus), `cookie-domain`, `azimuth`, `altitude`, `fov` (steer the view in degrees; while `azimuth` is set they win over the default view and the phone), `sky-top`, `sky-bottom` (`#rrggbb`, both set: custom sky colors, stars and stage still follow the sun) |
| `<cosmos-globe>` | `size` in px, at most 48; a menu icon that opens the settings |

Inside a frame, such as an app opened in the dashboard, the sky runs `colors` only and draws nothing.

## Properties

Set on `:root`, updated at least once a minute; the three colors are registered with `@property`, so they transition:

| Property | Value |
| --- | --- |
| `--cosmos-sky-top`, `--cosmos-sky-bottom` | The two gradient colors of the sky |
| `--cosmos-text` | Text color with at least 4.5:1 against `--cosmos-sky-top`, and against `--cosmos-sky-bottom` too while `data-cosmos-legible` is `all` |
| `--cosmos-scheme` | `light` or `dark`, matching `--cosmos-text` |
| `--cosmos-stage` | `night`, `astronomical`, `nautical`, `civil`, `golden` or `day` |
| `--cosmos-sun-altitude` | The sun altitude in degrees |

`<html>` also carries `data-cosmos-mode`, `data-cosmos-stage`, `data-cosmos-scheme` and `data-cosmos-legible`. `data-cosmos-legible` is `all` while one text color holds 4.5:1 against both gradient colors, and `top` around sunrise and sunset (sun altitude between about -2° and +4.5°), when a bright horizon under a dark upper sky leaves no such color: text that reaches the lower part of the page then needs its own surface, for example under `html[data-cosmos-legible="top"]`. Cosmos never writes `--design-*`, `color-scheme` or `data-design-theme`.

## Showing the sky behind an app

`<cosmos-sky>` is a fixed layer at `z-index: -1`. A page background does not reliably hide it: CSS paints the `html` background, and the `body` background when `html` has none, on the canvas beneath every layer. So cosmos checks the page itself and draws stars only while both `html` and `body` have a transparent background color and no background image; otherwise it keeps to the colors, sets `data-covered` on itself and says so in its panel. An app opts in by clearing both while cosmos runs:

```css
html[data-cosmos-mode="full"],
html[data-cosmos-mode="full"] body {
  background: transparent;
}
```

Cosmos checks on every `refresh()`, at the latest once a minute; an app that clears its background later calls `window.cosmos.refresh()` at once.

## Menus

- Any element with `data-cosmos-open` opens the settings on click.
- `<cosmos-globe>` opens them on click, Enter or Space.
- `window.cosmos.open()`, `close()`, `toggle()`, `refresh()`, `explore()`, `leave()`; `window.cosmos.settings` reads `{mode, orientation, horizon, labels, wiki, skyline, map, planets, paths, span, daystars, constellations, place, latitude, longitude, open, explore}` and takes `{mode, orientation, horizon, labels, wiki, skyline, map, planets, paths, span, daystars, constellations}`.
- `place` names where the place of the sky comes from: `attribute`, `gps`, `timezone`, `default` or `none`. `latitude` and `longitude` are that place, rounded as `precision` sets; both are `null`, never `0, 0`, while the published place is unknown, so a reader falls back to its own default.
- `precision` is a page or deployment setting, never a visitor choice in the panel or the cookie: `0.1` (default, about 11 km, for every source), `0.01` (about 1 km, as cosmos keeps a GPS place), `exact` (each source as precise as it comes: page coordinates exactly, GPS at 0.01°) or `no-gps` (a GPS place publishes the place cosmos would use without GPS, the timezone place, else the deployment default, while `place` stays `gps`; other places at 0.1°). Any other value reads as `0.1`. Cosmos sends the coordinates nowhere, they are only readable by the page's scripts. Already the default `0.1` gives every script of the page the visitor's GPS place to about 11 km; `no-gps` keeps it out of `window.cosmos.settings` and the event, yet the GPS place cosmos keeps at 0.01° in the `localStorage` key `cosmos-place` stays readable by every script of the same origin, whatever `precision` says. A finer value than `0.1` publishes a more precise place of the visitor to every script of the page, which the deployment that sets it answers for, and a script that sends the place to a server needs its own legal basis.
- `cosmos:open`, `cosmos:close` and `cosmos:change` fire on `document` with the settings as `detail`. `cosmos:change` fires on a settings write, entering and leaving explore, a new stage, a located or forgotten GPS place, and a `latitude` or `longitude` change that moves the published coordinates to another cell.
- A page opened with `#cosmos` shows the settings, with `#cosmos-explore` the explore mode.

## Explore

Explore brings the sky in front of the page: the page fades out and takes no click until `Esc`, the close button or `window.cosmos.leave()`. Drag or the arrow keys turn the view, the wheel, a pinch or `+`/`-` zoom between 20 and 180 degrees. With the horizon `off` the ground disappears, everything below it shows dimmed and the view turns down to the nadir. Without explore the sky stays behind the page and never takes the pointer.

## Star names

`labels` sets how stars are named: `never` (default) writes no name, `click` names the star picked in explore mode, `always` writes the IAU name of every visible star of magnitude 2.5 or brighter. A click or tap in explore mode picks the star drawn nearest to the pointer, within 16 CSS pixels for a mouse and 24 for a touch; `Enter` on the sky picks the star nearest to the centre. The pick opens a card with the name, designation, constellation, magnitude, spectral type and, for a parallax of at least 0.010 arcseconds, the approximate distance, plus a link to the Wikipedia article in the page language (`<html lang>`). `Esc` closes the card first, then leaves explore.

The names and facts ship as `upstream/names.js` next to `cosmos.js`, loaded only once labels are `always` or explore starts. All of it works offline. With `wiki` `on` (default `off`) the card also fetches the article summary at click time from `www.wikidata.org` and `<lang>.wikipedia.org`, and its picture from `upload.wikimedia.org` or `thumb.wikimedia.org` when the picture is a Wikimedia Commons file whose licence `<lang>.wikipedia.org` names, credited with that author and licence, without cookies, referrer or place; like every request, these reach the Wikimedia hosts in the United States from the visitor's IP address. A page that sets `wiki="on"` itself, instead of leaving the switch to the visitor, needs its own legal basis or the visitor's consent for that transfer. A page that allows this needs those hosts in its Content Security Policy: `connect-src https://www.wikidata.org https://*.wikipedia.org` and `img-src https://upload.wikimedia.org https://thumb.wikimedia.org`.

## Sky layers

Five settings of the `cosmos` cookie, all off by default, so a visitor who changes nothing sees the sky as before; the panel offers them in the rows Sky and Paths while the mode is `full`:

- `planets` (`on`, `off`): Mercury, Venus, Mars, Jupiter and Saturn as dots sized and dimmed by their magnitude, from the JPL approximate Keplerian elements (Standish, valid 1800 to 2050), with their symbol beside them while `labels` is `always`. In explore mode a click near a planet opens its card with magnitude, rising and setting and a switch for its own path.
- `paths`: the bodies whose path is drawn, any of `sun`, `moon`, `stars`, `mercury`, `venus`, `mars`, `jupiter`, `saturn`; `settings` takes them as an array, the cookie stores them joined by `.`. A planet whose path is on is drawn even with `planets` `off`. `stars` draws the daily circle of every star of magnitude 2.0 or brighter and of the star whose card is open.
- `span` (`day`, `long`): `day` draws today's path from rising to setting with a mark on every hour, solid before now and dashed after now; `long` draws the path among the stars, the sun over a year (the ecliptic), the moon over a month and a planet over the 13 months around now. Stars always draw their daily circle.
- `daystars` (`on`, `off`): stars, planets and constellation lines stay visible while the sun is up, at a reduced opacity with an outline of at least 3:1 against the sky behind them, the lines in a colour of at least 3:1; the night sky stays as it is.
- `constellations` (`on`, `off`): the stick figures of all 88 IAU constellations, thinner and dimmer than the stars, with their IAU Latin names at the figure's centre wherever no star name or planet symbol stands; the 12 zodiac figures in a highlight colour and the ecliptic as a thin line in the sun's colour. Figure stars fainter than the catalogue are drawn as small dots only while the layer is on. The figures are Stellarium's `western_SnT` (Krizak, Piskor) under CC BY-SA 2.0, shipped as `upstream/constellations.js` next to `cosmos.js` and loaded from there once the layer is switched on; the panel's source line names them while the layer is on, and a site that vendors cosmos carries the share-alike duty for that one file.

With the horizon `on` nothing of a layer is drawn below the horizon; with it `off` paths and figure lines continue dotted and dimmed below it. The layers send no request beyond loading `upstream/constellations.js` from the library's own origin and store nothing beyond the `cosmos` cookie.

## Regional horizon

`tiles` names the base URL of a tile service that answers `/elevation/{z}/{x}/{y}.png` (Terrarium elevation) and `/map/{z}/{x}/{y}.png` (raster map), normally the same-origin cache of the `web-app-cst-horizon` role of [horizon](https://github.com/kevinveenbirkenbach/horizon); a `data-cosmos` script passes it as `"tiles"`. Without `tiles` the panel offers no landscape switch and no page calls any tile server. With it, two independent switches act while the horizon is `on`, both `off` by default: `skyline` raises the ground edge to the real hills and mountains within 25 km, and `map` lays the regional map on the ground, straight down being the place and the horizon its 25 km edge, north aligned with the sky's north; with the map on, the view turns down to the nadir. Only a switch turned on loads `upstream/horizon.js` and its tiles, at most 16 per layer; the skyline is kept per place in memory while the page is open, never on the visitor's device. While a layer is drawn, a corner line of the sky and the panel credit its source. A page whose CSP limits `connect-src` needs the tile service's origin in it. A tile service on another origin learns the place from the tile coordinates, together with the visitor's IP address; a page that points `tiles` there needs a legal basis or a processing agreement with that service.
