import { useState } from "react";
import { Icon } from "@iconify/react";
import { useAsset } from "../assetLoader.jsx";
import { navigateTo } from "../hashRouter.js";
import { withPackage } from "../dataSource.js";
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
  // Coverage squares often overlap. The red legend chip names them, and a
  // label on every centre adds only noise.
  if (marker.category === "radio") return "";
  return "";
}

function isPoint(category) {
  return !MARKER_TYPES[category]?.zone;
}

function resolveVehicle(marker, data) {
  if (marker.category !== "vehicle" || !marker.entityKey) return null;
  const vehicle = data?.vehicle?.[marker.entityKey];
  if (!vehicle) return null;
  const turrets = Array.isArray(vehicle.turrets) ? vehicle.turrets : [];
  const weaponKey = turrets
    .map((turret) => turret?.weapon_key)
    .find((key) => key && data?.weapon?.[key]) || turrets[0]?.weapon_key || null;
  const weapon = weaponKey ? data?.weapon?.[weaponKey] : null;
  return {
    vehicle,
    vehicleKey: marker.entityKey,
    weapon,
    weaponKey,
    iconFile: weapon?.hud_icon_filename
      || weapon?.hud_icon?.filename
      || vehicle.hud_icon_filename
      || vehicle.hud_icon?.filename
      || null,
    name: vehicle.name || weapon?.name || marker.name,
    weaponName: weapon?.name || weaponKey,
  };
}

function entityPath(type, key) {
  return `/params/${type}/${encodeURIComponent(key)}`;
}

function TooltipLink({ type, itemKey, children, onNavigate }) {
  const path = entityPath(type, itemKey);
  return (
    <a
      href={withPackage(path)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        navigateTo(path);
        onNavigate?.();
      }}
      style={{ color: "var(--accent)", textDecoration: "none", fontSize: 11, whiteSpace: "nowrap" }}
    >
      {children}
    </a>
  );
}

function MarkerTooltip({ marker, info, t, translate, onClose }) {
  const meta = MARKER_TYPES[marker.category];
  const title = info?.name ? (translate(info.name) || info.name) : (translate(marker.name) || marker.name);
  const hasVehicleLink = !!info?.vehicleKey;
  const hasWeaponLink = !!info?.weaponKey;

  return (
    <div
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      style={{
        position: "absolute",
        width: 250,
        maxWidth: "min(70vw, 250px)",
        padding: "9px 10px",
        background: "rgba(12, 14, 20, 0.97)",
        border: `1px solid ${meta.color}`,
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
        color: "var(--text-primary)",
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        lineHeight: 1.45,
        zIndex: 80,
        pointerEvents: "auto",
      }}
    >
      <div style={{ color: meta.color, fontWeight: 700, fontSize: 12, marginBottom: 3 }}>
        {title || t(meta.labelKey)}
      </div>
      <div style={{ color: "var(--text-muted)", fontSize: 10 }}>{t(meta.labelKey)}</div>
      {marker.entityKey && (
        <code style={{
          display: "block", marginTop: 5, color: "var(--text-secondary)",
          wordBreak: "break-all", fontSize: 10,
        }}>
          {marker.entityKey}
        </code>
      )}
      {info?.weaponKey && (
        <div style={{ marginTop: 6, color: "var(--text-muted)", fontSize: 10 }}>
          {t("map_marker_weapon")}:&nbsp;
          <span style={{ color: "var(--text-secondary)" }}>
            {translate(info.weaponName) || info.weaponName}
          </span>
        </div>
      )}
      {(hasVehicleLink || hasWeaponLink) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8, paddingTop: 7, borderTop: "1px solid var(--border-subtle)" }}>
          {hasVehicleLink && (
            <TooltipLink type="vehicle" itemKey={info.vehicleKey} onNavigate={onClose}>
              {t("map_marker_link_vehicle")} →
            </TooltipLink>
          )}
          {hasWeaponLink && (
            <TooltipLink type="weapon" itemKey={info.weaponKey} onNavigate={onClose}>
              {t("map_marker_link_weapon")} →
            </TooltipLink>
          )}
        </div>
      )}
    </div>
  );
}

