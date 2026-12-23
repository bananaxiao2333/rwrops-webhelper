import { useEffect, useState } from "react";

/* ── Map marker model ──────────────────────────────────────────────────
 * RWR ships the map editor SVG in the package, not a marker list. The
 * interesting things in it are the layers whose names say bases, spawns,
 * vehicles, crates and extraction points; the rest is scenery. These helpers
 * turn that document into a small, cacheable list of markers the map view can
 * draw without dragging the 8 MB object artwork into the page.
 */

export const MARKER_TYPES = {
  capture: {
    color: "#f5a623",
    icon: "mdi:flag-variant-outline",
    labelKey: "map_marker_capture",
    zone: true,
  },
  radio: {
    color: "#ef4444",
    icon: "mdi:radio-tower",
    labelKey: "map_marker_radio",
    zone: true,
  },
  spawn: {
    color: "#22d3ee",
    icon: "mdi:account",
    labelKey: "map_marker_spawn",
  },
  vehicle: {
    color: "#60a5fa",
    icon: "mdi:car",
    labelKey: "map_marker_vehicle",
  },
  crate: {
    color: "#4ade80",
    icon: "mdi:package-variant-closed",
    labelKey: "map_marker_crate",
  },
  extraction: {
    color: "#fb7185",
    icon: "mdi:exit-run",
    labelKey: "map_marker_extraction",
  },
  support: {
    color: "#facc15",
    icon: "mdi:shield-star-outline",
    labelKey: "map_marker_support",
  },
};

export const MARKER_TYPE_ORDER = [
  "capture", "radio", "spawn", "vehicle", "crate", "extraction", "support",
];

const INKSCAPE_NS = "http://www.inkscape.org/namespaces/inkscape";
const SHAPE_SELECTOR = "rect,path,polygon,polyline,circle,ellipse";
/* mrl_manager.as blocks a call when abs(x) < 100 and abs(z) < 100, so the
 * jamming area is a 200 x 200 metre square. Map object coordinates are
 * metre-space; the same number is the half-size on the 2048-unit map page. */
const RADIO_RADIUS_UNITS = 100;
const PURPLE = /#(800080|8b008b|a020f0|c1007b|8000ff|ff00ff)/i;
const YELLOW = /#(ffff00|fcff00)/i;

export function parseMarkerDesc(desc) {
  const out = {};
  for (const part of String(desc ?? "").split(/[;\n]/)) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim().toLowerCase().replace(/\s+/g, "_");
    if (key) out[key] = part.slice(eq + 1).trim();
  }
  return out;
}

/* The same tiny rectangles appear twice in some editor files (the copy used
 * to author the map and the copy exported for playing). Only one should be a
 * marker, otherwise the dot is painted twice and the count lies. */
function markerCategoryFor(layerName, style, desc) {
  const layer = String(layerName ?? "").toLowerCase();
  const css = String(style ?? "").toLowerCase();
  const meta = parseMarkerDesc(desc);
  const leaf = layer.split("/").pop() || "";

  if (leaf.includes("safezone")) {
    if (PURPLE.test(css)) return "radio";
    if (YELLOW.test(css)) return "capture";
  }

  if ((leaf.includes("bases") || leaf === "bases") && (meta.name || meta.capturable !== undefined)) {
    return "capture";
  }

  if (leaf === "extraction" || leaf.endsWith("extraction")) return "extraction";

  if (leaf === "vehicles" || leaf === "vehicle") {
    const key = String(meta.key || "");
    // Deco cars and cover props are scenery placed with the vehicle object,
    // not player-spawnable vehicles. They would swamp the actual spawn points.
    if (/^(deco_|cover\d*\.)/i.test(key)) return null;
    return "vehicle";
  }

  if (leaf === "crates" || leaf === "crate") return "crate";

  if (leaf === "armory" || leaf.includes("weapon_rack") || leaf === "stash") return "support";

  if (leaf === "spawnpoints" || leaf === "spawnpoints" || leaf === "spawn" || leaf === "spawpoints") {
    return "spawn";
  }

  const type = String(meta.type || "").toLowerCase();
  if (type === "stash" || type === "weapon_rack" || type === "armory") return "support";

  return null;
}

export { markerCategoryFor };

function layerPath(el) {
  const names = [];
  let node = el;
  while (node) {
    const label = node.getAttributeNS?.(INKSCAPE_NS, "label") || node.getAttribute?.("inkscape:label");
    if (label && node.getAttributeNS?.(INKSCAPE_NS, "groupmode") === "layer") names.push(label);
    node = node.parentElement;
  }
  return names.reverse();
}

