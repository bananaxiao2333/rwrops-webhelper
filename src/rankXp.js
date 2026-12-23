/* Rank XP values are stored as fractions in the game data (0.05 = 50 XP).
 * The in-game guide anchors this scale: Corporal (xp=0.1) is 1000 XP. */

export const RANK_XP_SCALE = 10000;

function numericXp(xp) {
  const value = Number(xp);
  return Number.isFinite(value) ? value : 0;
}

export function rankXpPoints(xp) {
  return Math.round(numericXp(xp) * RANK_XP_SCALE);
}

export function findRankIndex(ranks, xp) {
  if (!Array.isArray(ranks)) return -1;
  const target = Number(xp);
  if (!Number.isFinite(target)) return -1;
  for (let i = ranks.length - 1; i >= 0; i--) {
    if (numericXp(ranks[i]?.xp) <= target) return i;
  }
  return -1;
}

export function rankProgressPercent(ranks, xp) {
  if (!Array.isArray(ranks) || ranks.length === 0) return 0;
  const maxXp = numericXp(ranks[ranks.length - 1]?.xp);
  if (maxXp <= 0) return 0;
  return Math.min(Math.max((Number(xp) / maxXp) * 100, 0), 100);
}

/* Resolve an XP threshold against any faction rank table for display. */
export function rankForXpFromData(data, xp) {
  const target = Number(xp);
  if (!Number.isFinite(target)) return null;
  for (const faction of Object.values(data?.faction || {})) {
    if (!Array.isArray(faction?.ranks) || faction.ranks.length === 0) continue;
    const index = findRankIndex(faction.ranks, target);
    if (index >= 0) return faction.ranks[index];
  }
  return null;
}
