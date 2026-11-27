/**
 * stashImport.js — parse a RWR personal-stash snapshot (JSON or CSV) into the
 * shape the Stall generator consumes.
 *
 * The two files are the same snapshot exported two ways:
 *   JSON: { account, server, capturedLocal, items: [{ key, name, amount, itemClass, ... }] }
 *   CSV:  类别,道具名称（英文）,数量,游戏标识,道具类别编号,资源编号,账号,服务器,快照时间
 *
 * Key facts that make the mapping lossless:
 *  - a snapshot `key` is the exact game-data key (e.g. `aav7_flare.projectile`),
 *    which is also the `id` the Stall search pool indexes.
 *  - `itemClass` maps directly onto the Stall type: 0 weapon, 1 projectile,
 *    3 carry_item. The snapshot already carries a human name and a quantity.
 *
 * This module is pure (no React, no DOM) so it can be unit-tested in Node.
 */

export const ITEM_CLASS_TO_TYPE = { 0: "weapon", 1: "projectile", 3: "carry_item" };

/* Stall-internal key, kept in one place so it can never drift from
 * StallGenerator's makeKey(). */
export function makeStallKey(type, id) {
  return `${type}::${id}`;
}

/* ── Format detection ─────────────────────────────────────────────────── */
export function detectFormat(text) {
  const s = String(text ?? "").replace(/^\uFEFF/, "").trim();
  if (!s) return "unknown";
  if (s[0] === "{" || s[0] === "[") return "json";
  return "csv";
}

/* ── CSV ────────────────────────────────────────────────────────────────
 * A small RFC-4180-style parser: handles quoted fields, escaped double
 * quotes ("") and embedded commas/newlines. The snapshot's names contain
 * commas (e.g. "Javelin, anti-personnel"), so a split(',') would corrupt them.
 */
export function parseCSV(text) {
  const s = String(text ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ",") { row.push(field); field = ""; continue; }
    if (c === "\n") {
      row.push(field);
      if (row.some((v) => v !== "")) rows.push(row);
      row = []; field = "";
      continue;
    }
    if (c === "\r") continue;
    field += c;
  }
  row.push(field);
  if (row.some((v) => v !== "")) rows.push(row);

  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cells) => {
    const obj = {};
    header.forEach((h, idx) => { if (h) obj[h] = (cells[idx] ?? "").trim(); });
    return obj;
  });
}

/* Header aliases: the exporter emits Chinese headers, but accept English
 * ones too so a hand-edited CSV still loads. */
const CSV_FIELDS = {
  category: ["类别", "category"],
  name: ["道具名称（英文）", "道具名称(英文)", "道具名称", "name"],
  amount: ["数量", "amount", "quantity"],
  key: ["游戏标识", "key", "游戏标识(key)"],
  itemClass: ["道具类别编号", "itemClass", "item class"],
  resourceIndex: ["资源编号", "resourceIndex", "resource index"],
  account: ["账号", "account"],
  server: ["服务器", "server"],
  capturedLocal: ["快照时间", "capturedLocal", "captured local"],
};

function pick(row, canonical) {
  for (const alias of CSV_FIELDS[canonical]) {
    if (row[alias] !== undefined) return row[alias];
  }
  return undefined;
}

/* ── Normalizers ──────────────────────────────────────────────────────── */
function normalizeItem(raw) {
  const key = String(raw.key ?? "").trim();
  const amount = Number(raw.amount ?? raw.quantity ?? 1);
  const itemClass = Number(raw.itemClass ?? 0);
  if (!key) return null;
  return {
    key,
    name: String(raw.name ?? key).trim(),
    category: String(raw.category ?? "").trim(),
    amount: Number.isFinite(amount) && amount > 0 ? Math.floor(amount) : 1,
    itemClass: Number.isFinite(itemClass) ? itemClass : 0,
    resourceIndex: Number.isFinite(Number(raw.resourceIndex)) ? Number(raw.resourceIndex) : null,
  };
}

