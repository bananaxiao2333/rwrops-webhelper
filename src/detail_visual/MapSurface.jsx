import { Icon } from "@iconify/react";
import { MARKER_TYPES, MARKER_TYPE_ORDER } from "../mapOverlay.js";

function markerCounts(markers) {
  const counts = {};
  for (const marker of markers) counts[marker.category] = (counts[marker.category] || 0) + 1;
  return counts;
}

export function MarkerLegend({ markers, visible, onToggle, t }) {
  const counts = markerCounts(markers);
  const categories = MARKER_TYPE_ORDER.filter((category) => counts[category]);
  if (categories.length === 0) return null;

  return (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center",
      padding: "9px 10px",
      borderTop: "1px solid var(--border-subtle)",
      background: "var(--bg-base)",
    }}>
      <span style={{
        color: "var(--text-dim)", fontSize: "var(--font-xxs)",
        fontFamily: "var(--font-mono)", letterSpacing: "0.12em",
        textTransform: "uppercase", marginRight: 2,
      }}>
        {t("map_marker_legend")}
      </span>
      {categories.map((category) => {
        const meta = MARKER_TYPES[category];
        const active = visible[category] !== false;
        const Tag = onToggle ? "button" : "span";
        return (
          <Tag
            key={category}
            type={onToggle ? "button" : undefined}
            onClick={onToggle ? () => onToggle(category) : undefined}
            aria-pressed={onToggle ? active : undefined}
            style={{
              display: "inline-flex", alignItems: "center", gap: 5,
              padding: "3px 7px",
              border: `1px solid ${active ? meta.color : "var(--border-subtle)"}`,
              background: active ? "var(--bg-surface)" : "transparent",
              color: active ? "var(--text-primary)" : "var(--text-dim)",
              fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
              lineHeight: 1.2, cursor: onToggle ? "pointer" : "default",
              opacity: active ? 1 : 0.55,
              transition: "border-color var(--dur-fast) var(--ease-smooth), opacity var(--dur-fast) var(--ease-smooth)",
            }}
          >
            <span style={{
              width: 7, height: 7, borderRadius: "50%", flexShrink: 0,
              background: active ? meta.color : "var(--text-dim)",
            }} />
            {t(meta.labelKey)}
            <span style={{ color: "var(--text-dim)" }}>{counts[category]}</span>
          </Tag>
        );
      })}
    </div>
  );
}

function zoneLabel(marker, t, translate) {
  if (marker.category === "capture") {
    const name = translate(marker.name) || marker.name;
    return marker.disabled ? t("map_capture_uncapturable", name) : name;
  }
  // Coverage circles often overlap. The purple legend chip names them, and a
  // label on every centre adds only noise.
  if (marker.category === "radio") return "";
  return "";
}

function pointTitle(marker, t, translate) {
  const meta = MARKER_TYPES[marker.category];
  const label = marker.name ? translate(marker.name) || marker.name : t(meta.labelKey);
  return `${t(meta.labelKey)} · ${label}`;
}

function isPoint(category) {
  return !MARKER_TYPES[category]?.zone;
}

