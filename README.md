# Cosmos

The live sky over your visitors as a calm page background: sun, moon, stars and twilight at their place and time, in one dependency-free ES module.

![Cosmos at noon, at dusk and at night over Berlin; the night view shows the settings panel](./docs/images/cosmos-day.png)

## Features

- **Live sky**: the sun, the moon with its phase, about 900 bright stars and every twilight stage, computed in the browser for the current minute.
- **Place without asking**: the browser's time zone places the sky; once the visitor allows it, the browser position refines it, rounded to about 1 km and kept on the device.
- **Phones**: the sky turns with the device once motion sensors are allowed.
- **Design hooks**: `--cosmos-*` custom properties and `data-cosmos-*` marks on `<html>`, including a text color that keeps 4.5:1 against the sky.
- **Menus**: the `<cosmos-globe>` icon, the `Alt+Shift+C` hotkey, `window.cosmos` and `cosmos:*` events open the settings from any menu. The globe shows the Earth centred on the visitor's published place with day, twilight and night moving across it, at any size from 8 to 512 px, and also on its own through `js/globe.js`, without the sky.
- **Polite**: a page with its own background keeps it, frames get colors only, and the visitor's choice of `full`, `colors` or `off` is remembered.
- **Small and private**: one module, no dependencies, no network requests, fit for a strict Content Security Policy.

## Quick start

```html
<script type="module" src="https://cosmos.infinito.nexus/js/cosmos.js"></script>
<cosmos-sky></cosmos-sky>
```

The library is served with `Access-Control-Allow-Origin: *`, so any site can load it; [cosmos.infinito.nexus](https://cosmos.infinito.nexus/) shows the sky on its own. `Alt+Shift+C` opens the settings. The page also needs [a few lines of CSS](./docs/embedding.md#showing-the-sky-behind-an-app): they clear its background and keep its text readable. Attributes, properties and menu hooks: [docs/embedding.md](./docs/embedding.md).

## Infinito.Nexus

[ansible/roles/web-app-cst-cosmos/](./ansible/roles/web-app-cst-cosmos/) is an official role of Infinito.Nexus: it serves the standalone cosmos page and publishes the library on the CDN for every designed app. Core pins it in its `meta/official_roles.yml` to a release tag and that tag's commit; `make roles-pull` places it, and a deploy sets it up on the hosts of the group `web-app-cst-cosmos`:

```yaml
web-app-cst-cosmos:
  url: https://github.com/kevinveenbirkenbach/cosmos.git
  version: <release tag>
  commit: <40-hex commit the tag resolves to>
  path: ansible/roles/web-app-cst-cosmos
```

## Development

- *ansible/roles/web-app-cst-cosmos/files/javascript/* holds the library: the entry [cosmos.mjs](./ansible/roles/web-app-cst-cosmos/files/javascript/cosmos.mjs), served as *cosmos.js*, the globe-only entry *globe.mjs*, served as *globe.js*, the sibling modules they import, served next to them, and *upstream/*, which holds what comes from upstream sources and is never edited by hand: the generated data and a pinned copy of [horizon](https://github.com/kevinveenbirkenbach/horizon). On publishing, the role appends *?v=* with the content hash of the whole library to every import, so a cached old module never meets a new one. `node --test "tests/*.test.mjs" "tests/sky/*.test.mjs" "tests/globe/*.test.mjs" "tests/explore/*.test.mjs" "tests/panel/*.test.mjs" "tests/e2e/*/*.test.mjs" ".github/test-list/*.test.mjs" ".github/automerge/*.test.mjs"` runs the unit tests in *tests/*, those of the CI scripts in *.github/* included.
- `python3 -m tools.data ansible/roles/web-app-cst-cosmos/files/javascript/upstream tools/stars/stars.json` rebuilds the embedded stars, land mask and time zones of *upstream/*, the 360 x 180 land mask of *land.js*, the star names and facts of *names.js* and the constellation figures of *constellations.js* from the pinned sources in [NOTICE.md](./NOTICE.md), and the city lights of *lights.js* from *tools/lights/lights.json*. `python3 -m tools.stars tools/stars/stars.json` asks Wikidata for the stars again; run `python3 -m tools.hip tools/hip/hip.json` after it.
- `python3 -m tools.lights tools/lights/lights.json` rebuilds that city lights grid from NASA's Black Marble map pinned in [NOTICE.md](./NOTICE.md); it alone needs Pillow, pinned in *tools/lights/requirements.txt*.
- `python3 -m tools.credits` writes [NOTICE.md](./NOTICE.md), *upstream/credits.js* and the licence line of *upstream/constellations.js* from *tools/credits/sources.json*, the one place a credit is written; `python3 -m tools.credits --check` fails when one of them is stale, and CI runs it.
- CI runs the role's Playwright specs (*ansible/roles/web-app-cst-cosmos/tests/e2e/playwright/*) and those of *tests/e2e/guide/*, which run the examples and promises of [docs/embedding.md](./docs/embedding.md) in pages of their own, against the standalone page that *tests/e2e/* serves with the role's *?v=* stamps, with stand-ins for the Infinito.Nexus helpers, side by side in Chromium, Firefox and WebKit; the login flows stay with the core deploy. The screenshots of each browser are its artifact `playwright-<browser>`.
- The same run on your machine, in *tests/e2e/*: `npm ci`, `npx playwright install --with-deps firefox`, `node stage.mjs`, then `APP_BASE_URL=http://localhost:4173 CANONICAL_DOMAIN=localhost COSMOS_LIBRARY_PATH=/js/cosmos.js npx playwright test --config playwright.config.cjs --project=firefox`. Firefox plays the sound tests only where the machine has a sound device; [ci.yml](./.github/workflows/ci.yml) shows how to start a silent one.
- `python3 -m tools.core <core checkout>` checks whether a checkout of [Infinito.Nexus core](https://github.com/infinito-nexus/core) accepts the role: it replaces the role in that checkout, looks up every core file and lookup the role names, and runs core's own lints. Run it with a Python that has the packages `python3 -m tools.core.needs <core checkout>` prints. CI runs it against core's `main` in two parts side by side (`--part`); [requirement 012](./docs/requirements/ci/012-core-compatibility.md) says what it cannot see. `python3 -m unittest discover -s tools/core/tests -t .` runs its unit tests.
- [docs/requirements/](./docs/requirements/) holds the requirements, those of the CI in *ci/*.

## License

[MIT](./LICENSE); third-party data: [NOTICE.md](./NOTICE.md).
