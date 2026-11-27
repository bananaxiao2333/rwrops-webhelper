import { useEffect, useRef } from "react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * WCAG 2.1.2 focus management for modal dialogs.
 *
 * - focuses the first focusable element when the dialog opens
 * - traps Tab / Shift+Tab inside the dialog
 * - closes on Escape (when onClose is provided)
 * - restores focus to the element that opened the dialog when it closes
 *
 * Usage: const ref = useDialogA11y(open, onClose); attach ref to the dialog root.
 */
export function useDialogA11y(open, onClose) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const root = ref.current;
    if (!root) return undefined;

    const trigger = document.activeElement;
    const first = root.querySelector(FOCUSABLE);
    (first || root).focus?.();

    const onKeyDown = (e) => {
      if (e.key === "Escape" && onCloseRef.current) {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = [...root.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      if (trigger && document.contains(trigger)) trigger.focus?.();
    };
  }, [open]);

  return ref;
}
