import { Icon } from "@iconify/react";
import { useT } from "../i18n.jsx";
import { getDataSource } from "../dataSource.js";

/* RWR Replay (0.9.0) is a self-contained HTML application. Keep it that way:
 * this page only hosts it in an iframe so the surrounding site can provide
 * navigation, SEO, and the shared tools entry. The replay page itself reads
 * the active package asset host for map images. */
export default function ReplayViewer() {
  const t = useT();
  const dataHost = getDataSource().base;
  const source = `/tools/rwrreplay/index.html${dataHost ? `?data=${encodeURIComponent(dataHost)}` : ""}`;

  return (
    <div style={{
      display: "flex", flexDirection: "column", height: "100%",
      background: "#111615",
    }}>
      <div style={{
        display: "flex", flexWrap: "wrap", alignItems: "center",
        gap: 8, padding: "8px 12px",
        borderBottom: "1px solid var(--border-subtle)",
        background: "var(--bg-base)",
        fontFamily: "var(--font-mono)",
        flexShrink: 0,
      }}>
        <Icon aria-hidden="true" icon="ph:film-strip" style={{ color: "var(--accent)", fontSize: 16 }} />
        <span style={{ color: "var(--accent)", fontSize: "var(--font-sm)", fontWeight: 700 }}>
          {t("tools_replay")}
        </span>
        <span style={{
          color: "var(--text-muted)", fontSize: "var(--font-xxs)",
          border: "1px solid var(--border-subtle)", padding: "2px 6px",
        }}>
          {t("tools_replay_author")}
        </span>
        <span style={{ flex: 1, minWidth: 8 }} />
        <a
          href={source}
          target="_blank"
          rel="noreferrer"
          style={{
            color: "var(--text-muted)", fontSize: "var(--font-xs)",
            textDecoration: "none", whiteSpace: "nowrap",
          }}
        >
          {t("tools_replay_open")} ↗
        </a>
      </div>
      <iframe
        title={t("tools_replay")}
        src={source}
        allow="fullscreen"
        allowFullScreen
        style={{
          flex: 1, width: "100%", minHeight: 0, border: 0,
          display: "block", background: "#111615",
        }}
      />
    </div>
  );
}
