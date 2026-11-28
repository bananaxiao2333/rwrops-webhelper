/**
 * stashBridge.js — let an embedding (parent) page push a RWR stash snapshot
 * into this app, which is usually running inside an <iframe>.
 *
 * Why a bridge instead of a URL parameter?
 *  - A snapshot is ~10 KB of text. Putting it in a query string bloats every
 *    navigation and leaks into analytics/referrers. postMessage keeps the data
 *    out of the URL and works even after the page has finished loading.
 *  - The parent can inject again at any time (live refresh) without a reload.
 *
 * Channel contract (all messages have `channel: "rwrops:stash"`):
 *
 *   parent → app   { type: "PING" }                     probe readiness
 *   parent → app   { type: "INJECT", payload, requestId? }
 *   parent → app   { type: "CLEAR" }
 *
 *   app → parent   { type: "READY", version }           on install / on PING
 *   app → parent   { type: "ACK", requestId?, meta }    data accepted
 *   app → parent   { type: "ERROR", requestId?, error } parse failed
 *
 * `payload` accepts three shapes:
 *   1. a JSON/CSV string  — parsed by parseStash (format auto-detected)
 *   2. a plain object     — a snapshot object; JSON-round-tripped through
 *                           parseStash so validation stays in one place
 *   3. { url: "https://…" } — fetched, then parsed (needs CORS on that host)
 *
 * The app also exposes `window.RWROPS_STASH` so a same-origin parent can call
 * `iframe.contentWindow.RWROPS_STASH.inject(snapshot)` directly instead of
 * using postMessage. Both paths converge on the same resolver + subscriber.
 */

import { parseStash } from "./stashImport.js";

export const STASH_CHANNEL = "rwrops:stash";
export const STASH_VERSION = 1;

/* ── payload normalization ────────────────────────────────────────────── */

/** Classify an incoming payload without doing any async work. */
export function normalizePayload(payload) {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    if (typeof payload.url === "string" && payload.url.trim()) {
      return { kind: "url", value: payload.url.trim() };
    }
    // A wrapper like { data: "..." } or { data: {...} } is convenient for the
    // parent; unwrap it so callers can pass either style.
    if ("data" in payload) return normalizePayload(payload.data);
    // Anything else object-shaped is treated as an already-parsed snapshot.
    return { kind: "object", value: payload };
  }
  if (typeof payload === "string" && payload.trim()) {
    return { kind: "text", value: payload };
  }
  throw new Error("EMPTY_PAYLOAD");
}

/**
 * Resolve any supported payload into a normalized snapshot.
 * @param {*} payload
 * @param {{ fetchImpl?: Function }} [opts]
 * @returns {Promise<{snapshot: Object, format: string}>}
 */
export async function resolveSnapshot(payload, opts = {}) {
  const impl = opts.fetchImpl || (typeof fetch === "function" ? fetch : null);
  const norm = normalizePayload(payload);

  let text;
  if (norm.kind === "text") {
    text = norm.value;
  } else if (norm.kind === "object") {
    text = JSON.stringify(norm.value);
  } else {
    if (!impl) throw new Error("FETCH_UNAVAILABLE");
    const resp = await impl(norm.value);
    if (!resp || !resp.ok) {
      throw new Error(`FETCH_FAILED_${resp ? resp.status : "NO_RESPONSE"}`);
    }
    text = await resp.text();
  }

  const snapshot = parseStash(text);
  return { snapshot, format: snapshot.format };
}

/* ── origin trust ─────────────────────────────────────────────────────── */

/**
 * Parse the allowlist from an explicit option, a global set before app boot,
 * or `?stashOrigins=` (comma separated). Falls back to same-origin only —
 * a host that wants to embed cross-origin must opt in explicitly.
 */
export function resolveAllowedOrigins(opts = {}) {
  const win = opts.win || (typeof window !== "undefined" ? window : null);
  const raw =
    opts.allowedOrigins ??
    (win?.RWROPS_STASH_ALLOWED_ORIGINS) ??
    (() => {
      if (!win) return null;
      try {
        return new URLSearchParams(win.location.search).get("stashOrigins");
      } catch {
        return null;
      }
    })();

  if (raw == null || raw === "") {
    return win?.location?.origin ? [win.location.origin] : [];
  }
  const list = Array.isArray(raw) ? raw : String(raw).split(",");
  return list.map((s) => String(s).trim()).filter(Boolean);
}

export function isTrustedSource(event, allowedOrigins, selfWindow) {
  // Only the embedding frame may drive the app — never a random window that
  // happens to know the channel name.
  if (selfWindow && event.source && event.source !== selfWindow.parent) return false;
  const origin = event.origin || (event.source?.location?.origin ?? "");
  if (!origin) return false;
  return allowedOrigins.includes("*") || allowedOrigins.includes(origin);
}

