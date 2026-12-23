/* Pure path helpers shared by the router. Kept DOM-free so they can be
 * self-checked in Node without booting React Router. */

export function decodeRouteSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function routeSegments(pathname) {
  return String(pathname || "").split("/").filter((s) => s.length > 0).map(decodeRouteSegment);
}

/* Item keys may contain spaces, `#`, or literal slashes (as_module keys are
 * script paths). Decode each segment, then re-join the tail so both encoded
 * URLs (`UKF%20Army`) and raw slash keys (`scripts/foo.as`) resolve. */
export function routeItemKey(segments) {
  return Array.isArray(segments) && segments.length > 2 ? segments.slice(2).join("/") : null;
}
