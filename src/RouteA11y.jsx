import { useEffect, useRef } from "react";

/**
 * Route-change focus and screen-reader announcement.
 *
 * On SPA navigation the browser keeps focus on the link that was activated,
 * which leaves keyboard and screen-reader users stranded. This component
 * moves focus into <main> and announces the new location via a polite live
 * region. It intentionally skips the very first mount (the boot screen and
 * language picker own focus at that point).
 */
export default function RouteA11y({ path, label }) {
  const first = useRef(true);
  const liveRef = useRef(null);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const main = document.getElementById("main-content");
    if (main) {
      main.focus({ preventScroll: false });
      window.scrollTo?.({ top: 0, behavior: "auto" });
    }
    // Write straight to the live region: no render needed, and React Compiler
    // forbids setState from inside an effect.
    if (liveRef.current) liveRef.current.textContent = label || "New page";
  }, [path, label]);

  return (
    <div ref={liveRef} className="sr-only" aria-live="polite" aria-atomic="true" style={{
      position: "absolute", width: 1, height: 1, padding: 0, margin: -1,
      overflow: "hidden", clip: "rect(0,0,0,0)", whiteSpace: "nowrap", border: 0,
    }} />
  );
}
