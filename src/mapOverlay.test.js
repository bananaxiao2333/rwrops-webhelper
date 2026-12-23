import assert from "node:assert/strict";
import {
  MARKER_TYPES,
  parseMarkerDesc,
  markerCategoryFor,
} from "./mapOverlay.js";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (error) {
    console.error("FAIL:", name);
    throw error;
  }
}

test("parses map editor descriptions", () => {
  const meta = parseMarkerDesc("name = Midtown; faction_index=1; capturable =0;");
  assert.equal(meta.name, "Midtown");
  assert.equal(meta.faction_index, "1");
  assert.equal(meta.capturable, "0");
});

test("recognises capture zones, including yellow safe zones", () => {
  assert.equal(
    markerCategoryFor("bases.default", "fill:#ffff00;fill-opacity:1", "name=Midtown;"),
    "capture",
  );
  assert.equal(
    markerCategoryFor("layer1.koth1/safezones", "fill:#ffff00;stroke:#000000", "tag = safezone;"),
    "capture",
  );
});

test("recognises purple radio coverage", () => {
  assert.equal(
    markerCategoryFor("layer1.tdm1/safezones", "fill:#800080;fill-opacity:0.392;stroke:#000000", "tag = safezone;"),
    "radio",
  );
});

test("classifies gameplay markers by their editor layer", () => {
  assert.equal(
    markerCategoryFor("layer1.default/vehicles", "fill:#00ff00", "type = vehicle; key = radar_tower.vehicle;"),
    "vehicle",
  );
  assert.equal(
    markerCategoryFor("layer1.default/vehicles", "fill:#00ff00", "type = vehicle; key = deco_car2_white.vehicle;"),
    null,
  );
  assert.equal(markerCategoryFor("layer1.default/crates", "fill:#00ff00", "tag = random_crate;"), "crate");
  assert.equal(markerCategoryFor("layer1.default/spawnpoints", "fill:#0000ff", ""), "spawn");
  assert.equal(markerCategoryFor("layer1/default/extraction", "fill:#00ffff", ""), "extraction");
});

test("recognises support objects from the description", () => {
  assert.equal(markerCategoryFor("objects", "", "type = stash;"), "support");
  assert.equal(markerCategoryFor("layer1.default/other", "", "type = weapon_rack;"), "support");
});

test("every category used by the renderer has a colour and icon", () => {
  for (const [kind, meta] of Object.entries(MARKER_TYPES)) {
    assert.match(meta.color, /^#[0-9a-f]{6}$/i, kind);
    assert.ok(meta.icon.startsWith("mdi:"), kind);
  }
});

console.log(`mapOverlay: ${passed} tests passed`);