/* ── bridge factory ───────────────────────────────────────────────────── */

/**
 * Install the bridge. Returns a handle with `destroy`, `inject`, `clear`, and
 * `subscribe`. Pure enough to unit-test with injected window/parent mocks.
 *
 * @param {Object} cfg
 * @param {Function} cfg.onSnapshot   called with the normalized snapshot
 * @param {Function} [cfg.onClear]
 * @param {Object}   [cfg.win]        window-like object (default: global window)
 */
export function createStashBridge(cfg = {}) {
  const win = cfg.win || (typeof window !== "undefined" ? window : null);
  if (!win) throw new Error("NO_WINDOW");

  const parentWin = cfg.parent || win.parent || win;
  const post = cfg.post || ((msg) => parentWin.postMessage?.(msg, "*"));
  const allowedOrigins = resolveAllowedOrigins({ allowedOrigins: cfg.allowedOrigins, win });
  const fetchImpl = cfg.fetchImpl;

  const subscribers = new Set();
  const onSnapshot = typeof cfg.onSnapshot === "function" ? cfg.onSnapshot : null;
  const onClear = typeof cfg.onClear === "function" ? cfg.onClear : null;
  let lastSnapshot = null;
  let ready = false;

  function emit(msg) {
    post({ channel: STASH_CHANNEL, ...msg });
  }

  function announceReady() {
    ready = true;
    emit({ type: "READY", version: STASH_VERSION, allowedOrigins });
  }

  function publish(snapshot) {
    lastSnapshot = snapshot;
    if (snapshot) onSnapshot?.(snapshot);
    else onClear?.();
    subscribers.forEach((fn) => {
      try { fn(snapshot); } catch { /* a broken subscriber must not block others */ }
    });
  }

  async function inject(payload, requestId) {
    try {
      const { snapshot } = await resolveSnapshot(payload, { fetchImpl });
      publish(snapshot);
      emit({
        type: "ACK",
        requestId,
        meta: {
          account: snapshot.meta.account,
          server: snapshot.meta.server,
          capturedLocal: snapshot.meta.capturedLocal,
          kinds: snapshot.meta.uniqueItems ?? snapshot.items.length,
          units: snapshot.meta.totalItems ?? snapshot.items.reduce((n, i) => n + i.amount, 0),
        },
      });
      return snapshot;
    } catch (err) {
      emit({ type: "ERROR", requestId, error: String(err?.message || err) });
      throw err;
    }
  }

  function clear() {
    lastSnapshot = null;
    onClear?.();
    subscribers.forEach((fn) => { try { fn(null); } catch { /* ignore */ } });
  }

  function subscribe(fn) {
    subscribers.add(fn);
    // Replay a snapshot that arrived before React mounted (direct-call path).
    if (lastSnapshot) {
      try { fn(lastSnapshot); } catch { /* ignore */ }
    }
    return () => subscribers.delete(fn);
  }

  function onMessage(event) {
    const msg = event?.data;
    if (!msg || msg.channel !== STASH_CHANNEL) return;
    if (!isTrustedSource(event, allowedOrigins, win)) return;

    switch (msg.type) {
      case "PING":
        announceReady();
        break;
      case "INJECT":
        // Fire and forget: errors are reported back via an ERROR message.
        inject(msg.payload, msg.requestId).catch(() => {});
        break;
      case "CLEAR":
        clear();
        emit({ type: "READY", version: STASH_VERSION, cleared: true });
        break;
      default:
        break;
    }
  }

  win.addEventListener?.("message", onMessage);

  // Global API for same-origin parents that prefer a direct function call.
  const api = {
    version: STASH_VERSION,
    inject,
    clear,
    isReady: () => ready,
    subscribe,
    configure: (next) => {
      if (Array.isArray(next?.allowedOrigins)) {
        allowedOrigins.splice(0, allowedOrigins.length, ...next.allowedOrigins);
      }
    },
  };
  const previousGlobal = win.RWROPS_STASH;
  win.RWROPS_STASH = api;

  // Announce once the current task finishes, giving the parent's listener a
  // chance to attach even if it creates the iframe and listens synchronously.
  const readyTimer = setTimeout(announceReady, 0);

  function destroy() {
    clearTimeout(readyTimer);
    win.removeEventListener?.("message", onMessage);
    subscribers.clear();
    if (win.RWROPS_STASH === api) {
      if (previousGlobal) win.RWROPS_STASH = previousGlobal;
      else delete win.RWROPS_STASH;
    }
  }

  return { destroy, inject, clear, subscribe, announceReady, allowedOrigins, api };
}
