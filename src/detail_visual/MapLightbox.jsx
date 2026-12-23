import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@iconify/react";
import { useDialogA11y } from "../useDialogA11y.js";
import MapSurface, { MarkerLegend } from "./MapSurface.jsx";

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const clampZoom = (zoom) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

export default function MapLightbox({
  open,
  onClose,
  title,
  baseUrl,
  heightUrl,
  maskUrl,
  rawUrl,
  opacities,
  markers,
  visible,
  showLabels,
  onToggle,
  t,
  translate,
  data,
  width = 2048,
  height = 2048,
}) {
  const dialogRef = useDialogA11y(open, onClose);
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const stage = stageRef.current;
    if (!stage) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const rect = stage.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const px = event.clientX - centerX;
      const py = event.clientY - centerY;
      setView((current) => {
        const next = clampZoom(current.zoom * (event.deltaY < 0 ? 1.18 : 1 / 1.18));
        if (next === current.zoom) return current;
        const ratio = next / current.zoom;
        if (next <= MIN_ZOOM) return { zoom: MIN_ZOOM, x: 0, y: 0 };
        return {
          zoom: next,
          x: px - (px - current.x) * ratio,
          y: py - (py - current.y) * ratio,
        };
      });
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [open]);

  const zoomBy = (factor) => {
    setView((current) => {
      const next = clampZoom(current.zoom * factor);
      if (next === current.zoom) return current;
      if (next <= MIN_ZOOM) return { zoom: MIN_ZOOM, x: 0, y: 0 };
      const ratio = next / current.zoom;
      return { zoom: next, x: current.x * ratio, y: current.y * ratio };
    });
  };

  const reset = () => setView({ zoom: 1, x: 0, y: 0 });

  const onPointerDown = (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (view.zoom <= 1) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: view.x,
      originY: view.y,
    };
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setView((current) => ({
      ...current,
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY),
    }));
  };

  const endDrag = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const onDoubleClick = () => {
    setView((current) => (current.zoom > 1.5
      ? { zoom: 1, x: 0, y: 0 }
      : { zoom: 2, x: 0, y: 0 }));
  };

  if (!open) return null;

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget && event.button === 0) onClose(); }}
      style={{
        position: "fixed", inset: 0, zIndex: 320,
        background: "var(--bg-deep)",
        display: "flex", flexDirection: "column",
        animation: "fade-in 0.15s ease both",
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1, outline: "none" }}
      >
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "12px clamp(14px, 2vw, 28px)",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-base)",
          flexShrink: 0,
        }}>
          <Icon aria-hidden="true" icon="mdi:map-outline" style={{ color: "var(--accent)", fontSize: 22 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              color: "var(--text-primary)", fontSize: "var(--font-md)", fontWeight: 700,
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>
              {title}
            </div>
            <div style={{ color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)", marginTop: 2 }}>
              {t("map_lightbox_hint")}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            <button
              type="button" onClick={() => zoomBy(1 / 1.35)} disabled={view.zoom <= MIN_ZOOM}
              aria-label={t("map_lightbox_zoom_out")}
              style={{
                width: 34, height: 34, background: "var(--bg-base)",
                border: "1px solid var(--border-mid)", color: view.zoom <= MIN_ZOOM ? "var(--text-dim)" : "var(--text-primary)",
                cursor: view.zoom <= MIN_ZOOM ? "default" : "pointer", fontSize: 20, lineHeight: 1,
              }}
            >−</button>
            <span style={{
              minWidth: 56, textAlign: "center", color: "var(--accent)",
              fontFamily: "var(--font-mono)", fontSize: "var(--font-sm)",
            }}>{Math.round(view.zoom * 100)}%</span>
            <button
              type="button" onClick={() => zoomBy(1.35)} disabled={view.zoom >= MAX_ZOOM}
              aria-label={t("map_lightbox_zoom_in")}
              style={{
                width: 34, height: 34, background: "var(--bg-base)",
                border: "1px solid var(--border-mid)", color: view.zoom >= MAX_ZOOM ? "var(--text-dim)" : "var(--text-primary)",
                cursor: view.zoom >= MAX_ZOOM ? "default" : "pointer", fontSize: 20, lineHeight: 1,
              }}
            >+</button>
            <button
              type="button" onClick={reset}
              aria-label={t("map_lightbox_reset")}
              style={{
                height: 34, padding: "0 9px", marginLeft: 4,
                background: "transparent", border: "1px solid var(--border-mid)",
                color: "var(--text-muted)", cursor: "pointer",
                fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)",
              }}
            >{t("map_lightbox_reset")}</button>
            <button
              type="button" onClick={onClose}
              aria-label={t("map_lightbox_close")}
              style={{
                width: 34, height: 34, marginLeft: 4,
                background: "transparent", border: "1px solid var(--border-mid)",
                color: "var(--text-primary)", cursor: "pointer", fontSize: 18, lineHeight: 1,
              }}
            >✕</button>
          </div>
        </div>

        <div
          ref={stageRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={onDoubleClick}
          style={{
            position: "relative", flex: 1, minHeight: 0, overflow: "hidden",
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "var(--bg-void)",
            touchAction: "none",
            cursor: view.zoom > 1 ? (dragging ? "grabbing" : "grab") : "default",
            userSelect: "none",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "min(92vw, calc(100dvh - 170px))",
              maxWidth: "100%",
              aspectRatio: `${width} / ${height}`,
              transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})`,
              transformOrigin: "center",
              transition: dragging ? "none" : "transform 0.15s var(--ease-out)",
            }}
          >
            <MapSurface
              baseUrl={baseUrl}
              heightUrl={heightUrl}
              maskUrl={maskUrl}
              rawUrl={rawUrl}
              opacities={opacities}
              markers={markers}
              visible={visible}
              showLabels={showLabels}
              t={t}
              translate={translate}
              data={data}
              aspectRatio={width / height}
              labelScale={Math.min(1, 1 / view.zoom)}
              pointScale={Math.min(1, 1 / view.zoom)}
            />
          </div>
        </div>

        <div style={{ flexShrink: 0, background: "var(--bg-base)" }}>
          <MarkerLegend markers={markers} visible={visible} t={t} onToggle={onToggle} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
