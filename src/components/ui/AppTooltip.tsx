"use client";

import { useEffect, useId, useRef } from "react";

const triggers = '[data-tooltip], button[aria-label], a[aria-label], [role="button"][aria-label]';
const hoverDelay = 160;
const skipDelay = 350;

/** One tooltip for the workspace and its portalled menus and dialogs. */
export function AppTooltip() {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = ref.current!;
    let anchor: Element | null = null;
    let timer: number | undefined;
    let lastClose = -Infinity;
    // An autosave can finish while the pointer stays on the same control.
    const labelChanges = new MutationObserver(() => {
      if (anchor && !tip.hidden) show(anchor);
    });

    function hide() {
      labelChanges.disconnect();
      window.clearTimeout(timer);
      if (anchor?.getAttribute("aria-describedby") === id) {
        anchor.removeAttribute("aria-describedby");
      }
      anchor = null;
      if (!tip.hidden) {
        lastClose = performance.now();
        tip.hidePopover?.();
        tip.hidden = true;
      }
    }

    function show(element: Element) {
      const label = element.getAttribute("data-tooltip") ?? element.getAttribute("aria-label");
      if (!label || !element.isConnected || element.closest("[data-no-tooltip]")) return hide();

      // Icon buttons already expose their label. Describe extra hints only.
      if (label !== element.getAttribute("aria-label") && !element.hasAttribute("aria-describedby")) {
        element.setAttribute("aria-describedby", id);
      }
      labelChanges.observe(element, { attributeFilter: ["aria-label", "data-tooltip"] });
      tip.textContent = label;
      tip.hidden = false;
      // The top layer keeps the hint above dialogs and clipped scroll panels.
      tip.showPopover?.();
      const rect = element.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      const left = rect.left + (rect.width - width) / 2;
      const above = rect.top - height - 8;
      const top = above >= 8 ? above : rect.bottom + 8;
      tip.style.left = Math.max(8, Math.min(left, window.innerWidth - width - 8)) + "px";
      tip.style.top = Math.max(8, Math.min(top, window.innerHeight - height - 8)) + "px";
    }

    function enter(event: PointerEvent | FocusEvent) {
      if (!(event.target instanceof Element)) return;
      const keyboard = event.type === "focusin";
      if (keyboard && !event.target.matches(":focus-visible")) return;
      if (event instanceof PointerEvent && (event.pointerType === "touch" || event.buttons)) return;
      const element = event.target.closest(triggers);
      if (!element || element === anchor) return;
      hide();
      anchor = element;
      if (keyboard || performance.now() - lastClose < skipDelay) show(element);
      else timer = window.setTimeout(() => show(element), hoverDelay);
    }

    function leave(event: PointerEvent | FocusEvent) {
      if (!anchor || !(event.target instanceof Node) || !anchor.contains(event.target)) return;
      if (event.relatedTarget instanceof Node && anchor.contains(event.relatedTarget)) return;
      hide();
    }

    function keyDown(event: KeyboardEvent) {
      if (event.key === "Escape") hide();
    }

    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    document.addEventListener("pointerover", enter, options);
    document.addEventListener("pointerout", leave, options);
    document.addEventListener("focusin", enter, options);
    document.addEventListener("focusout", leave, options);
    document.addEventListener("pointerdown", hide, options);
    document.addEventListener("keydown", keyDown, options);
    document.addEventListener("scroll", hide, options);
    window.addEventListener("resize", hide, options);
    window.addEventListener("blur", hide, options);
    return () => {
      controller.abort();
      hide();
    };
  }, [id]);

  return (
    <div
      ref={ref}
      popover="manual"
      hidden
      id={id}
      role="tooltip"
      className="pointer-events-none fixed inset-auto z-[9999] m-0 max-w-[min(16rem,calc(100vw-1rem))] rounded-lg border border-bb-border bg-bb-text px-2.5 py-1.5 text-center text-xs font-medium leading-snug wrap-anywhere text-bb-panel shadow-lg"
    />
  );
}
