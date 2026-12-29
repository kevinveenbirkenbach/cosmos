# Changelog

## [0.12.0] - 2026-12-29

Added:

- Hills: near and far ridges stand behind each other, the far ones paler
- Hills: the new setting *relief* draws them up to three times as high
- Credits: name the source and licence of the weather a page shows
- Embedding: *skyline*, *map* and *relief* set the defaults of a page

Changed:

- Ground: green, light by day and dark at night; own sky colours keep theirs
- Credits: every button is at least 44 pixels high on a touch screen
- Tests: far shorter in the Tor network, with no test left out

Fixed:

- Globe: keeps turning when the clock of the device jumps back
- Credits: the music finds its place again after the sound stood still

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): hills, credits, globe, tests

## [0.11.6] - 2026-12-28

Fixed:

- Credits: the last link of the roll is now at least 24 pixels high
- Tests: a menu bar that appears late no longer fails the layer test

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): credits, tests

## [0.11.5] - 2026-12-27

Fixed:

- Tests: on a slow network the ground test waits for the star names
- Tests: a menu bar that appears late no longer fails the layer test

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): tests

## [0.11.4] - 2026-12-26

Fixed:

- Tests: a visitor's answer to the cookie window survives the test setup

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): tests

## [0.11.3] - 2026-12-26

Changed:

- README: how core places the role, and what a deploy needs
- Embedding: when a tile service elsewhere needs a processing agreement

Fixed:

- Globe: city lights and fine land load again a minute after a failed load
- Credits: the link to the notice file says what the file holds

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): globe, credits, docs

## [0.11.2] - 2026-12-25

Fixed:

- Tests: the fade of the credits roll is measured where the text stands

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): tests

## [0.11.1] - 2026-12-25

Added:

- Role: *meta/legal.yml* names its cookie, its storage and outside hosts
- Role: carries the platform menu where a server runs *web-svc-menu*

Changed:

- Messages: star names and constellations no longer ask for a page reload
- README: the role says when the place leaves the browser, and to whom

Fixed:

- Safari: star names and constellations come back after a failed load
- Safari: skyline and map come back after a failed load
- Safari: credits and credits roll open again after a failed load
- Safari: the globe gets its city lights and fine land after a failed load

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): sky, globe, credits, role

## [0.11.0] - 2026-12-24

Added:

- Pages: own pictures in the sky, between stars and ground, or in front
- Pages: a ground of your own replaces horizon, skyline and map
- Pages: *view*, *cosmos:view* and *--cosmos-horizon* say where the sky looks
- Map: the link to OpenStreetMap stands on the map while it is drawn
- Panel: a refused location or sensor and missing data now say what to do
- Guide: every example runs in a test, and nineteen unclear places are fixed
- Tests: every pull request runs in Chromium, Firefox and WebKit

Changed:

- Stars: from Wikidata (CC0) instead of the Yale catalogue; 918, not 902
- Stars: seven are gone, among them Mira; eleven close pairs are new
- Panel: six named groups, larger buttons on touch, Close stays in sight
- Horizon: pinned to its release v0.2.0
- Loading: 16 files instead of 19 before the first sky, all at once
- Loading: panel, explore mode and star card arrive on their first use
- Pages: *open()*, *explore()* and *toggle()* return a promise
- Phone: looking around needs 38 to 57 percent less script on a weak one
- Notice: the credits name the licence of every source as it stands today

Fixed:

- Sky: planets and stars stand where they are today; 0.37 degrees off before
- Sky: risings and settings near the poles are found; transits are correct
- Moon: its path is the one seen from your place
- Skyline: slopes are smooth, and basins below sea level keep their depth
- Names: 18 stars showed part of their name twice
- Panel: readable again at night while the sky is switched off
- Keyboard: explore mode, cards and credits give the focus back
- Credits: text, music and Sound button work in Firefox too
- Star card: the Wikipedia picture is asked without cookie and page address
- Frame: a sandboxed frame without cookies gets the colours too
- Page: a sky with a fixed time notices a new page background
- Globe: its name follows a key the page changes later
- Phone: the sky turns back at once when it stops following the phone
- Place: Forget holds, also when the browser answers after it
- Place: Forget and a new place reach every open tab of the site at once

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): sky, stars, panel, tests, CI

