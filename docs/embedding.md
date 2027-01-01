# Embedding

## Load

Put both lines into the `<body>` of any page; every origin may load this build:

```html
<script type="module" src="https://cosmos.infinito.nexus/js/cosmos.js"></script>
<cosmos-sky></cosmos-sky>
```

Then add the CSS under [Showing the sky behind an app](#showing-the-sky-behind-an-app): without it a page background hides the sky, and black text stays black at night. A Content Security Policy needs `script-src https://cosmos.infinito.nexus/js/`, nothing more; put the address into a `script-src` that is already there, a second one is ignored. The page runs whatever release that address serves; its host gets the visitor's IP address and the page's referrer, which needs a legal basis. A site that serves cosmos itself copies `LICENSE`, `NOTICE.md` and the items of [modules.json](../ansible/roles/web-app-cst-cosmos/files/modules.json), each `src` in `javascript/` beside it to its `dest`; for the globe alone both files and the items marked `"globe": true`.

Infinito.Nexus apps load the library same-origin from the CDN path every vhost serves, so no Content Security Policy changes:

```html
<script type="module"
        src="/_infinito/cdn/roles/web-app-cst-cosmos/latest/js/cosmos.js?v=<version>"
        data-cosmos='{"zone": "Europe/Berlin", "cookieDomain": "example.org"}'></script>
```

- This script tag goes into `<head>` without a `<cosmos-sky>`: because of `data-cosmos` the module mounts it into `<body>` itself, and again after a page replaces its body. A `<cosmos-sky>` already there stays, and `data-cosmos` is ignored.
- `?v=` busts the cache of `cosmos.js` after a release. Inside the library, the role stamps every import with `?v=` and the content hash of the whole library, so a cached old module never meets a new one.
- `data-cosmos` keys, all optional:
  - `zone`: the IANA timezone of the deployment (core passes `HOST_TIMEZONE`); its place is the deployment default, used only when the browser's timezone hides the place (`UTC`, `Etc/*`, as Tor Browser reports).
  - `latitude`, `longitude`: exact coordinates for that default; they win over `zone`.
  - `cookieDomain`: the parent domain all apps share, so switching cosmos off once holds everywhere; without it the setting holds for this host only.
  - `hotkey`: replaces `alt+shift+c`, for example `ctrl+alt+k`.
  - `mode`: the app's default mode (`full`, `colors`, `off`), for example `colors` for an app whose own surfaces cover the sky; the visitor's choice still wins.
  - `skyline`, `map`: `on` or `off`, the page's default for the two landscape switches; the visitor's choice still wins, and without `tiles` they do nothing.
  - `relief`: `1`, `1.5`, `2`, `2.5` or `3`, the page's default for the height of the hills; the visitor's choice still wins, any other value is left out.
  - `precision`: how precisely `window.cosmos.settings` publishes the place (see Menus), passed on as the `precision` attribute of the sky.

## Elements

| Element | Attributes |
| --- | --- |
| `<cosmos-sky>` | `latitude`, `longitude` (pin the place), `time` (an ISO instant that freezes the sky), `mode` (`full`, `colors`, `off`; the user's choice wins), `hotkey`, `explore-hotkey` (replaces `alt+shift+x`), `horizon` (`on`, `off`; the user's choice wins), `labels` (`never`, `click`, `always`; the user's choice wins), `wiki` (`on`, `off`; the user's choice wins), `tiles` (base URL of a tile service, see Regional horizon), `skyline`, `map` (`on`, `off`; the user's choice wins), `relief` (`1`, `1.5`, `2`, `2.5`, `3`; the user's choice wins; see Regional horizon), `precision` (`0.1`, `0.01`, `exact`, `no-gps`; see Menus), `cookie-domain`, `azimuth`, `altitude`, `fov` (steer the view in degrees; while `azimuth` is set they win over the default view and the phone), `sky-top`, `sky-bottom` (`#rrggbb`, both set: custom sky colors, stars and stage still follow the sun) |
| `<cosmos-globe>` | `size` (CSS pixels from 8 to 512, default 32; `text`: 1em, follows the font size; `fill`: the inline size of its box), `action` (`settings`, `explore`, `event`, `none`), `label` (replaces the accessible name), `center` (`place`, `sun`), `latitude`, `longitude` (centre the globe on that place), `time` (an ISO instant that freezes the globe); see Globe |

Inside a frame, such as an app opened in the dashboard, the sky runs `colors` only and draws nothing.

## Properties

Set on `:root`, updated at least once a minute; the three colors are registered with `@property`, so they transition:

| Property | Value |
| --- | --- |
| `--cosmos-sky-top`, `--cosmos-sky-bottom` | The two gradient colors of the sky |
| `--cosmos-text` | Text color with at least 4.5:1 against `--cosmos-sky-top` and the ground cosmos draws, and against `--cosmos-sky-bottom` too while `data-cosmos-legible` is `all` |
| `--cosmos-scheme` | `light` or `dark`, matching `--cosmos-text` |
| `--cosmos-stage` | `night`, `astronomical`, `nautical`, `civil`, `golden` or `day` |
| `--cosmos-sun-altitude` | The sun altitude in degrees |

`<html>` also carries `data-cosmos-mode`, `data-cosmos-stage`, `data-cosmos-scheme` and `data-cosmos-legible`. `data-cosmos-legible` is `all` while one text color holds 4.5:1 against both gradient colors, and `top` around sunrise and sunset (sun altitude between about -2° and +4.5°), when a bright horizon under a dark upper sky leaves no such color: text that reaches the lower part of the page then needs its own surface, for example under `html[data-cosmos-legible="top"]`. In the mode `off`, and once the sky has left the page, the marks for stage, scheme and legibility are gone and the three colors read black, whatever fallback `var()` names: use them under `html[data-cosmos-stage]`. Cosmos never writes `--design-*`, `color-scheme` or `data-design-theme`.

## Showing the sky behind an app

`<cosmos-sky>` is a fixed layer at `z-index: -1`. A page background does not reliably hide it: CSS paints the `html` background, and the `body` background when `html` has none, on the canvas beneath every layer. So cosmos checks the page itself and draws stars only while both `html` and `body` have a transparent background color and no background image; otherwise it keeps to the colors, sets `data-covered` on itself and says so in its panel. An app opts in by clearing both while cosmos runs; a box with its own background then needs its own text color, or it is white on white at night:

```css
@media screen {
  html[data-cosmos-mode="full"],
  html[data-cosmos-mode="full"] body {
    background: transparent;
    color: var(--cosmos-text);
  }
  html[data-cosmos-mode="full"] .sky-box { background: var(--cosmos-sky-top); }
}
@media print {
  cosmos-sky { display: none; }
}
```

The color suits the upper sky and the ground by day and by night. Links and other text with a color of their own need `color: inherit`. Text that scrolls over a sunset or the map stays readable in a `sky-box`, at every hour. Cosmos checks on every `refresh()`, at the latest once a minute; an app that clears its background later, or fades it out, calls `window.cosmos.refresh()` as soon as it is clear.

## Menus

- `Alt+Shift+C` opens and closes the settings, `Alt+Shift+X` enters and leaves the explore mode. Both go by the position of the key in every layout and rest while a text field has the focus.
- Any element with `data-cosmos-open` opens the settings on click; phones need one, best a `<button>`.
- `<cosmos-globe>` opens them on click, Enter or Space while a sky is on the page (see Globe).
- `window.cosmos.open()`, `close()`, `toggle()`, `refresh()`, `explore()`, `leave()`; `window.cosmos.settings` reads `{mode, orientation, horizon, labels, wiki, skyline, map, relief, planets, paths, span, daystars, constellations, place, latitude, longitude, open, explore}` and takes `{mode, orientation, horizon, labels, wiki, skyline, map, relief, planets, paths, span, daystars, constellations}`. The first `open()` and `explore()` fetch their files; both and `toggle()` return a promise, done once panel or controls stand. Without a sky on the page `settings` is `null` and the methods do nothing.
- The panel speaks English and mirrors itself under `dir="rtl"`. What the visitor or a page script sets stays for up to a year in the cookie `cosmos`, which comes with the first change and never holds a place; a sandboxed frame without cookies forgets it on reload. A GPS place is kept apart (see `precision`); with the permission already given, cosmos locates on load.
- `place` names where the place of the sky comes from: `attribute`, `gps`, `timezone`, `default` or `none`. `latitude` and `longitude` are that place, rounded as `precision` sets; both are `null`, never `0, 0`, while the published place is unknown, so a reader falls back to its own default.
- `precision` is a page or deployment setting, never a visitor choice in the panel or the cookie: `0.1` (default, about 11 km, for every source), `0.01` (about 1 km, as cosmos keeps a GPS place), `exact` (each source as precise as it comes: page coordinates exactly, GPS at 0.01°) or `no-gps` (a GPS place publishes the place cosmos would use without GPS, the timezone place, else the deployment default, while `place` stays `gps`; other places at 0.1°). Any other value reads as `0.1`. Cosmos sends the coordinates nowhere, apart from the tiles under Regional horizon. The default `0.1` gives every script of the page the visitor's GPS place to about 11 km; `no-gps` keeps it out of `window.cosmos.settings` and the event, yet the GPS place cosmos keeps at 0.01° in the `localStorage` key `cosmos-place` stays readable by every script of the same origin, whatever `precision` says. The panel's Forget button replaces it with `null` in every open tab; cosmos then locates only when the visitor asks. A finer value than `0.1` publishes a more precise place of the visitor to every script of the page, which the deployment that sets it answers for, and a script that sends the place to a server needs its own legal basis.
- `cosmos:open`, `cosmos:close` and `cosmos:change` fire on `document` with the settings as `detail`. `cosmos:change` fires on a settings write, entering and leaving explore, a new stage, a located or forgotten GPS place, and a `latitude` or `longitude` change that moves the published coordinates to another cell.
- A page opened with `#cosmos` shows the settings, with `#cosmos-explore` the explore mode.

## Globe

`<cosmos-globe>` draws the Earth as a ball seen from far away, north up, with its centre exactly in the middle of the disc. Day, the twilight bands of the sky's stages and night move across it in real time; a sun mark inside the rim points where the sun stands as seen from the centre, a smaller moon mark where the moon stands, a dot marks the point under the sun while it is on the visible half, and a ring marks the place in the middle (left out at 16 px and below). On load the globe turns once in 600 ms from the sun-following view to the place; under `prefers-reduced-motion: reduce` it starts there.

- **Centre**: the element's own `latitude` and `longitude`, both set, win; else the place the sky publishes as `latitude` and `longitude` of `window.cosmos.settings`, with the same `precision`, followed on `cosmos:change`; without a sky the place of the browser's timezone. `center="sun"`, an unknown place (both coordinates `null`) and a hidden timezone without a sky show the sun-following view instead: latitude 20°, 50° east of the point under the sun, without the ring. `center` is a page setting, never a visitor choice.
- **Size**: `size` takes CSS pixels from 8 to 512 (default 32), `text` (1em, sits on the text line like an icon) or `fill` (the inline size of its box); the custom property `--cosmos-globe-size` wins over the attribute. The canvas holds the rendered size times the device pixel ratio, at most 2, and at most 512 device pixels; beyond that CSS scales the picture. The globe writes no `style` attribute.
- **Action**: `action` is `settings` (default, opens the panel), `explore` (enters explore mode), `event` (fires `cosmos:globe` on the element, bubbling and composed, with the sky's settings as `detail`, `null` without a sky, and does nothing else) or `none` (decorative); any other value reads as `settings`. `settings` and `explore` need a sky on the page and act as `none` without one. An interactive globe is a button (`role="button"`, `tabindex="0"`) whose `title` and accessible name are `label`, else `Cosmos settings (<hotkey>)`, `Explore the sky: look around in every direction (<explore hotkey>)` or `Cosmos`; Enter and Space act like a click. A decorative globe carries `aria-hidden="true"` and no role, tab stop or name, so it fits inside a page's own button: `<button data-cosmos-open><cosmos-globe size="text" action="none">🌍</cosmos-globe> Sky</button>`. A `role` or `tabindex` the page sets itself stays.
- **Theming**: `--cosmos-globe-ring` (a colour, default `rgb(150 190 255 / 0.55)`) and `--cosmos-globe-ring-width` (a length, default `1px`) style the ring around the disc; the canvas is exposed as `::part(canvas)`.
- **Fallback**: a child such as 🌍 shows until the module has loaded and stays in the DOM afterwards. A page that wants no layout shift reserves the box with a rule of its own that matches its `size`, for `text`:

  ```css
  cosmos-globe:not(:defined) { display: inline-block; inline-size: 1em; block-size: 1em; overflow: hidden; vertical-align: -0.125em; }
  ```

- **Globe only**: `js/globe.js`, published next to `cosmos.js`, registers `<cosmos-globe>` and nothing else: no sky, no cookie, no hotkey, no `window.cosmos`. A page may load both entries, in either order.
- **On demand**: two files load once each from the library's own origin, never before a page holds a globe. The first globe that renders loads the 360 x 180 city lights `upstream/lights.js` and paints without waiting for them; a globe whose canvas exceeds 96 device pixels also loads the 360 x 180 land mask `upstream/land.js`, which smaller globes never load.
- **Privacy**: the globe never shows a place finer than the page already publishes, never asks for the position, never reads the stored GPS place and stores nothing.

## Explore

Explore brings the sky in front of the page: the page fades out and takes no click and, apart from elements that set their own `visibility`, no keyboard focus until `Esc`, the close button or `window.cosmos.leave()`. The page's shortcuts still run, and a dialog they open stays unseen: skip them while `window.cosmos?.settings?.explore` is `true`. Drag or the arrow keys turn the view, the wheel, a pinch or `+`/`-` zoom between 20 and 180 degrees. With the horizon `off` the ground disappears, everything below it shows dimmed and the view turns down to the nadir. Without explore the sky stays behind the page and never takes the pointer.

## Star names

`labels` sets how stars are named: `never` (default) writes no name, `click` names the star picked in explore mode, `always` writes the IAU name of every visible star of magnitude 2.5 or brighter. A click or tap in explore mode picks the star drawn nearest to the pointer, within 16 CSS pixels for a mouse and 24 for a touch; `Enter` on the sky picks the star nearest to the centre. The pick opens a card with the name, designation, constellation, magnitude, spectral type and, for a parallax of at least 0.010 arcseconds, the approximate distance, plus a link to the Wikipedia article in the page language (`<html lang>`). `Esc` closes the card first, then leaves explore.

The names and facts ship as `upstream/names.js` next to `cosmos.js`, loaded only once labels are `always` or explore starts. Once loaded, all of it works offline. With `wiki` `on` (default `off`) the card also fetches the article summary at click time from `www.wikidata.org` and `<lang>.wikipedia.org`, and its picture from `upload.wikimedia.org` or `thumb.wikimedia.org` when the picture is a Wikimedia Commons file whose licence `<lang>.wikipedia.org` names, credited with that author and licence, without cookies, referrer or place; their `Origin` header names the site, and they reach the Wikimedia hosts in the United States from the visitor's IP address. A page that sets `wiki="on"` itself, instead of leaving the switch to the visitor, needs its own legal basis or the visitor's consent for that transfer. A page that allows this needs those hosts in its Content Security Policy: `connect-src https://www.wikidata.org https://*.wikipedia.org` and `img-src https://upload.wikimedia.org https://thumb.wikimedia.org`.

## Sky layers

Five settings of the `cosmos` cookie, all off by default, so a visitor who changes nothing sees the sky as before; the panel offers them in the rows Sky and Paths while the mode is `full`:

- `planets` (`on`, `off`): Mercury, Venus, Mars, Jupiter and Saturn as dots sized and dimmed by their magnitude, from the JPL approximate Keplerian elements (Standish, valid 1800 to 2050), with their symbol beside them, where there is room, while `labels` is `always`. In explore mode a click near a planet opens its card with magnitude, rising and setting and a switch for its own path.
- `paths`: the bodies whose path is drawn, any of `sun`, `moon`, `stars`, `mercury`, `venus`, `mars`, `jupiter`, `saturn`; `settings` takes them as an array, the cookie stores them joined by `.`. A planet whose path is on is drawn even with `planets` `off`. `stars` draws the daily circle of every star of magnitude 2.0 or brighter and of the star whose card is open.
- `span` (`day`, `long`): `day` draws today's path from rising to setting with a mark on every hour, solid before now and dashed after now; `long` draws the path among the stars, the sun over a year (the ecliptic), the moon over a month and a planet over the 13 months around now. Stars always draw their daily circle.
- `daystars` (`on`, `off`): stars, planets and constellation lines stay visible while the sun is up, at a reduced opacity with an outline of at least 3:1 against the sky behind them, the lines in a colour of at least 3:1; the night sky stays as it is.
- `constellations` (`on`, `off`): the stick figures of all 88 IAU constellations, thinner and dimmer than the stars, with their IAU Latin names at the figure's centre wherever no star name or planet symbol stands; the 12 zodiac figures in a highlight colour and the ecliptic as a thin line in the sun's colour. Figure stars fainter than the catalogue are drawn as small dots only while the layer is on. The figures are Stellarium's `western_SnT` (Krizak, Piskor) under CC BY-SA 2.0, shipped as `upstream/constellations.js` next to `cosmos.js` and loaded from there once the layer is switched on; the Credits section of the panel names them, and a site that vendors cosmos carries the share-alike duty for that one file.

With the horizon `on` nothing of a layer is drawn below the horizon; with it `off` paths and figure lines continue dotted and dimmed below it. The layers send no request beyond loading `upstream/constellations.js` from the library's own origin and store nothing beyond the `cosmos` cookie.

## Regional horizon

`tiles` names the base URL of a tile service that answers `/elevation/{z}/{x}/{y}.png` (Terrarium elevation) and `/map/{z}/{x}/{y}.png` (raster map), normally the same-origin cache of the `web-app-cst-horizon` role of [horizon](https://github.com/kevinveenbirkenbach/horizon); a `data-cosmos` script passes it as `"tiles"`. Without `tiles` the panel offers no landscape switch and no page calls any tile server. With it, two independent switches act while the horizon is `on`, both `off` by default: `skyline` raises the ground edge to the real hills and mountains within 25 km, and `map` lays the regional map on the ground, straight down being the place and the horizon its 25 km edge, north aligned with the sky's north; with the map on, the view turns down to the nadir. Only a switch turned on loads `upstream/horizon.js` and its tiles, at most 16 per layer; the skyline is kept per place in memory while the page is open, never on the visitor's device. Where the horizon library tells the ridges apart by distance, each is drawn behind the nearer one and takes the more of the sky's own colour at the horizon the farther it is; the nearest, up to 2 km away, has almost the colour of the ground. The ground is green, light by day and dark at night; on a page that sets `sky-top` and `sky-bottom` it keeps to the tones of that sky; `--cosmos-text` keeps 4.5:1 on it at every height of the hills; with `map` on, the map lies over all of them, in colors cosmos does not choose. `relief` draws the hills `1` (default, the true height), `1.5`, `2`, `2.5` or `3` times as high as they are, and stars, planets, names, compass letters and the map follow the raised edge; what lies below the eye of the visitor stays where it is. Any other value in the attribute reads as `1`, and in `window.cosmos.settings` it changes nothing. The panel offers it while `skyline` is on. While a switch is on, the Credits section of the panel lists its sources. While the map is drawn (in the mode `full` on a page that shows the sky, and in explore mode), the line "© OpenStreetMap contributors" also stands in the lower right corner of the window, in front of the page, and links to <https://www.openstreetmap.org/copyright>; no other credit is written over the sky. It covers a strip of 16 pixels at the bottom of that corner, on a phone with rounded corners inside the safe area, so a page keeps its own controls clear of it; a page with a bar at its foot, such as a consent notice, names the height of the bar as `--consent-height` on `:root`, a length in `px` or `rem`, and the line and the panel end above it; a modal dialog or a popover the page opens later lies in front of it, any other dialog behind it. When the tiles of a switch do not load, the panel says so beside it, and cosmos tries again after a minute. A page whose CSP limits `connect-src` needs the tile service's origin in it. A tile service on another origin learns the place from the tile coordinates, together with the visitor's IP address; a page that points `tiles` there needs a legal basis for that, and a processing agreement as well when the service works on its behalf.

## Layers of your own

A page puts a picture of its own into the sky as a child of `<cosmos-sky>` with one of three slots, from back to front:

- `air`: between the stars and the ground, for clouds or aircraft; the hills cover it. Star names and compass letters lie in front of it, in a light or dark ink chosen by the sky cosmos draws, not by your layer.
- `ground`: takes the place of the ground. While such a child is there, cosmos paints no horizon, no skyline and no map, loads no tile and hides the two landscape switches of its panel.
- `near`: in front of the ground, for rain or a frame.

```html
<script type="module">
  const sky = document.querySelector("cosmos-sky");
  if (sky?.slots?.includes("ground")) {
    sky.insertAdjacentHTML("beforeend", '<img slot="ground" src="harbour.webp" alt="">');
  }
</script>
```

- A Content Security Policy that refuses inline scripts needs this one in a file of its own.
- A child fills the window and lies behind the page: its size, position and margin are fixed, whatever the styles of the page say, and `transform` moves it; an image is cut to fit (`object-fit: cover`) unless the page sets another fit. Slots are `inert`: nothing in them takes a click or the focus, and a screen reader passes over them, so everything a visitor needs belongs into the page. `z-index` and blend modes of a child end at its slot.
- A child shows only where cosmos draws the sky: not in the modes `colors` and `off`, not on a covered sky and not inside a frame, unless the visitor explores the sky there. `ground` also gives way to the own ground in the explore mode, because a still picture cannot turn with the sky, and hides while the visitor has the horizon `off`. It also covers the compass letters and star names that lie behind it. To bring the own ground back, remove the child or its `slot` attribute; hiding the child with CSS leaves an empty ground.
- `document.querySelector("cosmos-sky").slots` is `["air", "ground", "near"]`. An older cosmos has no such property and shows no child: check it and keep your fallback.
- `document.querySelector("cosmos-sky").view` is `{azimuth, altitude, fov, horizon}`: the direction of view in degrees, `fov` as the degrees across the width of the window, or across its height in the explore mode and on a turned phone, and `horizon` as the height of the flat horizon in the middle of the window, `0` at its top and `1` at its bottom, beyond both when the horizon is out of sight. The sky at rest has `0.86`. While cosmos draws the sky, `cosmos:view` fires on `document` with the same as `detail` when one of them changes, at most once per painted frame.
- `--cosmos-horizon` on `<cosmos-sky>` is `horizon` as a percentage, so something inside a child can stand on the horizon without a script: `position: absolute; bottom: calc(100% - var(--cosmos-horizon, 86%))`.
- A page that replaces its body also replaces the sky; add the children again after it.

## Credits roll

`window.cosmos.credits()` opens the credits roll: the real stars of the visitor's place, a still line, the cosmos title, the sources and thanks of the Credits section flying past in yellow, and a tilt down onto the cosmos Earth with the author line and a link to the notice. It stays until Esc or its Close button. The hash `#cosmos-credits` opens it on load and on a hash change and then leaves the address, so the same link opens it again and a reload does not play it a second time; a page whose router lives in the hash calls `credits()` instead. It plays one original fanfare, synthesized in the browser without any audio file; a Sound button (key `M`) mutes it and a Pause button holds picture and sound. A start without a user gesture, such as the hash on load, runs silent until the Sound button is pressed; the button shows what is heard, and during Pause what will be heard after it. While it is open the roll keeps the keyboard to itself: neither `keydown` nor `keypress` reaches the document of the page; only a modal dialog that the page opens over the roll gets its own keys. Under `prefers-reduced-motion: reduce` the roll is one still column to scroll.

Before it loads anything, `credits()` fires the cancelable event `cosmos:credits` on `document`; a page that calls `preventDefault()` on it keeps the roll away. It does nothing without a `<cosmos-sky>`, in the mode `off`, inside a frame or while a roll is open; the mode `colors` rolls. Its modules load only when it starts, all from the library's own origin, so it needs no Content Security Policy entry; it stores nothing and changes no setting.