function snapshotMeta(obj) {
  return {
    account: obj.account ?? "",
    server: obj.server ?? "",
    capturedLocal: obj.capturedLocal ?? obj["快照时间"] ?? "",
    capturedUtc: obj.capturedUtc ?? "",
    totalItems: obj.totalItems ?? null,
    uniqueItems: obj.uniqueItems ?? null,
    capacity: obj.capacity ?? null,
    freeSlots: obj.freeSlots ?? null,
    gameHash: obj.gameHash ?? "",
  };
}

/** Parse either format into a single normalized snapshot. Throws on bad input. */
export function parseStash(text) {
  const format = detectFormat(text);
  if (format === "unknown") throw new Error("EMPTY_FILE");

  const warnings = [];
  let meta = {};
  let rawItems = [];

  if (format === "json") {
    let obj;
    try {
      obj = JSON.parse(String(text).replace(/^\uFEFF/, ""));
    } catch {
      throw new Error("INVALID_JSON");
    }
    // Accept both the snapshot object and a bare array of items.
    if (Array.isArray(obj)) {
      rawItems = obj;
    } else if (obj && typeof obj === "object") {
      meta = snapshotMeta(obj);
      rawItems = Array.isArray(obj.items) ? obj.items : [];
    } else {
      throw new Error("INVALID_JSON");
    }
  } else {
    const rows = parseCSV(text);
    if (rows.length === 0) throw new Error("INVALID_CSV");
    for (const row of rows) {
      if (pick(row, "key") === undefined) continue;
      rawItems.push({
        key: pick(row, "key"),
        name: pick(row, "name"),
        category: pick(row, "category"),
        amount: pick(row, "amount"),
        itemClass: pick(row, "itemClass"),
        resourceIndex: pick(row, "resourceIndex"),
      });
      if (!meta.account) {
        meta = {
          account: pick(row, "account") ?? "",
          server: pick(row, "server") ?? "",
          capturedLocal: pick(row, "capturedLocal") ?? "",
          capturedUtc: "", totalItems: null, uniqueItems: null,
          capacity: null, freeSlots: null, gameHash: "",
        };
      }
    }
  }

  const items = [];
  for (const raw of rawItems) {
    const item = normalizeItem(raw);
    if (item) items.push(item);
    else warnings.push("SKIPPED_ROW");
  }
  if (items.length === 0) throw new Error("NO_ITEMS");

  // Prefer the snapshot's declared counts; otherwise derive them.
  const totalAmount = items.reduce((n, it) => n + it.amount, 0);
  return {
    format,
    meta: {
      ...meta,
      totalItems: meta.totalItems ?? totalAmount,
      uniqueItems: meta.uniqueItems ?? items.length,
    },
    items,
    warnings,
  };
}

/**
 * Convert a parsed snapshot into Stall rawItems.
 * Matching is strict: a snapshot key must exist in data[type] for the item to
 * be importable, so icons and prices resolve. Unmatched keys are returned
 * separately and can be shown to the user instead of silently dropped.
 *
 * @returns {{items: Array, unmatched: Array, byType: Object}}
 */
export function toStallItems(snapshot, data, translate) {
  const items = [];
  const unmatched = [];
  const byType = {};
  const tr = typeof translate === "function" ? translate : (s) => s;

  for (const it of snapshot.items) {
    const type = ITEM_CLASS_TO_TYPE[it.itemClass];
    const gameItem = type && data && data[type] ? data[type][it.key] : null;
    if (!gameItem) {
      unmatched.push(it);
      continue;
    }
    const name = tr(gameItem.name ?? it.name) || it.name;
    const price = Number(gameItem.inventory_price ?? 0) || 0;
    items.push({
      key: makeStallKey(type, it.key),
      type,
      id: it.key,
      name,
      quantity: it.amount,
      price,
      discount: 0,
    });
    byType[type] = (byType[type] || 0) + 1;
  }
  return { items, unmatched, byType };
}