## [0.10.0] - 2026-12-22

Added:

- Panel: a Credits section lists every data source in use, with its licence
- Credits: a hidden film roll with stars, a crawl and an original fanfare
- Credits: *cosmos.credits()* or the hash *#cosmos-credits* opens the roll
- Tools: *python3 -m tools.credits* writes NOTICE.md and the panel credits

Changed:

- Sky: no credit line stands over the sky any more; it moved to the panel
- Horizon: pinned to its release v0.1.0, with terrain notices and author
- Role: its Playwright suite moved to *tests/e2e/playwright*

Fixed:

- Place: Forget lasts past the next page load
- Role: the globe specs pass at the versioned addresses core publishes

Upgrade notes:

- Core: pin this version only in a core that reads *tests/e2e/playwright*

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): credits section, credits roll

## [0.9.0] - 2026-12-20

Added:

- CI: a public check run lists every test that passed, per pull request

Changed:

- CI: Quality v1.6.0 gates every pull request

Fixed:

- Tests: Playwright specs pass core's onion lint for waits and navigation

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): public test list, onion-safe specs

## [0.8.0] - 2026-12-16

Added:

- Globe: *js/globe.js* registers only the globe, without sky or cookie
- Globe: city lights glow on the night side, from NASA's Black Marble
- Globe: *size* from 8 to 512 px, *text* or *fill*; stays sharp up to 512
- Globe: *action* opens settings, explore, fires an event or does nothing
- Globe: *center*, *latitude*, *longitude*, *time* and *label* attributes
- Globe: sun and moon marks, twilight bands and a ring around your place
- Tools: *python3 -m tools.lights* rebuilds the city lights grid

Changed:

- Globe: the Earth is centred on the published place, day and night move
- Globe: inside a page's own button it can stay decorative and silent

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): centred globe, city lights

## [0.7.1] - 2026-12-15

Fixed:

- CI: auto-merge merges at once when a pull request is already mergeable
- CI: removing the approval label can no longer be lost to a later label
- CI: the label is checked again after approving, also when approving failed

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): auto-merge hardening

## [0.7.0] - 2026-12-15

Added:

- Sky: *planets* shows Mercury to Saturn, with a card in explore mode
- Sky: *paths* draws the daily or long path of sun, moon, planets, stars
- Sky: *daystars* keeps stars, planets and lines visible by day
- Sky: *constellations* draws all 88 figures, the zodiac highlighted
- Settings: *latitude* and *longitude* publish the sky's place, rounded
- Embedding: *precision* sets how finely the place is published
- Card: Wikimedia pictures from *thumb.wikimedia.org* show too

Changed:

- Sky: crowded star names step aside; figure lines are drawn stronger
- Card: the credits line moved from the sky into the card

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): sky layers, place, card

## [0.6.4] - 2026-12-12

Fixed:

- Tests: the explore check drags instead of tapping; passes at night too

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): core CI fix for the explore check

## [0.6.3] - 2026-12-12

Changed:

- CI: Dependabot waits 7 days before proposing an action update
- CI: bumps of the bot key and Quality actions need a human merge

Fixed:

- Tests: Tab order counts only visible buttons; passes without tiles

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): core CI fix, Dependabot hardening

## [0.6.2] - 2026-12-12

Fixed:

- Role: Playwright runs of other roles find the cosmos module list again

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): role fix for Infinito.Nexus core

## [0.6.1] - 2026-12-12

Fixed:

- Horizon: the regional skyline loads near the poles again
- Star card: picture credits work for Commons names with special characters
- Star card: a Commons file name with a stray % keeps the summary
- Role: credits link the current IAU star-name page, no dead link
- Role: passes the Infinito.Nexus core lint and link checks

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): fixes for core, horizon, card

## [0.6.0] - 2026-12-11

Added:

- Explore: a panel button or hotkey brings the sky to the front; Esc leaves
- Explore: drag looks around 360 degrees; a switch hides the horizon
- Star names: IAU names with a Bayer fallback; labels always, never or on click
- Star card: catalogue facts and a Wikipedia link in the page language
- Star card: opt-in live Wikipedia summary and picture with their credits
- Horizon: opt-in regional skyline and map ground via the *horizon* module
- Role: one release version stamped on every module import at deploy

Changed:

- Docs: the embedding contract moved to *docs/embedding.md*
- CI: unit tests and Quality run on every pull request; green ones merge

Fixed:

- Sky: a removed sky releases the page and leaves other skies alone
- Explore: a sky placed inside a wrapper stays visible

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): explore, star names, horizon, CI

## [0.5.1] - 2026-11-28

Fixed:

- Sky: starts on Jellyfin and other pages with a legacy element polyfill
- Sky: no longer throws *this.refresh is not a function* on such pages
- Globe: the panel globe survives the same polyfill
- Tests: a mount test covers a page with a legacy polyfill

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): Jellyfin compatibility

## [0.5.0] - 2026-11-27

Added:

- Translation: the interface strings ship as a *cosmos* gettext domain
- Tests: Playwright specs cover mount, repaint, CSP, focus and pixel ratio

Changed:

- Frames: a sky inside an iframe no longer creates a canvas
- Docs: the README names core's *meta/custom_roles.yml* pin

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): translation, frames, tests

## [0.4.0] - 2026-11-26

Added: data-cosmos mode sets the app's default sky; the visitor's choice wins

## [0.3.3] - 2026-11-22

Fix: inline SVG favicon, browsers stop requesting /favicon.ico

## [0.3.2] - 2026-11-20

Fixed:

- Tests: the gated-motion test emulates Safari's whole permission gate

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): https test compatibility

## [0.3.1] - 2026-11-19

Fixed:

- Tests: the device-orientation test skips targets served over plain HTTP

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): onion test compatibility

## [0.3.0] - 2026-11-17

Added:

- Sky: *azimuth*, *altitude* and *fov* attributes steer the visible view
- Sky: *sky-top* and *sky-bottom* attributes set custom sky colors

Upgrade notes:

- Embedders: nothing to change; without the attributes the sky stays as is
- Release 0.2.2 already shipped both; its entry named only the test fix

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): steerable view, custom sky

## [0.2.2] - 2026-11-17

Fixed:

- Tests: the granted-location test skips targets served over plain HTTP

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): onion test compatibility

## [0.2.1] - 2026-11-14

Fixed:

- Role: library source is *cosmos.mjs* for the core lint; CDN path unchanged

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): production lint compatibility

## [0.2.0] - 2026-11-14

Breaking:

- Role: *web-app-cst-cosmos* loads its stack through *svc-stack* of core

Added:

- Logout: the role declares its own back-channel logout row; SSO stays off

Upgrade notes:

- Core: pin *v0.2.0* only on the IAM line; core main keeps *v0.1.0*

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): stack migration, logout row

## [0.1.0] - 2026-11-13

Added:

- Sky: *cosmos-sky* paints sun, moon, bright stars and twilight live
- Location: browser position kept on the device, time zone as fallback
- Phone: the sky follows the device orientation once motion is allowed
- Theme: CSS custom properties with the *--cosmos-* prefix on the page root
- Contrast: text keeps 4.5:1 against the upper sky at every hour
- Menu: *cosmos-globe* shows the live day and night line of the Earth
- Settings: *Alt+Shift+C* opens the panel; *window.cosmos* drives it
- Pages: a page with its own background keeps it; the stars stay hidden
- Role: *web-app-cst-cosmos* serves cosmos on the Infinito.Nexus CDN
- Public: any site can load <https://cosmos.infinito.nexus/js/cosmos.js>
- Data: *tools/data.py* rebuilds star, land and zone data from pinned sources

Contributors:

- [Kevin Veen-Birkenbach](https://veen.world): sky library, role, data
