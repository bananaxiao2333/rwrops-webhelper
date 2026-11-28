/* ───────────────────────────────────────────────────
 *  StashPanel.jsx — read-only overview of a host-injected stash snapshot
 *  · fed by stashBridge (postMessage / global API), never reads a file itself
 *  · meta strip + category tabs + search + sort + item grid
 *  · icons keep their source aspect ratio so nothing is stretched
 * ─────────────────────────────────────────────────── */
import { useMemo, useState, useRef, useEffect } from "react";
import { Icon } from "@iconify/react";
import { useItemIcon } from "./assetLoader.jsx";
import { ITEM_CLASS_TO_TYPE, makeStallKey } from "./stashImport.js";
import { useData } from "./DataContext.jsx";
import { useI18n } from "./i18n.jsx";
import Detail from "./Detail.jsx";

/* Aspect-ratio-preserving thumbnail. html2canvas ignores object-fit, so we
 * hand it explicit measured dimensions instead of a fixed 64×64 box. */
function Thumb({ item, size = 44 }) {
  const url = useItemIcon(item);
  const [measured, setMeasured] = useState(null);
  const ready = measured && measured.url === url;
  return (
    <span style={{ width: size, height: size, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {url ? (
        <img
          crossOrigin="anonymous"
          src={url}
          alt=""
          onLoad={(e) => {
            const el = e.currentTarget;
            const nw = el.naturalWidth || 1;
            const nh = el.naturalHeight || 1;
            const s = Math.min(size / nw, size / nh);
            setMeasured({ url, w: Math.max(1, Math.round(nw * s)), h: Math.max(1, Math.round(nh * s)) });
          }}
          style={ready
            ? { width: measured.w, height: measured.h, imageRendering: "pixelated", display: "block" }
            : { maxWidth: size, maxHeight: size, width: "auto", height: "auto", imageRendering: "pixelated", display: "block" }}
        />
      ) : (
        <span style={{ color: "var(--text-dim)", fontSize: size * 0.4, opacity: 0.3 }}>?</span>
      )}
    </span>
  );
}

function MetaCell({ label, value, accent }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
      <span style={{ fontSize: "var(--font-xxs)", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</span>
      <span style={{
        fontSize: "var(--font-base)",
        color: accent ? "var(--accent)" : "var(--text-primary)",
        fontFamily: "var(--font-mono)",
        fontWeight: 600,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}>{value ?? "—"}</span>
    </div>
  );
}

export default function StashPanel({ snapshot, injectedAt, onClose, navigateToStall, onLangChange, toolbarExtra, onClear, embedded = false }) {
  const { data } = useData();
  const { t, translate, lang, languages, setLang } = useI18n();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState("qty");
  const [detailItem, setDetailItem] = useState(null); // { item, type }
  const dialogRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (detailItem) setDetailItem(null);       // close the topmost dialog first
      else if (onClose) onClose();
    };
    document.addEventListener("keydown", onKey);
    if (!onClose || embedded) dialogRef.current?.focus?.();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, embedded, detailItem]);

  const rows = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.items.map((it) => {
      const type = ITEM_CLASS_TO_TYPE[it.itemClass] || "carry_item";
      const game = data?.[type]?.[it.key];
      const name = translate(game?.name ?? it.name) || it.name;
      return {
        ...it,
        type,
        game,
        name,
        price: Number(game?.inventory_price ?? 0) || 0,
      };
    });
  }, [snapshot, data, translate]);

  const categories = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => { if (r.category) set.add(r.category); });
    return [...set].sort((a, b) => a.localeCompare(b, "zh"));
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (cat && r.category !== cat) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.key.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
    });
    const cmp = {
      qty: (a, b) => b.amount - a.amount,
      name: (a, b) => a.name.localeCompare(b.name),
      price: (a, b) => b.price - a.price,
    }[sort] || ((a, b) => b.amount - a.amount);
    return [...list].sort(cmp);
  }, [rows, query, cat, sort]);

  const totalValue = useMemo(() => rows.reduce((n, r) => n + r.price * r.amount, 0), [rows]);
  const meta = snapshot?.meta || {};
  const M = typeof window !== "undefined" && window.innerWidth <= 768;

  const handleLang = (next) => {
    if (!next || next === lang) return;
    setLang(next);
    onLangChange?.(next);
  };

  const doImport = () => {
    if (!snapshot || !navigateToStall) return;
    const rawItems = rows.map((r) => ({
      key: makeStallKey(r.type, r.key),
      type: r.type,
      id: r.key,
      name: r.name,
      quantity: r.amount,
      price: r.price,
      discount: 0,
    }));
    navigateToStall(rawItems);
  };

  return (
    <>
    <div
      onClick={embedded ? undefined : onClose}
      style={embedded
        ? { width: "100%", height: "100%", display: "flex", background: "var(--bg-deep)" }
        : { position: "fixed", inset: 0, zIndex: 280, background: "color-mix(in srgb, var(--bg-deep) 88%, transparent)", display: "flex", alignItems: "center", justifyContent: "center", padding: M ? 8 : 24, animation: "fade-in 0.15s ease both" }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role={embedded ? undefined : "dialog"}
        aria-modal={embedded ? undefined : "true"}
        aria-label={embedded ? undefined : t("stash_panel_title")}
        onClick={embedded ? undefined : (e) => e.stopPropagation()}
        style={{
          background: embedded ? "transparent" : "var(--bg-surface)",
          border: embedded ? "none" : "1px solid var(--accent)",
          width: "100%",
          maxWidth: embedded ? "none" : (M ? "96vw" : 980),
          height: embedded ? "100%" : undefined,
          maxHeight: embedded ? "none" : (M ? "94dvh" : "90vh"),
          display: "flex",
          flexDirection: "column",
          fontFamily: "var(--font-mono)",
          animation: embedded ? "none" : (M ? "slide-up 0.2s var(--ease-out) both" : "scale-in 0.2s var(--ease-out) both"),
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: M ? "14px 16px" : "18px 24px", borderBottom: "1px solid var(--border-mid)", flexShrink: 0 }}>
          <Icon aria-hidden="true" icon="ph:package-open" width={M ? 22 : 26} height={M ? 22 : 26} style={{ color: "var(--accent)" }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: "var(--accent)", fontWeight: 700, fontSize: "var(--font-lg)", fontFamily: "var(--font-display)", letterSpacing: "0.02em" }}>{t("stash_panel_title")}</div>
            <div style={{ color: "var(--text-muted)", fontSize: "var(--font-xs)", marginTop: 2 }}>
              {t("stash_panel_subtitle")} · {t("stash_panel_source")}: {snapshot?.format?.toUpperCase() || "—"}
              {injectedAt && ` · ${injectedAt}`}
            </div>
          </div>
          {onClear && (
            <button type="button" onClick={onClear} aria-label={t("tools_stash_viewer_change")}
              style={{ background: "transparent", border: "1px solid var(--border-mid)", color: "var(--text-muted)", cursor: "pointer", fontSize: "var(--font-xs)", padding: "6px 12px", fontFamily: "var(--font-mono)", whiteSpace: "nowrap" }}>
              {t("tools_stash_viewer_change")}
            </button>
          )}
          {!embedded && (
            <button type="button" onClick={onClose} aria-label={t("stash_panel_close")}
              style={{ background: "transparent", border: "1px solid var(--border-mid)", color: "var(--text-muted)", cursor: "pointer", fontSize: "var(--font-base)", padding: "5px 11px" }}>
              ✕
            </button>
          )}
        </div>

        {/* Meta strip */}
        <div style={{
          display: "grid",
          gridTemplateColumns: `repeat(${M ? 2 : 4}, minmax(0, 1fr))`,
          gap: M ? 12 : 20,
          padding: M ? "14px 16px" : "18px 24px",
          background: "var(--bg-base)",
          borderBottom: "1px solid var(--border-subtle)",
          flexShrink: 0,
        }}>
          <MetaCell label={t("stash_panel_account")} value={meta.account} accent />
          <MetaCell label={t("stash_panel_server")} value={meta.server} accent />
          <MetaCell label={t("stash_panel_captured")} value={meta.capturedLocal} />
          <MetaCell label={t("stash_panel_kinds")} value={meta.uniqueItems ?? rows.length} />
          <MetaCell label={t("stash_panel_units")} value={meta.totalItems ?? rows.reduce((n, r) => n + r.amount, 0)} accent />
          <MetaCell label={t("stash_panel_capacity")} value={meta.capacity ?? "—"} />
          <MetaCell label={t("stash_panel_free")} value={meta.freeSlots ?? "—"} />
          <MetaCell label={t("stash_panel_total_price")} value={totalValue.toLocaleString()} />
        </div>

        {/* Toolbar */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: M ? "12px 16px" : "14px 24px", borderBottom: "1px solid var(--border-subtle)", flexWrap: "wrap", flexShrink: 0 }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("stash_panel_search")}
            aria-label={t("stash_panel_search")}
            style={{ flex: "1 1 180px", minWidth: 120, background: "var(--bg-base)", border: "1px solid var(--border-mid)", color: "var(--text-primary)", padding: "8px 12px", fontSize: "var(--font-sm)", fontFamily: "var(--font-mono)", outline: "none" }}
          />
          <div style={{ display: "flex", gap: 4 }}>
            {["qty", "name", "price"].map((s) => (
              <button type="button" key={s} onClick={() => setSort(s)}
                aria-pressed={sort === s}
                style={{ padding: "7px 11px", background: sort === s ? "var(--accent)" : "transparent", border: "1px solid var(--accent)", color: sort === s ? "var(--bg-deep)" : "var(--accent)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                {t(`stash_panel_sort_${s}`)}
              </button>
            ))}
          </div>
          {/* Language switch — live, and announced to the host page. */}
          {languages?.length > 0 && (
            <select
              value={lang}
              onChange={(e) => handleLang(e.target.value)}
              aria-label={t("stash_panel_language")}
              title={t("stash_panel_language")}
              style={{ padding: "7px 9px", background: "var(--bg-base)", border: "1px solid var(--border-mid)", color: "var(--text-secondary)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)" }}
            >
              {languages.map((l) => (
                <option key={l.locale} value={l.locale}>{l.name || l.locale}</option>
              ))}
            </select>
          )}
          {navigateToStall && (
            <button type="button" onClick={doImport} disabled={!rows.length}
              title={t("stash_panel_to_stall")}
              style={{ padding: "7px 13px", background: "var(--accent-subtle)", border: "1px solid var(--accent)", color: "var(--accent)", cursor: rows.length ? "pointer" : "not-allowed", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", fontWeight: 600, whiteSpace: "nowrap" }}>
              {t("stash_panel_to_stall")}
            </button>
          )}
          {toolbarExtra}
        </div>

        {/* Category tabs */}
        {categories.length > 0 && (
          <div style={{ display: "flex", gap: 6, padding: `${M ? 10 : 12}px ${M ? 16 : 24}px`, overflowX: "auto", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
            <button type="button" onClick={() => setCat("")} aria-pressed={!cat}
              style={{ padding: "5px 12px", background: !cat ? "var(--accent)" : "transparent", border: "1px solid var(--border-mid)", color: !cat ? "var(--bg-deep)" : "var(--text-secondary)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", whiteSpace: "nowrap", fontWeight: 600 }}>
              {t("stash_panel_all_cats")} ({rows.length})
            </button>
            {categories.map((c) => (
              <button type="button" key={c} onClick={() => setCat(c)} aria-pressed={cat === c}
                style={{ padding: "5px 12px", background: cat === c ? "var(--accent)" : "transparent", border: "1px solid var(--border-mid)", color: cat === c ? "var(--bg-deep)" : "var(--text-secondary)", cursor: "pointer", fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)", whiteSpace: "nowrap" }}>
                {c} ({rows.filter((r) => r.category === c).length})
              </button>
            ))}
          </div>
        )}

        {/* Item grid */}
        <div style={{ flex: 1, overflow: "auto", padding: M ? "14px 16px" : "18px 24px" }}>
          {visible.length === 0 ? (
            <div style={{ color: "var(--text-muted)", fontSize: "var(--font-sm)", textAlign: "center", padding: "48px 0" }}>{t("stash_panel_empty")}</div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${M ? 132 : 152}px, 1fr))`, gap: M ? 8 : 12 }}>
              {visible.map((r) => {
                const canOpen = !!r.game; // full details exist only for matched game data
                return (
                  <div
                    key={r.key}
                    role={canOpen ? "button" : undefined}
                    tabIndex={canOpen ? 0 : undefined}
                    aria-label={canOpen ? `${t("stash_panel_open_detail")}: ${r.name}` : undefined}
                    title={canOpen ? t("stash_panel_open_detail") : undefined}
                    onClick={canOpen ? () => setDetailItem({ item: r.game, type: r.type }) : undefined}
                    onKeyDown={canOpen ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailItem({ item: r.game, type: r.type }); } } : undefined}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center",
                      background: "var(--bg-base)", border: "1px solid var(--border-subtle)",
                      padding: "10px 8px", gap: 4, minWidth: 0,
                      cursor: canOpen ? "pointer" : "default",
                      transition: "border-color var(--dur-fast) ease, background var(--dur-fast) ease",
                    }}
                    onMouseEnter={canOpen ? (e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.background = "var(--accent-subtle)"; } : undefined}
                    onMouseLeave={canOpen ? (e) => { e.currentTarget.style.borderColor = "var(--border-subtle)"; e.currentTarget.style.background = "var(--bg-base)"; } : undefined}
                  >
                    <div style={{ height: M ? 44 : 52, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Thumb item={r.game} size={M ? 44 : 52} />
                    </div>
                    <div title={r.name} style={{ width: "100%", color: "var(--text-primary)", fontSize: "var(--font-sm)", fontWeight: 600, lineHeight: 1.25, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{r.name}</div>
                    <div style={{ width: "100%", color: "var(--text-muted)", fontSize: "var(--font-xxs)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.key}</div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", marginTop: 4 }}>
                      <span style={{ color: "var(--accent)", fontSize: "var(--font-sm)", fontWeight: 700 }}>×{r.amount}</span>
                      <span style={{ color: "var(--text-secondary)", fontSize: "var(--font-xs)" }}>{r.price ? r.price.toLocaleString() : "—"}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ flexShrink: 0, borderTop: "1px solid var(--border-subtle)", padding: `${M ? 10 : 12}px ${M ? 16 : 24}px`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, color: "var(--text-muted)", fontSize: "var(--font-xs)" }}>
          <span>{visible.length} / {rows.length} {t("stash_panel_kinds")}</span>
          <span>{t("stash_panel_total_price")}: {totalValue.toLocaleString()}</span>
        </div>
      </div>
    </div>

    {/* ── Full item detail dialog (reuses the site's Detail component) ── */}
    {detailItem && (
      <div
        onClick={() => setDetailItem(null)}
        style={{ position: "fixed", inset: 0, zIndex: 320, background: "var(--bg-deep)", display: "flex", flexDirection: "column", animation: "fade-in 0.15s ease both" }}
      >
        <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 12, padding: "10px 18px", borderBottom: "1px solid var(--border-mid)", background: "var(--bg-base)" }}>
          <Icon aria-hidden="true" icon="ph:arrow-left" width={18} height={18} style={{ color: "var(--accent)" }} />
          <span style={{ flex: 1, color: "var(--text-secondary)", fontSize: "var(--font-sm)", fontFamily: "var(--font-mono)" }}>{t("stash_panel_detail_hint")}</span>
          <button type="button" onClick={() => setDetailItem(null)} aria-label={t("stash_panel_detail_close")}
            style={{ padding: "6px 14px", background: "var(--accent)", border: "none", color: "var(--bg-deep)", cursor: "pointer", fontSize: "var(--font-sm)", fontWeight: 700, fontFamily: "var(--font-mono)" }}>
            {t("stash_panel_detail_close")} ✕
          </button>
        </div>
        <div role="dialog" aria-modal="true" aria-label={t("stash_panel_open_detail")} onClick={(e) => e.stopPropagation()}
          style={{ flex: 1, overflow: "auto", background: "var(--bg-deep)" }}>
          <Detail item={detailItem.item} type={detailItem.type} />
        </div>
      </div>
    )}
    </>
  );
}
