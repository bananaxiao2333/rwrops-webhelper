import { useState, useEffect } from "react";
import { useT } from "./i18n.jsx";
import { useData } from "./DataContext.jsx";
import { ArticleList } from "./DocsPage.jsx";
import { TOOLS } from "./tools/registry.js";
import { sectionEnabled } from "./sections.js";

/* ── mobile detection hook ── */
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false
  );
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpoint]);
  return isMobile;
}

/* ── CategoryCard — reusable card tile ── */
function CategoryCard({ cat, meta, index, style, isMobile }) {
  const t = useT();

  return (
    <a
      href={`/params/${cat.type}`}
      onClick={(e) => { e.preventDefault(); window.history.pushState(null, "", `/params/${cat.type}`); window.dispatchEvent(new PopStateEvent("popstate")); }}
      style={{
        border: "1px solid var(--border-subtle)",
        borderTop: `2px solid ${meta.color}`,
        padding: isMobile ? "18px 16px" : "22px 22px 20px",
        cursor: "pointer",
        transition: "background-color var(--dur-fast) var(--ease-smooth), border-color var(--dur-fast) var(--ease-smooth), transform var(--dur-fast) var(--ease-smooth)",
        textDecoration: "none",
        animation: `fade-in 0.4s var(--ease-smooth) ${0.2 + index * 0.06}s both`,
        minWidth: isMobile ? 150 : 190,
        minHeight: isMobile ? 108 : 124,
        flex: "1 1 190px",
        display: "flex", flexDirection: "column", justifyContent: "space-between",
        background: "var(--bg-surface)",
        ...style,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg-elevated)"; e.currentTarget.style.borderColor = meta.color; e.currentTarget.style.transform = "translateY(-3px)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "var(--bg-surface)"; e.currentTarget.style.borderColor = "var(--border-subtle)"; e.currentTarget.style.borderTopColor = meta.color; e.currentTarget.style.transform = "none"; }}
    >
      <div style={{
        display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10,
      }}>
        <div style={{
          fontSize: isMobile ? "var(--font-lg)" : "clamp(21px, 1.8vw, 27px)",
          fontWeight: 700,
          fontFamily: "var(--font-display)",
          letterSpacing: "-0.02em",
          color: "var(--text-primary)",
          lineHeight: 1.15,
        }}>{meta.label}</div>
        <span style={{
          fontSize: "var(--font-xxs)",
          fontWeight: 700,
          color: meta.color,
          fontFamily: "var(--font-mono)",
          letterSpacing: "0.08em",
        }}>
          {meta.num}
        </span>
      </div>
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        fontSize: "var(--font-sm)",
        color: "var(--text-secondary)",
      }}>
        <span aria-hidden="true" style={{ width: 6, height: 6, background: meta.color, flexShrink: 0 }} />
        {t("units_indexed", cat.count)}
      </div>
    </a>
  );
}

/* ── Metadata Footer ── */
function MetadataFooter({ metadata, isMobile }) {
  const t = useT();
  if (!metadata) return null;

  const ts = metadata.timestamp
    ? new Date(metadata.timestamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })
    : "—";
  const totalEntities = metadata.entity_counts
    ? Object.values(metadata.entity_counts).reduce((s, v) => s + v, 0)
    : 0;

  return (
    <div style={{
      borderTop: "1px solid var(--border-subtle)",
      padding: isMobile ? "8px 0" : "10px 0",
      display: "flex", flexWrap: "wrap",
      gap: isMobile ? 6 : 12, alignItems: "center",
      fontSize: "var(--font-xs)",
      fontFamily: "var(--font-mono)",
      color: "var(--text-muted)",
      width: "100%",
    }}>
      <span style={{ color: "var(--accent)", fontWeight: 600 }}>{t("metadata_title")}</span>
      <span aria-hidden="true" style={{ color: "var(--border-subtle)" }}>·</span>
      <span>{ts}</span>
      <span aria-hidden="true" style={{ color: "var(--border-subtle)" }}>·</span>
      <span>{totalEntities} {t("records")}</span>
      {metadata.assets && (
        <>
          <span aria-hidden="true" style={{ color: "var(--border-subtle)" }}>·</span>
          <span>{metadata.assets.exported} {t("metadata_assets_exported")}</span>
        </>
      )}
    </div>
  );
}

