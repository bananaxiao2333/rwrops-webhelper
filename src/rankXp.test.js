import assert from "node:assert/strict";
import { rankXpPoints, findRankIndex, rankProgressPercent } from "./rankXp.js";

const ranks = [
  { xp: 0 },
  { xp: 0.05 },
  { xp: 0.1 },
  { xp: 0.2 },
  { xp: 0.6 },
  { xp: 1.0 },
  { xp: 1000.0 },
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
console.log("rankXp: ok");
