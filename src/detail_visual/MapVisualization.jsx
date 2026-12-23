import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import { useAsset, useAssetState } from "../assetLoader.jsx";
import { useData } from "../DataContext.jsx";
import { useI18n } from "../i18n.jsx";
import { navigateTo } from "../hashRouter.js";
import { withPackage } from "../dataSource.js";
import { MARKER_TYPE_ORDER, useMapMarkers } from "../mapOverlay.js";
import MapSurface, { MarkerLegend } from "./MapSurface.jsx";
import MapLightbox from "./MapLightbox.jsx";
import VizFrame from "./VizFrame";

function resolveRef(entry, data) {
  const raw = entry.file || entry.key || "";
  const ref = raw.replace(/\.\w+$/, "");
  const parts = ref.split(".");
  const type = parts.length > 1 ? parts[parts.length - 1] : null;
  const itemKey = raw;

  let itemData = null;
  if (type && data?.[type]) {
    itemData = data[type][itemKey] || null;
    if (!itemData) {
      for (const [k, v] of Object.entries(data[type])) {
        if (k === itemKey || k === ref || k.startsWith(ref + ".")) {
          itemData = v;
          break;
        }
      }
    }
  }

  return { ref, type, itemKey, itemData };
}

function MapItemList({ items, label, icon, data }) {
  const [open, setOpen] = useState(false);
  const { translate } = useI18n();
  if (!items || items.length === 0) return null;

  const specific = items
    .map((entry) => ({ entry, resolved: resolveRef(entry, data) }))
    .filter(({ resolved }) => resolved.type && !resolved.ref.startsWith("all_"));

  if (specific.length === 0) return null;

  return (
    <div style={{ borderTop: "1px solid var(--border-subtle)" }}>
      <div
        onClick={() => setOpen((o) => !o)}
        style={{
          padding: "7px 14px",
          fontSize: "var(--font-sm)", fontWeight: 700,
          color: open ? "var(--accent)" : "var(--text-muted)",
          textTransform: "uppercase", letterSpacing: "0.1em",
          cursor: "pointer", userSelect: "none",
          display: "flex", alignItems: "center", gap: 6,
          transition: "color var(--dur-fast) var(--ease-smooth), background var(--dur-fast) var(--ease-smooth)",
        }}
        onMouseEnter={(e) => { if (!open) e.currentTarget.style.background = "var(--bg-base)"; }}
        onMouseLeave={(e) => { if (!open) e.currentTarget.style.background = "transparent"; }}
      >
        <span style={{ fontSize: 10, color: open ? "var(--accent)" : "var(--text-dim)", transition: "transform 0.15s ease", transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>
          ▶
        </span>
        {icon}
        <span>{label}</span>
        <span style={{ color: "var(--text-dim)", fontSize: 9, fontFamily: "var(--font-mono)" }}>({specific.length})</span>
      </div>
      {open && (
        <div style={{
          display: "flex", flexDirection: "column", gap: 0,
          padding: "0 10px 8px 14px",
          fontFamily: "var(--font-mono)",
        }}>
          {specific.map(({ resolved }, i) => {
            const name = resolved.itemData
              ? translate(resolved.itemData.name || "") || resolved.itemData.key || resolved.ref
              : resolved.ref;
            return (
              <a
                key={i}
                href={withPackage(`/params/${resolved.type}/${resolved.itemKey}`)}
                onClick={(e) => {
                  e.preventDefault();
                  // Was `window.location.hash = "#/params/…"`, which under
                  // BrowserRouter only changes the fragment — the route reads
                  // the pathname, so these links did nothing.
                  navigateTo(`/params/${resolved.type}/${resolved.itemKey}`);
                }}
                style={{
                  display: "flex", alignItems: "baseline", gap: 8,
                  padding: "5px 8px",
                  cursor: "pointer", textDecoration: "none",
                  color: "var(--text-primary)",
                  borderLeft: "2px solid var(--border-subtle)",
                  transition: "border-color var(--dur-fast) var(--ease-smooth), background var(--dur-fast) var(--ease-smooth)",
                  fontSize: "var(--font-sm)",
                  animation: `fade-in 0.2s ease ${i * 0.03}s both`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderLeftColor = "var(--accent)";
                  e.currentTarget.style.background = "var(--bg-base)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderLeftColor = "var(--border-subtle)";
                  e.currentTarget.style.background = "transparent";
                }}
              >
                <span style={{ color: "var(--accent)", fontWeight: 700, flexShrink: 0 }}>
                  {name}
                </span>
                <span style={{ color: "var(--text-dim)", fontSize: 8, flexShrink: 0 }}>
                  {resolved.ref}
                </span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OpacitySlider({ value, onChange, label }) {
  const pct = Math.round(value * 100);
  const active = pct > 0;
  const color = "var(--accent)";
  return (
    <label style={{
      display: "flex", alignItems: "center", gap: 6,
      cursor: "pointer",
      color: active ? color : "var(--text-dim)",
      fontFamily: "var(--font-mono)",
      fontSize: "var(--font-base)",
      letterSpacing: "0.06em",
      transition: "color var(--dur-fast) var(--ease-smooth)",
    }}>
      <div style={{
        position: "relative",
        width: 64, height: 14,
        borderRadius: 6,
        background: "var(--bg-deep)",
        border: "1px solid var(--border-subtle)",
        flexShrink: 0,
        transition: "border-color var(--dur-fast) var(--ease-smooth)",
      }}
        onMouseEnter={(e) => { e.currentTarget.style.borderColor = "color"; }}
        onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border-subtle)"; }}
      >
        <div style={{
          position: "absolute", top: 0, left: 0, height: "100%",
          width: `${pct}%`,
          borderRadius: 6,
          background: active
            ? color
            : "transparent",
          transition: "width 0.08s ease",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", top: "50%", left: `${pct}%`,
          transform: "translate(-50%, -50%)",
          width: 10, height: 10,
          borderRadius: "50%",
          background: active ? color : "var(--text-muted)",
          boxShadow: active ? `0 0 6px ${color}` : "none",
          transition: "left 0.08s ease, background var(--dur-fast) var(--ease-smooth), box-shadow var(--dur-fast) var(--ease-smooth)",
          pointerEvents: "none",
        }} />
        <input
          type="range" min={0} max={100} step={1}
          value={pct}
          onChange={(e) => onChange(e.target.value / 100)}
          style={{
            position: "absolute", inset: 0, width: "100%", height: "100%",
            opacity: 0, cursor: "pointer", margin: 0,
          }}
        />
      </div>
      <span style={{ minWidth: 28 }}>{label}</span>
      <span style={{ color: "var(--text-muted)", minWidth: 20, fontFamily: "var(--font-mono)" }}>{pct}%</span>
    </label>
  );
}

function StackedMapView({ mapEntry }) {
  const { t, translate } = useI18n();
  const { data } = useData();
  const base = useAssetState(mapEntry?.hud_icon_filename);
  const height = useAssetState(mapEntry?.heightmap);
  const mask = useAssetState(mapEntry?.mask_image);
  const objects = useAssetState(mapEntry?.objects_svg);
  // Active artwork layers plus the layers map_config explicitly enables: an
  // include_layer can be display:none in the editor file (map1's capture
  // zones are), while spawns and crates live in sibling layers that are
  // displayed at runtime.
  const includeLayers = useMemo(
    () => (mapEntry?.include_layers || []).map((layer) => layer?.name).filter(Boolean),
    [mapEntry],
  );
  const markers = useMapMarkers(objects.url, includeLayers);

  const [opacities, setOpacities] = useState({ map: 1.0, height: 0.25, mask: 0.25, objects: 0 });
  // Keep the first view readable. Spawns, capture areas and radio coverage are
  // the map's tactical skeleton; the denser vehicle / crate / support layers
  // are one click away in the legend.
  const [visible, setVisible] = useState(() => Object.fromEntries(MARKER_TYPE_ORDER.map((kind) => [
    kind,
    ["capture", "radio", "spawn", "vehicle", "extraction"].includes(kind),
  ])));
  const [showLabels, setShowLabels] = useState(true);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const setOpacity = (key, val) => setOpacities((p) => ({ ...p, [key]: val }));
  const toggleMarker = (category) => setVisible((current) => ({
    ...current,
    [category]: current[category] === false,
  }));

  const layers = [];
  if (base.url) layers.push({ key: "map", label: t("map_label"), url: base.url });
  if (height.url) layers.push({ key: "height", label: t("height_label"), url: height.url });
  if (mask.url) layers.push({ key: "mask", label: t("mask"), url: mask.url });
  if (objects.url) layers.push({ key: "objects", label: t("map_objects_raw"), url: objects.url });

  /* Declared in the data but not in the asset pool. These used to render as a
   * broken <img> stretched across the whole map — name them instead. */
  const unavailable = [
    { key: "mask", label: t("mask"), state: mask },
    { key: "objects", label: t("objects_svg"), state: objects },
  ].filter(({ state }) => state.missing);

  const hasSurface = base.url || height.url || mask.url || objects.url;
  if (!hasSurface && unavailable.length === 0) return null;

  const mapTitle = (mapEntry?.key || "").replace(/_/g, ".").toUpperCase() || "MAP";
  const markerCount = markers.markers?.length || 0;

  return (
    <div>
      <div style={{
        display: "flex", flexWrap: "wrap", gap: 8,
        padding: "8px 10px",
        borderBottom: "1px solid var(--border-subtle)",
        background: "var(--bg-base)",
      }}>
        {layers.map((layer, i) => (
          <div key={layer.key} style={{ animation: `fade-in 0.25s ease ${0.08 * i}s both` }}>
            <OpacitySlider
              label={layer.label}
              value={opacities[layer.key]}
              onChange={(v) => setOpacity(layer.key, v)}
            />
          </div>
        ))}
        {unavailable.map(({ key, label }) => (
          <span
            key={key}
            title={t("layer_unavailable")}
            style={{
              display: "inline-flex", alignItems: "center", gap: 4,
              padding: "2px 7px",
              fontSize: "var(--font-xxs)", fontWeight: 700,
              color: "var(--text-dim)",
              background: "var(--bg-deep)",
              border: "1px dashed var(--border-subtle)",
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              alignSelf: "center",
            }}
          >
            <Icon aria-hidden="true" icon="mdi:image-off-outline" style={{ fontSize: 11 }} />
            {label}
          </span>
        ))}
        <div style={{ flex: 1, minWidth: 0 }} />
        <button
          type="button"
          onClick={() => setShowLabels((value) => !value)}
          aria-pressed={showLabels}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            padding: "3px 8px",
            border: `1px solid ${showLabels ? "var(--accent)" : "var(--border-subtle)"}`,
            background: showLabels ? "var(--accent-subtle)" : "transparent",
            color: showLabels ? "var(--accent)" : "var(--text-dim)",
            fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
            cursor: "pointer",
          }}
        >
          <Icon aria-hidden="true" icon="mdi:label-outline" style={{ fontSize: 12 }} />
          {t("map_marker_labels")}
        </button>
        <span style={{
          fontSize: "var(--font-sm)", color: "var(--text-dim)",
          fontFamily: "var(--font-mono)", letterSpacing: "0.1em",
          alignSelf: "center",
          display: "flex", alignItems: "center", gap: 4,
        }}>
          <Icon aria-hidden="true" icon="mdi:layers" style={{ fontSize: 12 }} />
          {t("overlay")}
        </span>
      </div>

      <div style={{ padding: "10px", background: "var(--bg-base)" }}>
        <div
          onClick={() => setLightboxOpen(true)}
          style={{
            position: "relative",
            width: "min(100%, 78vh)",
            margin: "0 auto",
            cursor: "zoom-in",
          }}
        >
          <MapSurface
            baseUrl={base.url}
            heightUrl={height.url}
            maskUrl={mask.url}
            rawUrl={objects.url}
            opacities={opacities}
            markers={markers.markers || []}
            visible={visible}
            showLabels={showLabels}
            t={t}
            translate={translate}
            data={data}
            aspectRatio={markers.width / markers.height}
          />
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); setLightboxOpen(true); }}
            aria-label={t("map_lightbox_open")}
            style={{
              position: "absolute", top: 8, right: 8,
              display: "inline-flex", alignItems: "center", gap: 5,
              padding: "5px 8px",
              border: "1px solid var(--accent)",
              background: "rgba(7, 8, 11, 0.82)",
              color: "var(--accent)",
              fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
              cursor: "zoom-in",
            }}
          >
            <Icon aria-hidden="true" icon="mdi:arrow-expand-all" style={{ fontSize: 13 }} />
            {t("map_lightbox_open")}
          </button>
        </div>

        {markers.status === "loading" && (
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
            padding: "9px 10px", color: "var(--text-muted)",
            fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
          }}>
            <Icon aria-hidden="true" icon="mdi:loading" style={{ fontSize: 14, animation: "spin 1s linear infinite" }} />
            {t("map_marker_loading")}
          </div>
        )}
        {markers.status === "error" && (
          <div style={{
            padding: "9px 10px", color: "var(--danger)",
            fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
          }}>
            {t("map_marker_error")}
          </div>
        )}
        {markers.status === "ready" && markerCount === 0 && (
          <div style={{
            padding: "9px 10px", color: "var(--text-dim)",
            fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
          }}>
            {t("map_marker_empty")}
          </div>
        )}
      </div>

      <MarkerLegend
        markers={markers.markers || []}
        visible={visible}
        t={t}
        onToggle={toggleMarker}
      />

      <MapLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={`${t("map_lightbox_title")} · ${mapTitle}`}
        baseUrl={base.url}
        heightUrl={height.url}
        maskUrl={mask.url}
        rawUrl={objects.url}
        opacities={opacities}
        markers={markers.markers || []}
        visible={visible}
        showLabels={showLabels}
        onToggle={toggleMarker}
        t={t}
        translate={translate}
        data={data}
        width={markers.width}
        height={markers.height}
      />
    </div>
  );
}

export default function MapVisualization({ item }) {
  const { data } = useData();
  const baseMapUrl = useAsset(item?.hud_icon_filename);
  const heightUrl = useAsset(item?.heightmap);
  const maskUrl = useAsset(item?.mask_image);
  const frame = useAssetState(item?.frame_image);
  const [splitOpen, setSplitOpen] = useState(false);
  const { t } = useI18n();

  const isMap =
    item &&
    ("frame_image" in item || "heightmap" in item || "mask_image" in item);

  if (!isMap) return null;

  const displayLabel = (item.key || "").replace(/_/g, ".").toUpperCase() || "MAP";
  const hasStacked = baseMapUrl || heightUrl || maskUrl;
  const hasFrame = !!frame.url;
  const categories = [
    { key: "vehicles", label: t("vehicles"), icon: <Icon aria-hidden="true" icon="mdi:truck" style={{ fontSize: "var(--font-base)" }} />, items: item.vehicles },
    { key: "weapons", label: t("weapons"), icon: <Icon aria-hidden="true" icon="mdi:sword-cross" style={{ fontSize: "var(--font-base)" }} />, items: item.weapons },
    { key: "projectiles", label: t("projectiles_label"), icon: <Icon aria-hidden="true" icon="mdi:missile" style={{ fontSize: "var(--font-base)" }} />, items: item.projectiles },
    { key: "calls", label: t("calls_label"), icon: <Icon aria-hidden="true" icon="mdi:radio-tower" style={{ fontSize: "var(--font-base)" }} />, items: item.calls },
    { key: "carry_items", label: t("carry_items"), icon: <Icon aria-hidden="true" icon="mdi:package-variant-closed" style={{ fontSize: "var(--font-base)" }} />, items: item.carry_items },
  ];

  return (
    <VizFrame icon="mdi:map" title={`${t("map_label")} · ${displayLabel}`} lead={t("viz_lead_map")}>
      {hasStacked && <StackedMapView mapEntry={item} />}

      {hasFrame && (
        <div style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <div
            onClick={() => setSplitOpen((o) => !o)}
            style={{
              padding: "8px 14px",
              fontSize: "var(--font-base)", fontWeight: 700,
              color: splitOpen ? "var(--accent)" : "var(--text-muted)",
              textTransform: "uppercase", letterSpacing: "0.1em",
              cursor: "pointer", userSelect: "none",
              display: "flex", alignItems: "center", gap: 6,
              transition: "color var(--dur-fast) var(--ease-smooth), background var(--dur-fast) var(--ease-smooth)",
              background: splitOpen ? "var(--bg-base)" : "transparent",
            }}
            onMouseEnter={(e) => { if (!splitOpen) e.currentTarget.style.background = "var(--bg-base)"; }}
            onMouseLeave={(e) => { if (!splitOpen) e.currentTarget.style.background = "transparent"; }}
          >
            <span style={{ fontSize: 10, color: splitOpen ? "var(--accent)" : "var(--text-dim)", transition: "transform 0.15s ease", transform: splitOpen ? "rotate(90deg)" : "rotate(0deg)" }}>
              ▶
            </span>
            <Icon aria-hidden="true" icon="mdi:image-frame" style={{ fontSize: "var(--font-sm)" }} />
            <span>{t("frame")}</span>
          </div>
          {splitOpen && (
            <div style={{ padding: "0 10px 10px" }}>
              <img
                src={frame.url}
                alt={t("frame")}
                style={{
                  width: "100%", height: "auto",
                  border: "1px solid var(--border-mid)",
                  imageRendering: "pixelated",
                }}
              />
            </div>
          )}
        </div>
      )}

      {categories.map((cat) => (
        <MapItemList key={cat.key} items={cat.items} label={cat.label} icon={cat.icon} data={data} />
      ))}
    </VizFrame>
  );
}