function textUnits(text) {
  let units = 0;
  for (const char of String(text || "")) units += char.codePointAt(0) > 255 ? 1.35 : 0.78;
  return units;
}

/* Vehicle names extend to the right of their icon. In a dense map (xmas0
 * has >100 spawn points) every name at once is unreadable, so place a label
 * only when it does not cover another one. The hover panel still carries the
 * name for every vehicle, and zooming splits labels apart because labelScale
 * shrinks their map-space footprint. */
function visibleVehicleLabels(points, data, translate, labelScale) {
  const placed = [];
  const visible = new Set();
  for (const marker of points) {
    if (marker.category !== "vehicle") continue;
    const info = resolveVehicle(marker, data);
    const label = translate(info?.name || marker.name) || info?.name || marker.name;
    if (!label) continue;
    const width = textUnits(label) * labelScale;
    const height = 1.7 * labelScale;
    const rect = {
      x1: marker.cx + 2.0,
      x2: marker.cx + 2.0 + width,
      y1: marker.cy - height / 2,
      y2: marker.cy + height / 2,
    };
    if (placed.some((other) => (
      rect.x1 < other.x2 && rect.x2 > other.x1
      && rect.y1 < other.y2 && rect.y2 > other.y1
    ))) continue;
    placed.push(rect);
    visible.add(marker.id);
  }
  return visible;
}

