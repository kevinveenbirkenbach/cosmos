// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {CosmosGlobe} from "./globe/element.js";

if (globalThis.customElements && !customElements.get("cosmos-globe")) {
  customElements.define("cosmos-globe", CosmosGlobe);
}
