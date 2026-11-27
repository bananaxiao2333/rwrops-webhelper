import assert from "node:assert/strict";
import {
  detectFormat,
  parseCSV,
  parseStash,
  toStallItems,
  ITEM_CLASS_TO_TYPE,
} from "./stashImport.js";

/* Self-contained fixtures shaped like the real exporter output
 * (ACCUTRON3 / InvasionASIA3 snapshot, 51 unique items). */
const JSON_SNAPSHOT = JSON.stringify({
  account: "ACCUTRON3",
  server: "InvasionASIA3",
  capturedLocal: "2026-11-18T21:05:22+08:00",
  totalItems: 463,
  uniqueItems: 51,
  items: [
    { key: "aav7_flare.projectile", name: "AAV-G17/A1 Drop", amount: 79, itemClass: 1 },
    { key: "scarssr.weapon", name: "SCAR SSR", amount: 41, itemClass: 0 },
    { key: "vest2.carry_item", name: "Vest, type II", amount: 3, itemClass: 3 },
    { key: "javelin_ap.weapon", name: "Javelin, anti-personnel", amount: 5, itemClass: 0 },
  ],
});
const CSV_SNAPSHOT = [
  "类别,道具名称（英文）,数量,游戏标识,道具类别编号,资源编号,账号,服务器,快照时间",
  "投掷物与爆炸物,AAV-G17/A1 Drop,79,aav7_flare.projectile,1,124,ACCUTRON3,InvasionASIA3,2026-11-18T21:05:22+08:00",
  "武器与工具,SCAR SSR,41,scarssr.weapon,0,93,ACCUTRON3,InvasionASIA3,2026-11-18T21:05:22+08:00",
  "护甲、装备与战利品,\"Vest, type II\",3,vest2.carry_item,3,10,ACCUTRON3,InvasionASIA3,2026-11-18T21:05:22+08:00",
  "武器与工具,\"Javelin, anti-personnel\",5,javelin_ap.weapon,0,129,ACCUTRON3,InvasionASIA3,2026-11-18T21:05:22+08:00",
].join("\n");

/* ── Format detection ── */
assert.equal(detectFormat('{"a":1}'), "json");
assert.equal(detectFormat("  [1,2,3]"), "json");
assert.equal(detectFormat("类别,名称\n武器,AK47"), "csv");
assert.equal(detectFormat("\uFEFF类别,名称\n"), "csv");
assert.equal(detectFormat("   "), "unknown");
console.log("stashImport: format detection ok");

/* ── CSV quoting: commas inside names must survive ── */
const csvRows = parseCSV('类别,道具名称（英文）,数量\n武器与工具,"Javelin, anti-personnel",5\n护甲,"Vest, Navy, 60%",2');
assert.equal(csvRows.length, 2);
assert.equal(csvRows[0]["道具名称（英文）"], "Javelin, anti-personnel");
assert.equal(csvRows[1]["道具名称（英文）"], "Vest, Navy, 60%");
assert.equal(csvRows[1]["数量"], "2");
console.log("stashImport: CSV quoting ok");

/* ── Both formats: parse and compare ── */
const fromJson = parseStash(JSON_SNAPSHOT);
const fromCsv = parseStash(CSV_SNAPSHOT);

assert.equal(fromJson.format, "json");
assert.equal(fromCsv.format, "csv");
assert.equal(fromJson.items.length, 4);
assert.equal(fromCsv.items.length, 4);
assert.equal(fromJson.meta.account, "ACCUTRON3");
assert.equal(fromCsv.meta.account, "ACCUTRON3");
assert.equal(fromJson.meta.server, "InvasionASIA3");
assert.equal(fromCsv.meta.server, "InvasionASIA3");
assert.equal(fromJson.meta.totalItems, 463);

// Same item sets from both formats (order preserved by the exporter).
assert.deepEqual(
  fromJson.items.map((i) => [i.key, i.amount]),
  fromCsv.items.map((i) => [i.key, i.amount]),
  "JSON and CSV parse to identical key/amount pairs",
);
// Quoted comma name preserved from CSV.
assert.ok(fromCsv.items.some((i) => i.name === "Javelin, anti-personnel"));
assert.ok(fromCsv.items.some((i) => i.name === "Vest, type II"));
console.log("stashImport: JSON/CSV parse ok (identical)");

/* ── itemClass mapping ── */
assert.equal(ITEM_CLASS_TO_TYPE[0], "weapon");
assert.equal(ITEM_CLASS_TO_TYPE[1], "projectile");
assert.equal(ITEM_CLASS_TO_TYPE[3], "carry_item");
console.log("stashImport: class mapping ok");

/* ── toStallItems with synthetic game data ── */
const data = {
  weapon: { "scarssr.weapon": { name: "SCAR SSR", inventory_price: 4200 } },
  projectile: { "aav7_flare.projectile": { name: "AAV-G17/A1 Drop", inventory_price: 80 } },
  carry_item: { "vest2.carry_item": { name: "Vest, type II", inventory_price: 300 } },
};
const snap = parseStash(JSON.stringify({
  account: "TEST",
  items: [
    { key: "scarssr.weapon", name: "SCAR SSR", amount: 41, itemClass: 0 },
    { key: "aav7_flare.projectile", name: "AAV-G17/A1 Drop", amount: 79, itemClass: 1 },
    { key: "vest2.carry_item", name: "Vest, type II", amount: 3, itemClass: 3 },
    { key: "not_in_data.weapon", name: "Ghost", amount: 1, itemClass: 0 },
  ],
}));
const mapped = toStallItems(snap, data);
assert.equal(mapped.items.length, 3);
assert.equal(mapped.unmatched.length, 1);
assert.equal(mapped.items[0].key, "weapon::scarssr.weapon");
assert.equal(mapped.items[0].quantity, 41);
assert.equal(mapped.items[0].price, 4200);
assert.equal(mapped.items[1].key, "projectile::aav7_flare.projectile");
assert.equal(mapped.items[1].price, 80);
assert.deepEqual(mapped.byType, { weapon: 1, projectile: 1, carry_item: 1 });
console.log("stashImport: toStallItems mapping ok");

/* ── Error cases ── */
assert.throws(() => parseStash("not json nor csv with no header"), /INVALID_CSV|NO_ITEMS/);
assert.throws(() => parseStash('{"items":[]}'), /NO_ITEMS/);
console.log("stashImport: error handling ok");

console.log("stashImport: all tests passed");
