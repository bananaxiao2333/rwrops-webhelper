/* ───────────────────────────────────────────────────
 *  StashViewer.jsx — tool page: upload a stash snapshot (JSON / CSV) and
 *  inspect it in the same full-featured panel used by the bridge route.
 *  · click / drag & drop, format auto-detected by parseStash
 *  · reuses StashPanel (embedded) so search / sort / detail / i18n all work
 * ─────────────────────────────────────────────────── */
import { useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { useI18n } from "../i18n.jsx";
import { parseStash } from "../stashImport.js";
import StashPanel from "../StashPanel.jsx";

export default function StashViewer() {
  const { t } = useI18n();
  const fileRef = useRef(null);
  const [snapshot, setSnapshot] = useState(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const isMobile = typeof window !== "undefined" && window.innerWidth <= 768;

  const readFile = async (file) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const text = await file.text();
      const parsed = parseStash(text);
      setSnapshot(parsed);
      setFileName(file.name || "");
    } catch {
      setSnapshot(null);
      setError(t("tools_stash_viewer_error"));
    } finally {
      setBusy(false);
    }
  };

  const onChange = (e) => {
    readFile(e.target.files?.[0]);
    e.target.value = ""; // allow re-picking the same file
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    readFile(e.dataTransfer.files?.[0]);
  };

  const clear = () => {
    setSnapshot(null);
    setFileName("");
    setError("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg-deep)", minHeight: 0 }}>
      {snapshot ? (
        <StashPanel snapshot={snapshot} embedded toolbarExtra={(
          <span style={{ color: "var(--text-muted)", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={fileName}>
            {fileName}
          </span>
        )} onClear={clear} />
      ) : (
        <div style={{ flex: 1, overflow: "auto", padding: isMobile ? "20px 14px" : "36px 48px" }}>
          <div style={{ maxWidth: 760, margin: "0 auto" }}>
            {/* Header */}
            <div style={{ marginBottom: isMobile ? 20 : 30 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--accent)", fontSize: isMobile ? "clamp(20px,5vw,28px)" : "clamp(28px,3vw,38px)", fontWeight: 700, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: isMobile ? 34 : 44, height: isMobile ? 34 : 44, border: "2px solid var(--accent)", borderRadius: "50%" }}>
                  <Icon aria-hidden="true" icon="ph:package-open" width={isMobile ? 18 : 24} height={isMobile ? 18 : 24} />
                </span>
                <span>{t("tools_stash_viewer_title")}</span>
              </div>
              <div style={{ height: 1, width: isMobile ? 60 : 100, background: "var(--accent)", marginTop: 10 }} />
              <p style={{ color: "var(--text-secondary)", fontSize: "var(--font-base)", lineHeight: 1.7, margin: "16px 0 0" }}>
                {t("tools_stash_viewer_hint")}
              </p>
            </div>

            {/* Drop zone */}
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
              style={{
                border: `2px dashed ${dragOver ? "var(--accent)" : "var(--border-mid)"}`,
                background: dragOver ? "var(--accent-subtle)" : "var(--bg-surface)",
                padding: isMobile ? "48px 18px" : "72px 24px",
                textAlign: "center", cursor: "pointer",
                transition: "border-color var(--dur-fast) ease, background var(--dur-fast) ease",
              }}
            >
              <Icon aria-hidden="true" icon="ph:file-arrow-up" width={isMobile ? 40 : 52} height={isMobile ? 40 : 52} style={{ color: dragOver ? "var(--accent)" : "var(--text-dim)" }} />
              <div style={{ color: "var(--text-primary)", fontSize: "var(--font-md)", fontWeight: 600, marginTop: 14 }}>
                {busy ? t("tools_stash_viewer_parse") : t("tools_stash_viewer_pick")}
              </div>
              <div style={{ color: "var(--text-muted)", fontSize: "var(--font-sm)", marginTop: 8 }}>{t("tools_stash_viewer_drop")}</div>
              <div style={{ color: "var(--text-dim)", fontSize: "var(--font-xs)", marginTop: 16, fontFamily: "var(--font-mono)" }}>{t("tools_stash_viewer_formats")}</div>
            </div>

            {error && (
              <div role="alert" style={{ marginTop: 16, padding: "12px 16px", border: "1px solid var(--danger)", color: "var(--danger)", fontSize: "var(--font-sm)", fontFamily: "var(--font-mono)" }}>
                {error}
              </div>
            )}

            <input ref={fileRef} type="file" accept=".json,.csv,application/json,text/csv" onChange={onChange} style={{ display: "none" }} />
          </div>
        </div>
      )}
    </div>
  );
}
