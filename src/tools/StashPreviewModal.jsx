/* ───────────────────────────────────────────────────
 *  StashPreviewModal.jsx — load & preview a RWR stash snapshot
 *  · accepts .json / .csv via click or drag & drop
 *  · shows snapshot meta + every item with icon, qty and game price
 *  · lets the user append to or replace the current stall
 * ─────────────────────────────────────────────────── */
import { useMemo, useState, useRef, useEffect } from "react";
import { Icon } from "@iconify/react";
import { useItemIcon } from "../assetLoader.jsx";
import { toStallItems } from "../stashImport.js";

function Thumb({ item }) {
  const url = useItemIcon(item);
  // Keep the source URL with the measured size; a stale measurement for a
  // previous icon is therefore simply ignored, no effect needed.
  const [measured, setMeasured] = useState(null);
  const ready = measured && measured.url === url;
  return (
    <span style={{ width: 34, height: 34, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {url
        ? <img crossOrigin="anonymous" src={url} alt=""
            onLoad={(e) => {
              const el = e.currentTarget;
              const nw = el.naturalWidth || 1, nh = el.naturalHeight || 1;
              const s = Math.min(34 / nw, 34 / nh);
              setMeasured({ url, w: Math.max(1, Math.round(nw * s)), h: Math.max(1, Math.round(nh * s)) });
            }}
            style={ready
              ? { width: measured.w, height: measured.h, imageRendering: "pixelated", display: "block" }
              : { maxWidth: 34, maxHeight: 34, width: "auto", height: "auto", imageRendering: "pixelated", display: "block" }} />
        : <span style={{ color: "var(--text-dim)", fontSize: 16, opacity: 0.35 }}>?</span>}
    </span>
  );
}

function MetaCell({ label, value }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      <span style={{ fontSize: "var(--font-xxs)", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
      <span style={{ fontSize: "var(--font-sm)", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value || "—"}</span>
    </div>
  );
}

export default function StashPreviewModal({ snapshot, data, translate, t, isMobile, onPickFile, onFile, onApply, onClose }) {
  const [mode, setMode] = useState("append");
  const [dragOver, setDragOver] = useState(false);
  const dialogRef = useRef(null);

  // Focus the dialog and support Escape — the Stall generator has no dialog
  // helper of its own, and keyboard users must be able to leave this modal.
  useEffect(() => {
    dialogRef.current?.focus?.();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const mapped = useMemo(
    () => (snapshot && data ? toStallItems(snapshot, data, translate) : null),
    [snapshot, data, translate],
  );

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    onFile(e.dataTransfer.files?.[0]);
  };

  const M = isMobile;
  const panelStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--accent)",
    width: "100%",
    maxWidth: M ? "94vw" : 760,
    maxHeight: M ? "92dvh" : "88vh",
    display: "flex",
    flexDirection: "column",
    animation: M ? "slide-up 0.2s var(--ease-out) both" : "scale-in 0.2s var(--ease-out) both",
    fontFamily: "var(--font-mono)",
  };

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 260, background: "var(--bg-deep)", display: "flex", alignItems: "center", justifyContent: "center", animation: "fade-in 0.15s ease both" }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t("tools_stall_stash_title")}
        onClick={(e) => e.stopPropagation()}
        style={panelStyle}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: M ? "14px 16px" : "16px 22px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <Icon aria-hidden="true" icon="ph:package-open" width={M ? 20 : 22} height={M ? 20 : 22} style={{ color: "var(--accent)" }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: "var(--accent)", fontWeight: 700, fontSize: "var(--font-md)", letterSpacing: "0.02em" }}>{t("tools_stall_stash_title")}</div>
            <div style={{ color: "var(--text-muted)", fontSize: "var(--font-xs)", marginTop: 2 }}>{t("tools_stall_stash_hint")}</div>
          </div>
          <button type="button" onClick={onClose} aria-label={t("tools_stall_stash_close")}
            style={{ background: "transparent", border: "1px solid var(--border-mid)", color: "var(--text-muted)", cursor: "pointer", fontSize: "var(--font-base)", padding: "4px 10px" }}>
            ✕
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: "auto", padding: M ? "14px 16px" : "18px 22px" }}>
          {!snapshot ? (
            /* Empty state — drop zone */
            <div
              onClick={onPickFile}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPickFile(); } }}
              style={{
                border: `2px dashed ${dragOver ? "var(--accent)" : "var(--border-mid)"}`,
                background: dragOver ? "var(--accent-subtle)" : "var(--bg-base)",
                padding: M ? "48px 20px" : "64px 24px",
                textAlign: "center", cursor: "pointer", transition: "border-color var(--dur-fast) ease, background var(--dur-fast) ease",
              }}
            >
              <Icon aria-hidden="true" icon="ph:file-arrow-up" width={44} height={44} style={{ color: dragOver ? "var(--accent)" : "var(--text-dim)" }} />
              <div style={{ color: "var(--text-primary)", fontSize: "var(--font-md)", fontWeight: 600, marginTop: 12 }}>{t("tools_stall_stash_pick")}</div>
              <div style={{ color: "var(--text-muted)", fontSize: "var(--font-sm)", marginTop: 6 }}>{t("tools_stall_stash_drop")}</div>
              <div style={{ color: "var(--text-dim)", fontSize: "var(--font-xs)", marginTop: 14, fontFamily: "var(--font-mono)" }}>.json · .csv</div>
            </div>
          ) : (
            <>
              {/* Snapshot meta */}
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${M ? 2 : 4}, minmax(0, 1fr))`, gap: M ? 12 : 20, padding: M ? "2px 0 16px" : "2px 0 20px", borderBottom: "1px solid var(--border-subtle)" }}>
                <MetaCell label={t("tools_stall_stash_account")} value={snapshot.meta.account} />
                <MetaCell label={t("tools_stall_stash_server")} value={snapshot.meta.server} />
                <MetaCell label={t("tools_stall_stash_kinds")} value={snapshot.meta.uniqueItems ?? snapshot.items.length} />
                <MetaCell label={t("tools_stall_stash_units")} value={snapshot.meta.totalItems ?? snapshot.items.reduce((n, i) => n + i.amount, 0)} />
                <MetaCell label={t("tools_stall_stash_time")} value={snapshot.meta.capturedLocal} />
                <MetaCell label={t("tools_stall_stash_price")} value={snapshot.format.toUpperCase()} />
              </div>

              {/* Unmatched warning */}
              {mapped && mapped.unmatched.length > 0 && (
                <div style={{ marginTop: 12, padding: "8px 12px", border: "1px solid var(--danger)", color: "var(--danger)", fontSize: "var(--font-xs)" }}>
                  {t("tools_stall_stash_unmatched", mapped.unmatched.length)}
                </div>
              )}

              {/* Item list */}
              <div style={{ marginTop: 14, display: "flex", flexDirection: "column" }}>
                {(mapped?.items || []).map((si) => (
                  <div key={si.key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 4px", borderBottom: "1px solid var(--border-subtle)" }}>
                    <Thumb item={data?.[si.type]?.[si.id]} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ color: "var(--text-primary)", fontSize: "var(--font-sm)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{si.name}</div>
                      <div style={{ color: "var(--text-muted)", fontSize: "var(--font-xxs)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{si.key}</div>
                    </div>
                    <span style={{ color: "var(--accent)", fontSize: "var(--font-sm)", fontFamily: "var(--font-mono)", whiteSpace: "nowrap" }}>×{si.quantity}</span>
                    <span style={{ color: "var(--text-secondary)", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", whiteSpace: "nowrap", minWidth: 56, textAlign: "right" }}>{si.price ? si.price.toLocaleString() : "—"}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {snapshot && (
          <div style={{ flexShrink: 0, borderTop: "1px solid var(--border-subtle)", padding: M ? "12px 16px" : "14px 22px", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ color: "var(--text-muted)", fontSize: "var(--font-xs)" }}>{t("tools_stall_stash_mode")}</span>
              <button type="button" onClick={() => setMode("append")}
                style={{ padding: "6px 12px", background: mode === "append" ? "var(--accent)" : "transparent", border: "1px solid var(--accent)", color: mode === "append" ? "var(--bg-deep)" : "var(--accent)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                {t("tools_stall_stash_append")}
              </button>
              <button type="button" onClick={() => setMode("replace")}
                style={{ padding: "6px 12px", background: mode === "replace" ? "var(--danger)" : "transparent", border: "1px solid var(--danger)", color: mode === "replace" ? "#fff" : "var(--danger)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                {t("tools_stall_stash_replace")}
              </button>
              <span style={{ flex: 1 }} />
              <button type="button" onClick={onPickFile}
                style={{ padding: "6px 12px", background: "transparent", border: "1px solid var(--border-mid)", color: "var(--text-secondary)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)" }}>
                {t("tools_stall_stash_pick")}
              </button>
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button type="button" onClick={onClose}
                style={{ padding: M ? "10px 18px" : "7px 18px", background: "transparent", border: "1px solid var(--border-mid)", color: "var(--text-muted)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: "var(--font-sm)" }}>
                {t("tools_stall_stash_cancel")}
              </button>
              <button type="button" onClick={() => onApply(snapshot, mode)} disabled={!mapped || mapped.items.length === 0}
                style={{ padding: M ? "10px 18px" : "7px 18px", background: "var(--accent)", border: "none", color: "var(--bg-deep)", cursor: mapped?.items.length ? "pointer" : "not-allowed", fontFamily: "var(--font-mono)", fontSize: "var(--font-sm)", fontWeight: 700, opacity: mapped?.items.length ? 1 : 0.5 }}>
                {t("tools_stall_stash_import", mapped?.items.length ?? 0)}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
