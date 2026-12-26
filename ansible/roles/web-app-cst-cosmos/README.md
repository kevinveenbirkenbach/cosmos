# Cosmos

## Description

[Cosmos](https://github.com/kevinveenbirkenbach/cosmos) is the live sky over the viewer as a calm page background: sun, moon, stars and twilight at the viewer's place and time, drawn by two dependency-free Web Components, `<cosmos-sky>` and `<cosmos-globe>`, in one native ES module.

## Overview

This custom role publishes the library on the shared CDN, from where every designed app loads it same-origin, and serves a full-screen cosmos page on its own domain from the same files.
The contract for apps and pages that embed the library is [docs/embedding.md](https://github.com/kevinveenbirkenbach/cosmos/blob/main/docs/embedding.md).

## Features

- **Real sky:** Sun, moon with its phase, and the catalogue stars to magnitude 4.5 stand where they stand for the viewer right now.
- **Prompt-free place:** The timezone gives the place without asking; precise GPS is used silently when the browser already allows it, else on a click. The place leaves the browser only as the tile coordinates of a tile service, when the page names one and the skyline or the map is on; a deployment that names a tile service on another origin needs a legal basis for that, and a processing agreement as well when the service works on its behalf ([embedding guide](https://github.com/kevinveenbirkenbach/cosmos/blob/main/docs/embedding.md)).
- **Phone orientation:** On a phone the sky turns with the device and shows the direction it points at.
- **Corporate colors:** `--cosmos-*` custom properties hand the sky colors and a text color with at least 4.5:1 against the upper sky to every design.
- **Keyboard and menus:** `Alt+Shift+C` opens the settings; apps hook them into their own menus through `<cosmos-globe>`, `data-cosmos-open`, `window.cosmos` and `#cosmos`.
- **Shared off switch:** Mode and orientation hold across all apps of a deployment through one cookie on the parent domain.
- **Light and strict:** One file, no build step, no inline script or style, one repaint a minute, nothing drawn inside frames.

## Translation

The English source of every interface string lives in `locale/cosmos.yml`, its translations in `locale/<code>/LC_MESSAGES/cosmos.po`, one catalog per language of core's `meta/languages.yml`. The catalogs come from the one shared translation stack of Infinito.Nexus core, the `web-svc-translate` gateway. From a core checkout:

```bash
make i18n-extract root=<cosmos checkout>/ansible/roles/web-app-cst-cosmos domain=cosmos
make i18n-translate root=<cosmos checkout>/ansible/roles/web-app-cst-cosmos domain=cosmos gateway=<url from make infra-status>
```

`i18n-extract` merges `locale/cosmos.yml` into the catalogs; `i18n-translate` fills their empty entries through the gateway and never overwrites a hand-corrected one. The library still shows English until it reads the catalogs.

## Further resources

- [Cosmos repository](https://github.com/kevinveenbirkenbach/cosmos), licensed under the [MIT License](https://github.com/kevinveenbirkenbach/cosmos/blob/main/LICENSE). That licence does not cover the data of others it embeds; the third-party data list below names the terms of each source. The constellation figures in `files/javascript/upstream/constellations.js` are share-alike: a deployment that ships this role carries that file's share-alike duty
- [Third-party data](https://github.com/kevinveenbirkenbach/cosmos/blob/main/NOTICE.md)
