import assert from "node:assert/strict";
import {
  STASH_CHANNEL,
  STASH_VERSION,
  normalizePayload,
  resolveSnapshot,
  resolveAllowedOrigins,
  extractLang,
  isTrustedSource,
  createStashBridge,
} from "./stashBridge.js";

const SNAP = {
  capturedUtc: "2026-11-18T13:05:22+00:00",
  capturedLocal: "2026-11-18T21:05:22+08:00",
  account: "ACCUTRON3",
  server: "InvasionASIA3",
  totalItems: 463,
  uniqueItems: 51,
  capacity: 500,
  freeSlots: 37,
  items: [
    { key: "aav7_flare.projectile", name: "AAV-G17/A1 Drop", category: "throw", itemClass: 1, resourceIndex: 124, amount: 79 },
    { key: "scarssr.weapon", name: "SCAR SSR", category: "rifle", itemClass: 0, resourceIndex: 12, amount: 41 },
  ],
};
const CSV = [
  "类别,道具名称（英文）,数量,游戏标识,道具类别编号,资源编号,账号,服务器,快照时间",
  `throw,AAV-G17/A1 Drop,79,aav7_flare.projectile,1,124,ACCUTRON3,InvasionASIA3,2026-11-18T21:05:22+08:00`,
  `rifle,SCAR SSR,41,scarssr.weapon,0,12,ACCUTRON3,InvasionASIA3,2026-11-18T21:05:22+08:00`,
].join("\n");

function fakeWin(overrides = {}) {
  const listeners = {};
  const sent = [];
  const win = {
    location: { origin: "https://app.example", search: "" },
    parent: { postMessage: (m) => sent.push(m) },
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter((f) => f !== fn); },
    __listeners: listeners,
    __sent: sent,
    ...overrides,
  };
  win.parent = overrides.parent || win.parent;
  return win;
}

/* ── normalizePayload ── */
assert.deepEqual(normalizePayload("abc"), { kind: "text", value: "abc" });
assert.deepEqual(normalizePayload({ data: "abc" }), { kind: "text", value: "abc" });
assert.deepEqual(normalizePayload({ url: " https://x/y.json " }), { kind: "url", value: "https://x/y.json" });
assert.equal(normalizePayload(SNAP).kind, "object");
assert.throws(() => normalizePayload(""), /EMPTY_PAYLOAD/);
assert.throws(() => normalizePayload(null), /EMPTY_PAYLOAD/);
console.log("stashBridge: normalizePayload ok");

/* ── resolveSnapshot: text JSON / CSV / object / URL ── */
const fromJson = await resolveSnapshot(JSON.stringify(SNAP));
assert.equal(fromJson.snapshot.items.length, 2);
assert.equal(fromJson.format, "json");

const fromCsv = await resolveSnapshot(CSV);
assert.equal(fromCsv.snapshot.items.length, 2);
assert.equal(fromCsv.format, "csv");

const fromObj = await resolveSnapshot(SNAP);
assert.equal(fromObj.snapshot.meta.account, "ACCUTRON3");

const fromUrl = await resolveSnapshot({ url: "https://cdn/x.json" }, {
  fetchImpl: async () => ({ ok: true, text: async () => JSON.stringify(SNAP) }),
});
assert.equal(fromUrl.snapshot.meta.server, "InvasionASIA3");

await assert.rejects(
  resolveSnapshot({ url: "https://cdn/x" }, { fetchImpl: async () => ({ ok: false, status: 404 }) }),
  /FETCH_FAILED_404/,
);
console.log("stashBridge: resolveSnapshot (json/csv/object/url) ok");

/* ── origin allowlist ── */
assert.deepEqual(resolveAllowedOrigins({ win: fakeWin() }), ["https://app.example"]);
assert.deepEqual(
  resolveAllowedOrigins({ win: fakeWin({ location: { origin: "https://app.example", search: "?stashOrigins=https://a.com,https://b.com" } }) }),
  ["https://a.com", "https://b.com"],
);
assert.equal(isTrustedSource({ source: {}, origin: "https://evil" }, ["https://app.example"], null), false);
assert.equal(isTrustedSource({ source: {}, origin: "https://app.example" }, ["*"], null), true);
console.log("stashBridge: origin rules ok");