function MarkerPoint({ marker, data, t, translate, pointScale, showName }) {
  const [hovered, setHovered] = useState(false);
  const meta = MARKER_TYPES[marker.category];
  const info = resolveVehicle(marker, data);
  const iconUrl = useAsset(info?.iconFile ? info.iconFile : null);
  const isVehicle = marker.category === "vehicle";
  const isSpawn = marker.category === "spawn";
  const isCrate = marker.category === "crate";
  const isDot = isSpawn || isCrate;
  const size = isVehicle ? 24 : isSpawn ? 7 : isCrate ? 9 : 19;
  const label = isVehicle && showName
    ? (translate(info?.name || marker.name) || info?.name || marker.name)
    : "";
  const tooltipAbove = marker.cy > 35;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "absolute",
        left: `${marker.cx}%`,
        top: `${marker.cy}%`,
        width: 0,
        height: 0,
        zIndex: hovered ? 60 : 2,
      }}
    >
      <div
        style={{
          position: "absolute", left: 0, top: 0,
          width: size, height: size,
          transform: `translate(-50%, -50%) scale(${pointScale})`,
          transformOrigin: "center",
          display: "flex", alignItems: "center", justifyContent: "center",
          borderRadius: isCrate ? 1 : "50%",
          background: isVehicle ? "transparent" : isDot ? meta.color : "rgba(7, 8, 11, 0.9)",
          border: isVehicle ? "none" : isDot ? "1.5px solid rgba(7, 8, 11, 0.9)" : `1.5px solid ${meta.color}`,
          boxShadow: isVehicle ? "none" : isDot ? "0 0 0 1px rgba(7, 8, 11, 0.12)" : "0 1px 4px rgba(0,0,0,0.45)",
          color: meta.color,
          opacity: marker.disabled ? 0.55 : 1,
          pointerEvents: "auto",
          cursor: "help",
        }}
      >
        {isVehicle && iconUrl
          ? (
            <img
              src={iconUrl}
              alt=""
              draggable={false}
              style={{
                maxWidth: size, maxHeight: size,
                width: "auto", height: "auto",
                objectFit: "contain", imageRendering: "pixelated",
                display: "block", userSelect: "none",
                filter: "drop-shadow(0 1px 1px rgba(0, 0, 0, 0.45))",
              }}
            />
          )
          : !isDot && <Icon aria-hidden="true" icon={marker.icon} style={{ fontSize: isVehicle ? 20 : 12 }} />}
      </div>

      {label && (
        <div style={{
          // The label lives inside the zoomed map container. Scaling its own
          // font down keeps it readable, but a fixed 14px `left` still gets
          // multiplied by the outer zoom (at 600% the name drifted 84px away
          // from its icon). Compensate so the gap is always 14 screen pixels.
          position: "absolute", left: 14 * pointScale, top: 0,
          transform: `translateY(-50%) scale(${pointScale})`,
          transformOrigin: "left center",
          color: "#fff",
          fontFamily: "var(--font-mono)",
          fontSize: 10,
          fontWeight: 700,
          lineHeight: 1.2,
          whiteSpace: "nowrap",
          textShadow: "0 1px 2px rgba(0,0,0,0.95), 0 0 5px rgba(0,0,0,0.8)",
          pointerEvents: "auto",
        }}>
          {label}
        </div>
      )}

      {hovered && (() => {
        // The tooltip is inside the lightbox's zoomed map wrapper. Without
        // compensating, a 250px panel becomes 250px * zoom (1500px at 600%)
        // and its 14px anchor gap drifts away from the marker. Scale the whole
        // panel back by pointScale and derive every offset in screen pixels.
        const scale = pointScale;
        const leftEdge = marker.cx < 25;
        const rightEdge = marker.cx > 75;
        const centered = !leftEdge && !rightEdge;
        const gap = 14 * scale;
        return (
          <div style={{
            position: "absolute",
            left: centered ? -125 * scale : leftEdge ? 0 : "auto",
            right: rightEdge ? 0 : undefined,
            top: tooltipAbove ? undefined : gap,
            bottom: tooltipAbove ? gap : undefined,
            transform: `scale(${scale})`,
            transformOrigin: `${rightEdge ? "right" : "left"} ${tooltipAbove ? "bottom" : "top"}`,
            zIndex: 80,
          }}>
            <MarkerTooltip marker={marker} info={info} t={t} translate={translate} onClose={() => setHovered(false)} />
          </div>
        );
      })()}
    </div>
  );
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
  data,
  aspectRatio = 1,
  labelScale = 1,
  pointScale = 1,
}) {
  const active = (markers || []).filter((marker) => visible[marker.category] !== false
    && MARKER_TYPES[marker.category]);
  const zones = active.filter((marker) => MARKER_TYPES[marker.category].zone);
  const points = active.filter((marker) => isPoint(marker.category));
  const labeledVehicles = visibleVehicleLabels(points, data, translate, labelScale);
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
            const dashed = marker.disabled;
            return (
              <g key={`zone-${marker.id}`}>
                {marker.shape === "circle" ? (
                  <circle
                    cx={marker.cx}
                    cy={marker.cy}
                    r={Math.max(0.15, marker.width / 2)}
                    fill={meta.color}
                    fillOpacity={0.04}
                    stroke={meta.color}
                    strokeWidth={1.6}
                    strokeOpacity={0.95}
                    vectorEffect="non-scaling-stroke"
                  />
                ) : (
                  <rect
                    x={marker.x}
                    y={marker.y}
                    width={Math.max(0.15, marker.width)}
                    height={Math.max(0.15, marker.height)}
                    fill={meta.color}
                    fillOpacity={marker.category === "capture" ? 0.12 : marker.category === "radio" ? 0.045 : 0.08}
                    stroke={meta.color}
                    strokeWidth={marker.category === "radio" ? 1.6 : 1.4}
                    strokeOpacity={marker.category === "radio" ? 0.95 : 0.95}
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

      {points.map((marker) => (
        <MarkerPoint
          key={`point-${marker.category}-${marker.id}`}
          marker={marker}
          data={data}
          t={t}
          translate={translate}
          pointScale={pointScale}
          showName={labeledVehicles.has(marker.id)}
        />
      ))}
    </div>
  );
}