export default function MapSurface({
  baseUrl,
  heightUrl,
  maskUrl,
  rawUrl,
  opacities,
  markers,
  visible,
  showLabels = true,
  t,
  translate,
  aspectRatio = 1,
  labelScale = 1,
  pointScale = 1,
}) {
  const active = (markers || []).filter((marker) => visible[marker.category] !== false
    && MARKER_TYPES[marker.category]);
  const zones = active.filter((marker) => MARKER_TYPES[marker.category].zone);
  const points = active.filter((marker) => isPoint(marker.category));
  const images = [
    { key: "map", url: baseUrl, opacity: opacities?.map ?? 1, pixelated: false },
    { key: "height", url: heightUrl, opacity: opacities?.height ?? 0, pixelated: true },
    { key: "mask", url: maskUrl, opacity: opacities?.mask ?? 0, pixelated: true },
    { key: "objects", url: rawUrl, opacity: opacities?.objects ?? 0, pixelated: false },
  ].filter((layer) => layer.url && layer.opacity > 0.001);

  return (
    <div style={{
      position: "relative",
      width: "100%",
      aspectRatio: String(aspectRatio || 1),
      overflow: "hidden",
      background: "var(--bg-void)",
      isolation: "isolate",
    }}>
      {images.map((layer) => (
        <img
          key={layer.key}
          src={layer.url}
          alt=""
          draggable={false}
          style={{
            position: "absolute", inset: 0,
            width: "100%", height: "100%",
            objectFit: "contain",
            imageRendering: layer.pixelated ? "pixelated" : "auto",
            opacity: layer.opacity,
            transition: "opacity var(--dur-fast) var(--ease-smooth)",
            userSelect: "none",
          }}
        />
      ))}

      {zones.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
        >
          {zones.map((marker) => {
            const meta = MARKER_TYPES[marker.category];
            const dashed = marker.category === "radio" || marker.disabled;
            return (
              <g key={`zone-${marker.id}`}>
                {marker.shape === "circle" ? (
                  <circle
                    cx={marker.cx}
                    cy={marker.cy}
                    r={Math.max(0.15, marker.width / 2)}
                    fill={meta.color}
                    fillOpacity={0.06}
                    stroke={meta.color}
                    strokeWidth={1.4}
                    strokeOpacity={0.9}
                    strokeDasharray="5 5"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : (
                  <rect
                    x={marker.x}
                    y={marker.y}
                    width={Math.max(0.15, marker.width)}
                    height={Math.max(0.15, marker.height)}
                    fill={meta.color}
                    fillOpacity={marker.category === "capture" ? 0.12 : 0.08}
                    stroke={meta.color}
                    strokeWidth={1.4}
                    strokeOpacity={0.95}
                    strokeDasharray={dashed ? "5 4" : undefined}
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {marker.category === "capture" && (
                  <>
                    <path
                      d={`M ${marker.x} ${marker.y + 2.2} L ${marker.x} ${marker.y} L ${marker.x + 2.2} ${marker.y}`}
                      fill="none" stroke={meta.color} strokeWidth={2.2} vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={`M ${marker.x + marker.width - 2.2} ${marker.y} L ${marker.x + marker.width} ${marker.y} L ${marker.x + marker.width} ${marker.y + 2.2}`}
                      fill="none" stroke={meta.color} strokeWidth={2.2} vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={`M ${marker.x} ${marker.y + marker.height - 2.2} L ${marker.x} ${marker.y + marker.height} L ${marker.x + 2.2} ${marker.y + marker.height}`}
                      fill="none" stroke={meta.color} strokeWidth={2.2} vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={`M ${marker.x + marker.width - 2.2} ${marker.y + marker.height} L ${marker.x + marker.width} ${marker.y + marker.height} L ${marker.x + marker.width} ${marker.y + marker.height - 2.2}`}
                      fill="none" stroke={meta.color} strokeWidth={2.2} vectorEffect="non-scaling-stroke"
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {showLabels && zones.map((marker) => {
        const meta = MARKER_TYPES[marker.category];
        const label = zoneLabel(marker, t, translate);
        if (!label) return null;
        return (
          <div
            key={`label-${marker.id}`}
            title={label}
            style={{
              position: "absolute",
              left: `${marker.cx}%`,
              top: `${marker.y}%`,
              transform: `translate(-50%, 0) scale(${labelScale})`,
              transformOrigin: "top center",
              padding: "2px 6px",
              background: "rgba(7, 8, 11, 0.82)",
              border: `1px solid ${meta.color}`,
              color: meta.color,
              fontSize: 10,
              lineHeight: 1.35,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              letterSpacing: "0.04em",
              whiteSpace: "nowrap",
              pointerEvents: "auto",
              maxWidth: "min(70%, 280px)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              zIndex: 3,
            }}
          >
            {label}
          </div>
        );
      })}

      {points.map((marker) => {
        const meta = MARKER_TYPES[marker.category];
        const title = pointTitle(marker, t, translate);
        const isSpawn = marker.category === "spawn";
        const isCrate = marker.category === "crate";
        const isDot = isSpawn || isCrate;
        const size = isSpawn ? 7 : isCrate ? 9 : 19;
        return (
          <div
            key={`point-${marker.category}-${marker.id}`}
            title={title}
            style={{
              position: "absolute",
              left: `${marker.cx}%`,
              top: `${marker.cy}%`,
              width: size,
              height: size,
              transform: `translate(-50%, -50%) scale(${pointScale})`,
              transformOrigin: "center",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: isCrate ? 1 : "50%",
              background: isDot ? meta.color : "rgba(7, 8, 11, 0.9)",
              border: isDot ? "1.5px solid rgba(7, 8, 11, 0.9)" : `1.5px solid ${meta.color}`,
              boxShadow: isDot ? "0 0 0 1px rgba(7, 8, 11, 0.12)" : "0 1px 4px rgba(0,0,0,0.45)",
              color: meta.color,
              opacity: marker.disabled ? 0.55 : 1,
              pointerEvents: "auto",
              cursor: "help",
              zIndex: 2,
            }}
          >
            {!isDot && (
              <Icon aria-hidden="true" icon={marker.icon} style={{ fontSize: 12 }} />
            )}
          </div>
        );
      })}
    </div>
  );
}
