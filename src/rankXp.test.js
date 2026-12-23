import assert from "node:assert/strict";
import { rankXpPoints, findRankIndex, rankProgressPercent, rankForXpFromData } from "./rankXp.js";

const ranks = [
  { xp: 0, name: "Private" },
  { xp: 0.05, name: "Private 1st Class" },
  { xp: 0.1, name: "Corporal" },
  { xp: 0.2, name: "Sergeant" },
  { xp: 0.6, name: "2nd Lieutenant" },
  { xp: 1.0, name: "Captain" },
  { xp: 1000.0, name: "President" },
];

assert.equal(rankXpPoints(0.1), 1000, "Corporal (0.1) is 1000 XP");
assert.equal(rankXpPoints(0.6), 6000, "2nd Lieutenant (0.6) is 6000 XP");
assert.equal(findRankIndex(ranks, 0), 0);
assert.equal(findRankIndex(ranks, 0.099), 1);
assert.equal(findRankIndex(ranks, 0.1), 2, "0.1 unlocks Corporal");
assert.equal(findRankIndex(ranks, 0.6), 4, "0.6 unlocks 2nd Lieutenant");
assert.equal(findRankIndex(ranks, 2000), 6);
assert.equal(findRankIndex(ranks, -1), -1);
assert.ok(Math.abs(rankProgressPercent(ranks, 100) - 10) < 1e-9);
assert.equal(rankProgressPercent(ranks, 2000), 100);
assert.equal(rankForXpFromData({ faction: { A: { ranks } } }, 0.6).name, "2nd Lieutenant");
assert.equal(rankForXpFromData({ faction: { A: { ranks } } }, 0.099).name, "Private 1st Class");
assert.equal(rankForXpFromData({ faction: {} }, 0.6), null);
console.log("rankXp: ok");
