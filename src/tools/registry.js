/* Lightweight tool metadata.
 * Kept in its own module so App.jsx can read the list (sidebar, SEO, route
 * matching) without statically importing ToolsListPage.jsx — that import used
 * to defeat the React.lazy split and pull the whole tools page into the main
 * bundle. */
export const TOOLS = [
  {
    id: "stall",
    labelKey: "tools_stall",
    descKey: "tools_stall_desc",
    icon: "ph:storefront",
    path: "/tools/stall",
  },
  {
    id: "metagen",
    labelKey: "tools_metagen",
    descKey: "tools_metagen_desc",
    icon: "ph:file-xml",
    path: "/tools/metagen",
  },
  {
    id: "showcase",
    labelKey: "tools_showcase",
    descKey: "tools_showcase_desc",
    icon: "ph:cube-focus",
    path: "/tools/showcase",
  },
  {
    id: "stash",
    labelKey: "tools_stash",
    descKey: "tools_stash_desc",
    icon: "ph:package-open",
    path: "/tools/stash",
  },
  {
    id: "replay",
    labelKey: "tools_replay",
    descKey: "tools_replay_desc",
    icon: "ph:film-strip",
    path: "/tools/replay",
  },
];
