/* Tour persistence helpers.
 * Kept separate from Tour.jsx so App.jsx can check `tourSeen()` on boot without
 * statically importing the whole guided-tour component (which would defeat
 * its React.lazy split). */
const STORAGE_KEY = "rwrops_tour_done";

export function tourSeen() {
  try { return localStorage.getItem(STORAGE_KEY) === "1"; } catch { return false; }
}

export function markTourSeen() {
  try { localStorage.setItem(STORAGE_KEY, "1"); } catch { /* ignore */ }
}
