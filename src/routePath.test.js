import assert from "node:assert/strict";
import { decodeRouteSegment, routeSegments, routeItemKey } from "./routePath.js";

assert.deepEqual(routeSegments("/params/faction/UKF%20Army"), ["params", "faction", "UKF Army"]);
assert.equal(routeItemKey(routeSegments("/params/faction/UKF%20Army")), "UKF Army");
assert.equal(routeItemKey(routeSegments("/params/as_module/scripts/gamemodes/invasion/foo.as")), "scripts/gamemodes/invasion/foo.as");
assert.equal(routeItemKey(routeSegments("/params/as_module/scripts%2Fgamemodes%2Ffoo.as")), "scripts/gamemodes/foo.as");
assert.equal(routeItemKey(routeSegments("/params/faction")), null);
assert.equal(decodeRouteSegment("100%ZZ"), "100%ZZ");
assert.deepEqual(routeSegments("/"), []);
console.log("routePath: ok");
