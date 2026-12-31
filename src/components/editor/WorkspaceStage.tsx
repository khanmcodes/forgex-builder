"use client";

import { GripVertical, Maximize2, Minimize2 } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { ViewMode } from "./EditorWorkspace";

const PaneModes = createContext<{ mode: ViewMode; onChange: (mode: ViewMode) => void } | null>(null);

const SwapPanes = createContext<(() => void) | null>(null);

export function WorkspaceStage({ mode, children, onModeChange }: { mode: ViewMode; children: ReactNode; onModeChange: (mode: ViewMode) => void }) {
  const [reversed, setReversed] = useState(false);
  const swap = useCallback(() => setReversed(previous => !previous), []);
  const stage = useRef<HTMLDivElement>(null);
  const grabOffset = useRef(0);
  const [preferred, setPreferred] = useState<number | null>(null);
  const [layout, setLayout] = useState({ stacked: false, minimum: 25 });
  const { stacked, minimum } = layout;
  const maximum = 100 - minimum;
  const clampShare = (value: number) => Math.max(minimum, Math.min(maximum, value));
  const share = clampShare(preferred ?? (stacked ? 50 : 100 * 46 / 76));

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el || mode !== "split") return;
    const measure = () => {
      const stacked = getComputedStyle(el).flexDirection === "column";
      const length = (stacked ? el.clientHeight : el.clientWidth) - 1;
      if (length <= 0) return;
      // Keep both toolbars usable, even as the inspector opens and closes.
      const minPixels = stacked ? 224 : 220;
      const minimum = Math.min(50, Math.max(15, Math.ceil(100 * minPixels / length)));
      setLayout(old => old.stacked === stacked && old.minimum === minimum ? old : { stacked, minimum });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode]);

  function resize(event: PointerEvent<HTMLDivElement>) {
    const el = stage.current;
    if (!el || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = el.getBoundingClientRect();
    const length = (stacked ? rect.height : rect.width) - 1;
    if (length <= 0) return;
    const position = (stacked ? event.clientY - rect.top : event.clientX - rect.left) - grabOffset.current;
    const percent = 100 * position / length;
    setPreferred(clampShare(reversed ? 100 - percent : percent));
  }

  return (
    <div ref={stage} className="bb-stage" data-mode={mode} data-reversed={reversed || undefined}
      style={{ "--pattern-share": share } as CSSProperties}>
      <PaneModes value={{ mode, onChange: onModeChange }}><SwapPanes value={mode === "split" ? swap : null}>{children}</SwapPanes></PaneModes>
      {mode === "split" && (
        <div
          role="separator"
          tabIndex={0}
          data-keep-layer-selection
          className="bb-pane-divider"
          aria-label="Resize sewing pattern and 3D preview"
          aria-orientation={stacked ? "horizontal" : "vertical"}
          aria-valuemin={minimum}
          aria-valuemax={maximum}
          aria-valuenow={Math.round(share)}
          aria-valuetext={`Sewing pattern ${Math.round(share)}%, 3D preview ${100 - Math.round(share)}%`}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            const rect = event.currentTarget.getBoundingClientRect();
            grabOffset.current = stacked ? event.clientY - rect.top : event.clientX - rect.left;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={resize}
          onPointerUp={resize}
          onDoubleClick={() => setPreferred(null)}
          onKeyDown={event => {
            const before = stacked ? "ArrowUp" : "ArrowLeft";
            const after = stacked ? "ArrowDown" : "ArrowRight";
            const step = reversed ? -2 : 2;
            if (event.key === before) setPreferred(clampShare(share - step));
            else if (event.key === after) setPreferred(clampShare(share + step));
            else if (event.key === "Home") setPreferred(minimum);
            else if (event.key === "End") setPreferred(maximum);
            else if (event.key === "Enter") setPreferred(null);
            else return;
            event.preventDefault();
            event.stopPropagation();
          }}
        />
      )}
    </div>
  );
}

type Point = { x: number; y: number };

export function PaneDock({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      data-keep-layer-selection
      className={`bb-view-dock ${className} absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-bb-border bg-bb-panel/95 p-1 shadow-sm backdrop-blur-md`}>
      {children}
    </div>
  );
}

export function PaneHeader({ title, detail, view, children }: { title: string; detail?: string; view: "sewing" | "3d"; children?: ReactNode }) {
  const swap = useContext(SwapPanes);
  const layout = useContext(PaneModes);
  const start = useRef<Point | null>(null);
  const [drag, setDrag] = useState<(Point & { overTarget: boolean }) | null>(null);

  function overOtherPane(event: PointerEvent<HTMLButtonElement>) {
    const pane = event.currentTarget.closest("section");
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".bb-stage > section");
    return !!target && target !== pane && target.parentElement === pane?.parentElement;
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!start.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { clientX: x, clientY: y } = event;
    if (!drag && Math.hypot(x - start.current.x, y - start.current.y) < 5) return;
    setDrag({ x, y, overTarget: overOtherPane(event) });
  }

  function clearDrag() {
    start.current = null;
    setDrag(null);
  }

  return (
    <header data-no-tooltip data-keep-layer-selection
      className="bb-pane-title relative flex h-11 shrink-0 items-center gap-2 border-b border-bb-border px-4">
      <h2 className="truncate text-[14px] font-medium text-bb-text">{title}</h2>
      {detail && <span className="shrink-0 text-[13px] text-bb-muted">{detail}</span>}
      {swap && (
        <button
          type="button"
          aria-label={`Swap panes from ${title}`}
          className="bb-pane-grip absolute inset-0 flex touch-none select-none items-center justify-start px-3 text-bb-muted"
          data-dragging={drag ? "" : undefined}
          data-drop-ready={drag?.overTarget || undefined}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerMove={move}
          onPointerUp={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            if (start.current && overOtherPane(event)) swap();
            clearDrag();
          }}
          onLostPointerCapture={clearDrag}
          onClick={event => {
            // Keyboard and assistive activation can swap without dragging.
            if (event.detail === 0) swap();
          }}
        >
          <GripVertical size={18} aria-hidden="true" />
        </button>
      )}
      <div className="relative z-10 ml-auto flex shrink-0 items-center gap-1">
        {children}
        {layout && <button type="button" onClick={() => layout.onChange(layout.mode === "split" ? view : "split")}
        aria-label={layout.mode === "split" ? `Maximize ${title}` : "Return to Split"}
        className="bb-button bb-quiet grid size-9 shrink-0 place-items-center">
        {layout.mode === "split" ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
      </button>}
      </div>
      {drag && createPortal(
        <div aria-hidden="true" style={{ left: drag.x, top: drag.y }}
          className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-lg border border-bb-border bg-bb-panel px-3 py-2 text-xs font-medium text-bb-text shadow-lg">
          <GripVertical size={15} /> {title}
        </div>,
        document.body,
      )}
    </header>
  );
}