/* Only the outermost layer's display flag is a real on/off. The small marker
 * sublayers (layer1/vehicles, layer1/spawnpoints) are routinely left hidden
 * in the editor file while the game still draws them — map_xmas0 is a clear
 * example. Looking at every ancestor hid all of those markers. */
function topLayer(el) {
  let node = el;
  let top = null;
  while (node) {
    const label = node.getAttributeNS?.(INKSCAPE_NS, "label") || node.getAttribute?.("inkscape:label");
    if (label && node.getAttributeNS?.(INKSCAPE_NS, "groupmode") === "layer") top = node;
    node = node.parentElement;
  }
  return top;
}

function isTopLayerHidden(el) {
  const top = topLayer(el);
  if (!top) return false;
  const css = String(top.getAttribute?.("style") || "").replace(/\s+/g, "");
  return css.includes("display:none") || css.includes("visibility:hidden");
}

function isElementHidden(el) {
  const css = String(el.getAttribute?.("style") || "").replace(/\s+/g, "");
  return css.includes("display:none") || css.includes("visibility:hidden");
}

function isIncluded(layers, includes) {
  if (!includes.length) return false;
  return includes.some((inc) => layers === inc || layers.startsWith(inc + "/") || layers.endsWith("/" + inc));
}

function iconFor(category, meta) {
  const key = String(meta.key || "").toLowerCase();
  if (category === "capture") return "mdi:flag-variant-outline";
  if (category === "radio") return "mdi:radio-tower";
  if (category === "support") return "mdi:shield-star-outline";
  if (category === "extraction") return "mdi:exit-run";
  if (category === "crate") return "mdi:package-variant-closed";
  if (category === "vehicle") {
    if (/radar|jammer/.test(key)) return "mdi:radio-tower";
    if (/heli|air/.test(key)) return "mdi:helicopter";
    if (/boat/.test(key)) return "mdi:ferry";
    if (/armory|truck|bus|truck/.test(key)) return "mdi:truck";
    if (/tank|apc/.test(key)) return "mdi:tank";
    return "mdi:car";
  }
  return MARKER_TYPES[category]?.icon || "mdi:map-marker";
}

function markerName(category, meta, id) {
  if (category === "capture") return meta.name || (meta.capturable === "0" ? "Base" : "Capture zone");
  if (category === "radio") return meta.name || "Radio coverage";
  if (category === "vehicle") {
    return meta.key || meta.tag || meta.type || "Vehicle spawn";
  }
  if (category === "crate") return meta.tag || meta.name || "Supply crate";
  if (category === "support") return meta.type || meta.name || "Support";
  if (category === "extraction") return "Extraction";
  if (category === "spawn") return "Spawn";
  return id || category;
}

function displayName(category, meta) {
  if (category === "vehicle") {
    return String(meta.key || meta.tag || "vehicle").replace(/\.vehicle$/i, "").replace(/_/g, " ");
  }
  if (category === "capture" || category === "radio") return meta.name || "";
  if (category === "crate") return meta.tag || meta.name || "";
  if (category === "support") return meta.type || meta.name || "";
  return "";
}

function normalizeBox(points, width, height) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const w = Math.max(...xs) - x;
  const h = Math.max(...ys) - y;
  return {
    x: (x / width) * 100,
    y: (y / height) * 100,
    width: (w / width) * 100,
    height: (h / height) * 100,
    cx: ((x + w / 2) / width) * 100,
    cy: ((y + h / 2) / height) * 100,
  };
}