/* ── bridge: READY / INJECT / ACK / subscribe / CLEAR / destroy ── */
const win = fakeWin();
const bridge = createStashBridge({ win, parent: win.parent, allowedOrigins: ["https://parent.example"] });
await new Promise((r) => setTimeout(r, 5)); // let the READY timer fire
const ready = win.__sent.find((m) => m.type === "READY");
assert.equal(ready.channel, STASH_CHANNEL);
assert.equal(ready.version, STASH_VERSION);

let received = null;
const unsub = bridge.subscribe((s) => { received = s; });

const event = (msg, origin = "https://parent.example") => ({ data: { channel: STASH_CHANNEL, ...msg }, origin, source: win.parent });
win.__listeners.message[0](event({ type: "INJECT", payload: JSON.stringify(SNAP), requestId: "r1" }));
await new Promise((r) => setTimeout(r, 5));
assert.equal(received?.meta.account, "ACCUTRON3");
const ack = win.__sent.find((m) => m.type === "ACK");
assert.equal(ack.requestId, "r1");
assert.equal(ack.meta.units, 463);

win.__listeners.message[0](event({ type: "INJECT", payload: "!!! not a stash", requestId: "bad" }));
await new Promise((r) => setTimeout(r, 5));
assert.ok(win.__sent.some((m) => m.type === "ERROR" && m.requestId === "bad"));

win.__listeners.message[0](event({ type: "CLEAR" }));
assert.equal(received, null);

win.__listeners.message[0](event({ type: "INJECT", payload: "{}" }, "https://evil.example"));
await new Promise((r) => setTimeout(r, 5));
assert.equal(received, null, "untrusted origin must be ignored");

bridge.announceReady();
assert.ok(win.__sent.some((m) => m.type === "READY"));

unsub();
bridge.destroy();
assert.equal(win.RWROPS_STASH, undefined);
assert.equal(win.__listeners.message.length, 0);
console.log("stashBridge: bridge lifecycle ok");

/* ── Transferable (ArrayBuffer) + language ── */
assert.equal(STASH_VERSION, 2);
assert.equal(normalizePayload(new TextEncoder().encode("{}")).kind, "buffer");
assert.equal(normalizePayload(new TextEncoder().encode("{}").buffer).kind, "buffer");
const fromBuffer = await resolveSnapshot(new TextEncoder().encode(JSON.stringify(SNAP)).buffer);
assert.equal(fromBuffer.snapshot.meta.account, "ACCUTRON3");
assert.equal(extractLang({ data: SNAP, lang: "cn" }), "cn");
assert.equal(extractLang(SNAP, "ru"), "ru");
assert.equal(extractLang(SNAP), null);
console.log("stashBridge: transferable + lang extraction ok");

{
  const win = fakeWin();
  const langs = [];
  const bridge = createStashBridge({
    win, parent: win.parent, allowedOrigins: ["https://parent.example"],
    onLangChange: (l) => langs.push(l),
  });
  await new Promise((r) => setTimeout(r, 5));
  let got = null;
  bridge.subscribe((s) => { got = s; });

  // Transferable buffer with a language hint on the wrapper.
  const buf = new TextEncoder().encode(JSON.stringify(SNAP)).buffer;
  win.__listeners.message[0]({
    data: { channel: STASH_CHANNEL, type: "INJECT", requestId: "buf-1", payload: buf, lang: "cn" },
    origin: "https://parent.example", source: win.parent,
  });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(got?.injectedLang, "cn");
  assert.equal(got?.meta.account, "ACCUTRON3");
  const ack = win.__sent.find((m) => m.type === "ACK" && m.requestId === "buf-1");
  assert.equal(ack.meta.lang, "cn");

  // Host switches language via SET_LANG.
  win.__listeners.message[0]({
    data: { channel: STASH_CHANNEL, type: "SET_LANG", lang: "de" },
    origin: "https://parent.example", source: win.parent,
  });
  assert.deepEqual(langs, ["de"]);

  // Page announces its own change back to the host.
  bridge.api.notifyLangChanged("fr");
  assert.ok(win.__sent.some((m) => m.type === "LANG_CHANGED" && m.lang === "fr"));

  bridge.destroy();
  console.log("stashBridge: injected lang + SET_LANG + LANG_CHANGED ok");
}

console.log("stashBridge: all tests passed");