/* ── HomePage ── */
export function HomePage({ data, onTourOpen }) {
  const isMobile = useIsMobile();
  const t = useT();
  const { metadata } = useData();
  const categories = data ? Object.keys(data).map(type => ({
    type,
    count: Object.keys(data[type]).length,
  })) : [];
  const totalCount = categories.reduce((sum, c) => sum + c.count, 0);

  const sectionHead = {
    fontSize: "var(--font-md)",
    fontWeight: 650,
    color: "var(--text-primary)",
    marginBottom: 18,
    fontFamily: "var(--font-display)",
    letterSpacing: "-0.01em",
  };

  const palette = [
    "#6b8ca4", "#f59e0b", "#8899aa", "#ef4444",
    "#8b5cf6", "#22c55e", "#f97316", "#06b6d4",
    "#ec4899", "#14b8a6", "#eab308", "#a855f7",
  ];
  const categoryMeta = Object.fromEntries(
    categories.map((cat, i) => [
      cat.type,
      { label: t(cat.type), color: palette[i % palette.length], num: String(i + 1).padStart(2, "0") },
    ])
  );

  return (
    <div style={{
      display: "flex", flexDirection: "column",
      minHeight: isMobile ? "100dvh" : "100vh",
      background: "var(--bg-deep)",
      fontFamily: "var(--font-body)",
    }}>
      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        width: "100%",
        maxWidth: 1280,
        margin: "0 auto",
        padding: isMobile ? "28px 20px 40px" : "48px 56px 56px",
        gap: isMobile ? 28 : 44,
      }}>
        {/* Brand header */}
        <div style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          alignItems: isMobile ? "flex-start" : "center",
          gap: isMobile ? 16 : 48,
          animation: "fade-in 0.5s var(--ease-smooth) both",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <img src="/icon.svg" alt="RWROPS"
              style={{ width: isMobile ? 36 : 48, height: isMobile ? 36 : 48, flexShrink: 0 }}
            />
            <div>
              <h1 style={{
                fontSize: isMobile ? "clamp(24px, 6vw, 36px)" : "clamp(36px, 3.5vw, 48px)",
                fontWeight: 700,
                fontFamily: "var(--font-display)",
                letterSpacing: "-0.02em",
                color: "var(--text-primary)",
                lineHeight: 1.1,
              }}>
                {t("omni")} {t("parser")}
              </h1>
              <p style={{
                fontSize: "var(--font-base)",
                color: "var(--text-muted)",
                marginTop: 4,
                fontFamily: "var(--font-body)",
              }}>
                {t("subtitle")}
              </p>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: "var(--font-sm)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
          }}>
            <span>{categories.length} {t("categories")}</span>
            <span style={{ color: "var(--border-subtle)" }}>·</span>
            <span>{totalCount} {t("entities")}</span>
          </div>
        </div>

        {/* One-line thesis: say what the site is, then get out of the way so
            the actual navigation is visible above the fold. */}
        <div style={{
          maxWidth: "85ch",
          animation: "fade-in 0.5s var(--ease-smooth) 0.1s both",
        }}>
          <p style={{ fontSize: "var(--font-md)", lineHeight: 1.65, color: "var(--text-primary)", margin: 0, fontWeight: 500 }}>
            {t("home_intro")}
          </p>
        </div>

        {/* Data index — the homepage's primary job is navigation. */}
        <section data-tour="index" style={{ animation: "fade-in 0.5s var(--ease-smooth) 0.15s both" }}>
          <h2 style={sectionHead}>{t("home_index")}</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {categories.map((cat, i) => {
            const meta = categoryMeta[cat.type] || { label: cat.type.toUpperCase(), color: "#556677", num: String(i + 1).padStart(2, "0") };
            return (
              <CategoryCard
                key={cat.type}
                cat={cat}
                meta={meta}
                index={i}
                isMobile={isMobile}
              />
            );
          })}
          </div>
        </section>

        {/* About / how-to panel — two columns so the prose reads as reference
            material rather than a wall of text pushing navigation down. */}
        <div style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
          gap: isMobile ? 24 : 40,
          borderTop: "1px solid var(--border-subtle)",
          paddingTop: isMobile ? 28 : 36,
          animation: "fade-in 0.5s var(--ease-smooth) 0.2s both",
        }}>
          <div>
            <h3 style={{ fontSize: "var(--font-md)", fontWeight: 650, color: "var(--text-primary)", marginBottom: 14, fontFamily: "var(--font-display)" }}>
              {t("home_what_title")}
            </h3>
            <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
              {["home_what_1", "home_what_2", "home_what_3", "home_what_4"].map((k) => (
                <li key={k} style={{ display: "flex", gap: 12, fontSize: "var(--font-base)", lineHeight: 1.6, color: "var(--text-secondary)" }}>
                  <span aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0, fontWeight: 700 }}>&#9656;</span>
                  <span>{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ borderLeft: "2px solid var(--accent)", background: "var(--bg-base)", padding: "16px 18px" }}>
              <h3 style={{ fontSize: "var(--font-md)", fontWeight: 650, color: "var(--text-primary)", marginBottom: 8, fontFamily: "var(--font-display)" }}>
                {t("home_read_title")}
              </h3>
              <p style={{ fontSize: "var(--font-base)", lineHeight: 1.7, color: "var(--text-secondary)", margin: 0 }}>
                {t("home_read_body")}
              </p>
            </div>
            <p style={{ fontSize: "var(--font-base)", lineHeight: 1.75, color: "var(--text-secondary)", margin: 0 }}>
              {t("home_intro_2")}
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <button type="button"
                onClick={onTourOpen}
                style={{
                  cursor: "pointer", padding: "12px 26px",
                  background: "var(--accent)", border: "1px solid var(--accent)",
                  color: "var(--bg-deep)", fontFamily: "var(--font-body)",
                  fontSize: "var(--font-base)", fontWeight: 700, borderRadius: "var(--radius-sm)",
                }}
              >
                {t("home_tour_cta")}
              </button>
              <span style={{ fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>{t("home_tour_hint")}</span>
            </div>
          </div>
        </div>

        {sectionEnabled("docs") && (
          <section style={{ animation: "fade-in 0.5s var(--ease-smooth) 0.25s both" }}>
            <h2 style={sectionHead}>{t("nav_docs")}</h2>
            <ArticleList isMobile={isMobile} />
          </section>
        )}

        {/* Tools */}
        {sectionEnabled("tools") && (
        <section data-tour="tools" style={{ animation: "fade-in 0.5s var(--ease-smooth) 0.3s both" }}>
          <h2 style={sectionHead}>{t("nav_tools")}</h2>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {TOOLS.map((tool) => (
                <a key={tool.id} href={tool.path}
                  onClick={(e) => { e.preventDefault(); window.history.pushState(null, "", tool.path); window.dispatchEvent(new PopStateEvent("popstate")); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "10px 14px",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-surface)",
                    textDecoration: "none",
                    fontSize: "var(--font-sm)",
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-body)",
                    transition: "border-color var(--dur-fast) var(--ease-smooth), box-shadow var(--dur-fast) var(--ease-smooth)",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.boxShadow = "var(--shadow-sm)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border-subtle)"; e.currentTarget.style.boxShadow = "none"; }}
                >
                  <span style={{ fontWeight: 600, color: "var(--accent)" }}>
                    {t(tool.labelKey)}
                  </span>
                  <span style={{ color: "var(--text-muted)", fontSize: "var(--font-xs)", flex: 1 }}>
                    {t(tool.descKey)}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* Metadata footer */}
        <MetadataFooter metadata={metadata} isMobile={isMobile} />
      </div>
    </div>
  );
}

/* ── 404 ── */
export function NotFoundPage({ path, categories = [], onNavigate }) {
  const t = useT();
  const isMobile = useIsMobile();
  const go = (to) => {
    if (onNavigate) return onNavigate(to);
    window.history.pushState(null, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <div style={{
      minHeight: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: isMobile ? "40px 20px" : "64px 56px",
      background: "var(--bg-deep)",
      fontFamily: "var(--font-body)",
    }}>
      <div style={{ width: "100%", maxWidth: 720 }}>
        <div style={{
          fontSize: "var(--font-xs)", fontFamily: "var(--font-mono)",
          letterSpacing: "0.18em", color: "var(--accent)", marginBottom: 10,
        }}>
          404
        </div>
        <h1 style={{
          margin: 0,
          fontSize: isMobile ? "clamp(26px, 7vw, 36px)" : "clamp(32px, 3vw, 44px)",
          fontFamily: "var(--font-display)", letterSpacing: "-0.02em",
          color: "var(--text-primary)",
        }}>
          {t("page_not_found")}
        </h1>
        <p style={{
          margin: "14px 0 0", maxWidth: "62ch",
          fontSize: "var(--font-base)", lineHeight: 1.7,
          color: "var(--text-secondary)",
        }}>
          {t("page_not_found_body", path)}
        </p>
        <button type="button" onClick={() => go("/")}
          style={{
            marginTop: 24, cursor: "pointer",
            padding: "11px 22px",
            background: "var(--accent)", color: "var(--bg-deep)",
            border: "1px solid var(--accent)", borderRadius: "var(--radius-sm)",
            fontSize: "var(--font-sm)", fontWeight: 700, fontFamily: "var(--font-body)",
          }}>
          {t("page_back_home")}
        </button>

        {categories.length > 0 && (
          <div style={{ marginTop: 36, borderTop: "1px solid var(--border-subtle)", paddingTop: 18 }}>
            <div style={{
              fontSize: "var(--font-xxs)", fontFamily: "var(--font-mono)",
              letterSpacing: "0.12em", color: "var(--text-muted)",
              textTransform: "uppercase", marginBottom: 10,
            }}>
              {t("home_index")}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {categories.slice(0, 10).map((cat) => (
                <button type="button" key={cat.type} onClick={() => go(`/params/${cat.type}`)}
                  style={{
                    cursor: "pointer", padding: "7px 12px",
                    background: "var(--bg-surface)", color: "var(--text-secondary)",
                    border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)",
                    fontFamily: "var(--font-body)", fontSize: "var(--font-sm)",
                  }}>
                  {t(cat.type)}
                  <span style={{ marginLeft: 7, color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: "var(--font-xxs)" }}>
                    {cat.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