/* Wedge the marker list into the tiny, stable shape stored in the cache. */
export function collectMarkers(svgDocument, includeLayers = []) {
  const root = svgDocument?.documentElement;
  if (!root) return { width: 2048, height: 2048, markers: [] };

  const width = Number.parseFloat(root.getAttribute("width")) || 2048;
  const height = Number.parseFloat(root.getAttribute("height")) || 2048;
  const includes = includeLayers.filter(Boolean);

  if (typeof document === "undefined") return { width, height, markers: [] };

  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:-99999px;top:0;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.appendChild(document.importNode(root, true));
  host.appendChild(svg);
  document.body.appendChild(host);

  const markers = [];
  const seen = new Set();

  try {
    const shapes = svg.querySelectorAll(SHAPE_SELECTOR);
    for (const el of shapes) {
      const layers = layerPath(el);
      const layerName = layers.join("/");
      // `include_layer` can name a layer the editor leaves display:none
      // (map1's bases.default is the common case). Those still have to be
      // parsed. Hidden mode/editor leftovers that no map_config enables stay
      // out of the overlay.
      const explicitlyIncluded = isIncluded(layerName, includes);
      if (!explicitlyIncluded && isTopLayerHidden(el)) continue;
      if (isElementHidden(el)) continue;

      const style = el.getAttribute("style") || "";
      const desc = (el.textContent || "").replace(/\s+/g, " ").trim();
      const category = markerCategoryFor(layerName, style, desc);
      if (!category) continue;

      const meta = parseMarkerDesc(desc);
      let box;
      try {
        const local = el.getBBox();
        if (!local || (!local.width && !local.height)) continue;
        const ctm = el.getCTM();
        if (!ctm) continue;
        const corners = [
          [local.x, local.y],
          [local.x + local.width, local.y],
          [local.x + local.width, local.y + local.height],
          [local.x, local.y + local.height],
        ].map(([x, y]) => ({
          x: ctm.a * x + ctm.c * y + ctm.e,
          y: ctm.b * x + ctm.d * y + ctm.f,
        }));
        box = normalizeBox(corners, width, height);
      } catch {
        continue;
      }

      // Objects outside the page are editor palettes and must not become
      // markers at the edge of the map.
      if (box.cx < -0.5 || box.cx > 100.5 || box.cy < -0.5 || box.cy > 100.5) continue;

      const display = displayName(category, meta);
      const key = category === "capture"
        ? `capture:${String(display).toLowerCase()}`
        : `${category}:${display}:${Math.round(box.cx * 10)}:${Math.round(box.cy * 10)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const fallback = markerName(category, meta, el.getAttribute("id"));
      const entityKey = meta.key || (category === "vehicle" && /\./.test(String(meta.tag || "")) ? meta.tag : null);
      markers.push({
        id: el.getAttribute("id") || `${category}-${markers.length}`,
        category,
        ...box,
        label: display || fallback,
        name: display || fallback,
        entityKey,
        detail: desc,
        icon: iconFor(category, meta),
        disabled: String(meta.capturable || "") === "0",
      });

      if (category === "vehicle" && /radio_jammer|radar/i.test(String(meta.key || meta.tag || ""))) {
        const radius = (RADIO_RADIUS_UNITS / width) * 100;
        const radioKey = `radio:${Math.round(box.cx * 10)}:${Math.round(box.cy * 10)}`;
        if (!seen.has(radioKey)) {
          seen.add(radioKey);
          markers.push({
            id: `radio-${el.getAttribute("id") || markers.length}`,
            category: "radio",
            shape: "square",
            x: box.cx - radius,
            y: box.cy - radius,
            width: radius * 2,
            height: radius * 2,
            cx: box.cx,
            cy: box.cy,
            label: "Radio coverage",
            name: "Radio coverage",
            detail: desc,
            icon: "mdi:radio-tower",
            disabled: false,
          });
        }
      }
    }
  } finally {
    host.remove();
  }

  markers.sort((a, b) => MARKER_TYPE_ORDER.indexOf(a.category) - MARKER_TYPE_ORDER.indexOf(b.category));
  return { width, height, markers };
}

const cache = new Map();

export function loadMapMarkers(url, includeLayers = []) {
  if (!url) return Promise.resolve({ width: 2048, height: 2048, markers: [], error: null });
  const includes = includeLayers.filter(Boolean);
  const cacheKey = `${url}|${includes.join(",")}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const promise = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`map markers [${response.status}]`);
      return response.text();
    })
    .then((text) => {
      const parsed = new DOMParser().parseFromString(text, "image/svg+xml");
      if (parsed.querySelector("parsererror")) throw new Error("invalid map SVG");
      return collectMarkers(parsed, includes);
    })
    .catch((error) => {
      cache.delete(cacheKey);
      throw error;
    });

  cache.set(cacheKey, promise);
  return promise;
}

const EMPTY = { width: 2048, height: 2048, markers: [], error: null, status: "idle", key: "" };

export function useMapMarkers(url, includeLayers = []) {
  const includesKey = includeLayers.filter(Boolean).join("|");
  const key = url ? `${url}|${includesKey}` : "";
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    loadMapMarkers(url, includesKey ? includesKey.split("|") : [])
      .then((result) => {
        if (alive) setState({ ...result, status: "ready", error: null, key });
      })
      .catch((error) => {
        if (alive) setState({ ...EMPTY, status: "error", error: error.message || "map markers", key });
      });
    return () => { alive = false; };
  }, [url, includesKey, key]);

  if (!url) return { ...EMPTY, status: "idle", key: "" };
  if (state.key !== key) return { ...EMPTY, status: "loading", key };
  return state;
}
