"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import {
  cutHeightCm,
  formatPieceSize,
  MM_PER_CM,
  rulerIntervalCm,
  patternSvgMetrics,
  type PatternPieceData,
} from "./patternData";
import { buildPiecePath } from "./patternShapes";
import {
  usePatternViewport,
  type PatternTool,
} from "./PatternViewportContext";
import {
  fabricGradientSvgStops,
  gradientForPiece,
  type FabricGradient,
} from "@/lib/fabricGradient";
import { useEditorDesign } from "../EditorDesignContext";
import { IMAGE_TYPES } from "@/lib/designDocument";
import { LayerSelection } from "./LayerSelection";
import { PrintLayersOverlay } from "./PrintLayersOverlay";
import {
  globalMmToPieceLocal,
  hitTestPiece,
  PATTERN_RULER_INSET_LEFT,
  PATTERN_RULER_INSET_TOP,
  pieceLocalToGlobalMm,
  screenToPatternMm,
} from "@/lib/patternCoordinates";
import type {
  PatternPieceId,
  PrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import { requestPatternTool } from "./patternToolBridge";
import { hitTestLayerBody } from "@/lib/patternLayerGeometry";
import {
  TextLayerInlineEditor,
  textLayerFromEditedContent,
} from "./TextLayerInlineEditor";

import {
  pieceUsesFabricGradient,
  type PieceColors,
} from "@/lib/pieceColors";

type PatternCanvasProps = {
  thumbnail?: boolean;
  onPlacementEnd?: (id: string) => void;
  fitRequest?: number;
  focusLayerRequest?: { id: string; token: number; onlyIfZoomed?: boolean } | null;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
};

const PIECE_STROKE = "var(--bb-piece-stroke)";
const CENTER_LINE = "var(--bb-piece-guide)";

const subscribeToHydration = () => () => {};

export function PatternCanvas({
  thumbnail,
  onPlacementEnd,
  fitRequest,
  focusLayerRequest,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
}: PatternCanvasProps) {
  const {
    layers,
    patternSide,
    selectedLayerId,
    selectLayer,
    updateLayer,
    updateLayerTransform,
    removeLayer,
    setActivePieceId,
    activePieceId,
    addTextLayer,
    pasteLayerClone,
    importImageFile,
    commitHistory,
    patternPieces,
  } = useEditorDesign();

  /** Snapshot of the last Ctrl/Cmd+C layer for Ctrl/Cmd+V paste. */
  const layerClipboardRef = useRef<PrintLayer | null>(null);
  /** Double-click / double-tap inline text editing. */
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  /** Completed click (little/no drag) on a text layer — used for double-tap. */
  const lastTextTapRef = useRef<{ id: string; t: number } | null>(null);
  const moveOriginRef = useRef<{ x: number; y: number } | null>(null);

  const {
    setPan,
    unit,
    showAnnotations,
    activeTool,
    pxPerCm,
    viewportRef,
    setZoomAnchored,
    syncLayoutAtDisplayZoom,
    fitToView,
    getViewportLive,
    registerSheetElement,
    registerViewportElement,
    flushViewport,
  } = usePatternViewport();

  const dragRef = useRef<
    | {
        kind: "pan";
        x: number;
        y: number;
        px: number;
        py: number;
      }
    | {
        kind: "move";
        layerId: string;
        partner?: PrintLayer;
        /** Pointer offset from layer top-left in global pattern mm. */
        grabDx: number;
        grabDy: number;
        widthMm: number;
        heightMm: number;
      }
    | null
  >(null);
  const [isPanning, setIsPanning] = useState(false);
  /** Avoid SSR/client className drift on interactive cursors. */
  const cursorsReady = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  /** Active pointers for pinch-to-zoom (id → client coords). */
  const pointersRef = useRef(
    new Map<number, { x: number; y: number }>(),
  );
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    midpoint: { x: number; y: number };
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingPlaceRef = useRef<{ xMm: number; yMm: number; pieceId: PatternPieceId } | null>(
    null,
  );
  // Prefer live refs so a React commit can't overwrite a newer DOM transform.
  const liveViewport = getViewportLive();

  const svgMetrics = useMemo(() => patternSvgMetrics(patternPieces), [patternPieces]);
  const svgWidthPx = (svgMetrics.widthMm / MM_PER_CM) * pxPerCm;
  const svgHeightPx = (svgMetrics.heightMm / MM_PER_CM) * pxPerCm;

  const fitLayout = useEffectEvent(fitToView);
  useEffect(() => {
    if (fitRequest === undefined) return;
    const frame = requestAnimationFrame(fitLayout);
    return () => cancelAnimationFrame(frame);
  }, [fitRequest]);

  const lastFocusedRequest = useRef<number | null>(null);
  useEffect(() => {
    if (!focusLayerRequest || lastFocusedRequest.current === focusLayerRequest.token) return;
    const layer = layers.find(item => item.id === focusLayerRequest.id);
    if (!layer) return;
    let frame = 0;
    let stopped = false;
    const el = viewportRef.current;
    if (!el) return;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      flushViewport();
    };
    frame = requestAnimationFrame(() => {
      if (el.clientWidth < 10 || el.clientHeight < 10) return;
      lastFocusedRequest.current = focusLayerRequest.token;
      if (focusLayerRequest.onlyIfZoomed && getViewportLive().zoom <= 100) return;
      const center = pieceLocalToGlobalMm(layer.pieceId,
        layer.transform.xMm + layer.transform.widthMm / 2,
        layer.transform.yMm + layer.transform.heightMm / 2);
      if (!center) return;
      syncLayoutAtDisplayZoom(getViewportLive().zoom);
      const start = getViewportLive();
      const availableW = Math.max(1, el.clientWidth - PATTERN_RULER_INSET_LEFT - 24);
      const availableH = Math.max(1, el.clientHeight - PATTERN_RULER_INSET_TOP - 64);
      const zoom = 150;
      const endScale = start.renderScale * zoom / start.zoom;
      const [minX, minY] = svgMetrics.viewBox.split(/\s+/).map(Number);
      const target = {
        x: availableW / 2 - (center.xMm - minX) * pxPerCm / MM_PER_CM * endScale,
        y: availableH / 2 - (center.yMm - minY) * pxPerCm / MM_PER_CM * endScale,
      };
      const began = performance.now();
      const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420;
      const animate = (now: number) => {
        if (stopped) return;
        const progress = duration ? Math.min(1, (now - began) / duration) : 1;
        const eased = progress * progress * (3 - 2 * progress);
        setZoomAnchored(start.zoom + (zoom - start.zoom) * eased);
        setPan({
          x: start.pan.x + (target.x - start.pan.x) * eased,
          y: start.pan.y + (target.y - start.pan.y) * eased,
        });
        if (progress < 1) frame = requestAnimationFrame(animate);
        else flushViewport();
      };
      frame = requestAnimationFrame(animate);
    });
    el.addEventListener("pointerdown", stop, { once: true });
    el.addEventListener("wheel", stop, { once: true });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("wheel", stop);
    };
  }, [focusLayerRequest, layers, viewportRef, svgMetrics, pxPerCm, syncLayoutAtDisplayZoom,
    getViewportLive, setZoomAnchored, setPan, flushViewport]);

  const patternPointFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const el = viewportRef.current;
      if (!el) return null;
      const live = getViewportLive();
      return screenToPatternMm(
        clientX,
        clientY,
        el.getBoundingClientRect(),
        live.pan,
        live.renderScale,
        pxPerCm,
        patternPieces,
      );
    },
    [patternPieces, getViewportLive, pxPerCm, viewportRef],
  );

  const hitTestLayer = useCallback(
    (xMm: number, yMm: number): PrintLayer | null => {
      // Search all visible layers (top z first) so artwork remains selectable
      // even when the pointer sits just outside a piece silhouette.
      const candidates = layers
        .filter((l) => l.side === patternSide && l.visible)
        .sort((a, b) => b.zIndex - a.zIndex);
      for (const layer of candidates) {
        if (layer.locked) continue;
        const local = globalMmToPieceLocal(layer.pieceId, xMm, yMm);
        if (!local) continue;
        if (hitTestLayerBody(local.xMm, local.yMm, layer.transform)) {
          return layer;
        }
      }
      return null;
    },
    [layers, patternSide],
  );

  const beginTextEdit = useCallback(
    (layerId: string) => {
      if (layers.find(layer => layer.id === layerId)?.locked) return;
      dragRef.current = null;
      selectLayer(layerId);
      // Snapshot pre-edit state so Undo restores the previous text.
      commitHistory();
      setEditingTextId(layerId);
    },
    [commitHistory, selectLayer, layers],
  );

  const editingTextLayer = useMemo(
    () =>
      editingTextId
        ? (layers.find(
            (l): l is TextPrintLayer =>
              l.id === editingTextId && l.type === "text",
          ) ?? null)
        : null,
    [editingTextId, layers],
  );

  const selected = layers.find(l =>
    l.id === selectedLayerId && !l.locked && l.visible && l.side === patternSide && l.id !== editingTextLayer?.id,
  );
  const selectedIsText = selected?.type === "text";
  const center = selected && pieceLocalToGlobalMm(
    selected.pieceId,
    selected.transform.xMm + selected.transform.widthMm / 2,
    selected.transform.yMm + selected.transform.heightMm / 2,
  );
  const pxPerMm = pxPerCm * liveViewport.renderScale / MM_PER_CM;
  const [minX, minY] = svgMetrics.viewBox.split(/\s+/).map(Number);

  const beginPanDrag = useCallback(
    (e: React.PointerEvent) => {
      // Viewport pan is locked while a text layer is selected.
      if (selectedIsText) return;
      const live = getViewportLive();
      dragRef.current = {
        kind: "pan",
        x: e.clientX,
        y: e.clientY,
        px: live.pan.x,
        py: live.pan.y,
      };
      setIsPanning(true);
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    [getViewportLive, selectedIsText],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Pattern sheet owns selection; don't let workspace chrome clear it.
      e.stopPropagation();

      // Multi-touch: let the viewport pinch handler own the gesture.
      if (e.pointerType === "touch" && pointersRef.current.size > 1) {
        return;
      }

      const pt = patternPointFromEvent(e.clientX, e.clientY);
      if (!pt) return;

      const pieceId = hitTestPiece(pt.xMm, pt.yMm, patternPieces);


      if (activeTool === "select") {
        const layer = hitTestLayer(pt.xMm, pt.yMm);

        if (layer) {
          selectLayer(layer.id);
          moveOriginRef.current = { x: pt.xMm, y: pt.yMm };
          const globalTopLeft = pieceLocalToGlobalMm(
            layer.pieceId,
            layer.transform.xMm,
            layer.transform.yMm,
          );
          dragRef.current = {
            kind: "move",
            layerId: layer.id,
            partner: layer.sleeveSyncId
              ? layers.find(other => other.id !== layer.id && other.sleeveSyncId === layer.sleeveSyncId)
              : undefined,
            grabDx: globalTopLeft ? pt.xMm - globalTopLeft.xMm : 0,
            grabDy: globalTopLeft ? pt.yMm - globalTopLeft.yMm : 0,
            widthMm: layer.transform.widthMm,
            heightMm: layer.transform.heightMm,
          };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        } else {
          if (pieceId) setActivePieceId(pieceId, true);
          // Empty sheet: clear selection; pan only when text isn’t selected.
          lastTextTapRef.current = null;
          moveOriginRef.current = null;
          if (selectedIsText) {
            selectLayer(null);
            return;
          }
          selectLayer(null);
          beginPanDrag(e);
        }
        return;
      }

      if (activeTool === "text" && pieceId) {
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (local) {
          const id = addTextLayer({
            pieceId,
            side: patternSide,
            atMm: { xMm: local.xMm, yMm: local.yMm },
          });
          requestPatternTool("select");
          beginTextEdit(id);
        }
        return;
      }

      if (activeTool === "image" && pieceId) {
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (local) {
          pendingPlaceRef.current = {
            pieceId,
            xMm: local.xMm - 40,
            yMm: local.yMm - 40,
          };
          fileRef.current?.click();
        }
      }
    },
    [
      patternPieces,
      activeTool,
      addTextLayer,
      layers,
      beginPanDrag,
      hitTestLayer,
      patternPointFromEvent,
      patternSide,
      beginTextEdit,
      selectLayer,
      selectedIsText,
      setActivePieceId,
    ],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.kind === "pan") {
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        setPan({ x: drag.px + dx, y: drag.py + dy });
        return;
      }

      if (drag.kind === "move") {
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        if (!pt) return;
        const layer = layers.find((l) => l.id === drag.layerId);
        if (!layer) return;

        // Keep the grab point under the cursor in global pattern space.
        const topLeftGlobalX = pt.xMm - drag.grabDx;
        const topLeftGlobalY = pt.yMm - drag.grabDy;
        const centerGlobalX = topLeftGlobalX + drag.widthMm / 2;
        const centerGlobalY = topLeftGlobalY + drag.heightMm / 2;

        // Only switch pieces when the centre actually enters another piece —
        // never “snap” to nearest while overhanging empty sheet (that was
        // remapping coords and looking like a resize).
        const hitPiece = hitTestPiece(centerGlobalX, centerGlobalY, patternPieces);
        const targetPiece = hitPiece ?? layer.pieceId;
        const local = globalMmToPieceLocal(
          targetPiece,
          topLeftGlobalX,
          topLeftGlobalY,
        );
        if (!local) return;

        // Freeze box size from drag start so piece changes / overhang never resize.
        const transform = {
          ...layer.transform,
          xMm: local.xMm,
          yMm: local.yMm,
          widthMm: drag.widthMm,
          heightMm: drag.heightMm,
        };

        if (targetPiece !== layer.pieceId) {
          setActivePieceId(targetPiece);
          updateLayer(
            drag.layerId,
            { pieceId: targetPiece, transform },
            false,
          );
          if (drag.partner && layer.sleeveSyncId) {
            updateLayer(drag.partner.id, { transform: { ...drag.partner.transform } }, false);
            drag.partner = undefined;
          }
        } else {
          updateLayerTransform(
            drag.layerId,
            {
              xMm: transform.xMm,
              yMm: transform.yMm,
              widthMm: transform.widthMm,
              heightMm: transform.heightMm,
            },
            false,
          );
        }
        return;
      }

    },
    [
      patternPieces,
      layers,
      patternPointFromEvent,
      setActivePieceId,
      setPan,
      updateLayer,
      updateLayerTransform,
    ],
  );

  const onDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (activeTool !== "select") return;
      const pt = patternPointFromEvent(e.clientX, e.clientY);
      if (!pt) return;
      const layer = hitTestLayer(pt.xMm, pt.yMm);
      if (layer?.type === "text") {
        e.preventDefault();
        beginTextEdit(layer.id);
        setActivePieceId(layer.pieceId);
      }
    },
    [
      activeTool,
      beginTextEdit,
      hitTestLayer,
      patternPointFromEvent,
      setActivePieceId,
    ],
  );

  const onPointerUp = useCallback(
    (e?: React.PointerEvent) => {
      const drag = dragRef.current;
      if (drag?.kind === "move" && e) {
        const layer = layers.find((l) => l.id === drag.layerId);
        const origin = moveOriginRef.current;
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        const movedMm =
          origin && pt
            ? Math.hypot(pt.xMm - origin.x, pt.yMm - origin.y)
            : 999;
        // Short click (not a drag) on text → count toward double-tap.
        if (layer?.type === "text" && movedMm < 2.5) {
          const now = Date.now();
          const prev = lastTextTapRef.current;
          if (prev && prev.id === layer.id && now - prev.t < 400) {
            lastTextTapRef.current = null;
            moveOriginRef.current = null;
            dragRef.current = null;
            setIsPanning(false);
            beginTextEdit(layer.id);
            return;
          }
          lastTextTapRef.current = { id: layer.id, t: now };
        } else {
          lastTextTapRef.current = null;
        }
        commitHistory();
        if (origin && pt && movedMm > 0.01) onPlacementEnd?.(drag.layerId);
      }
      moveOriginRef.current = null;
      dragRef.current = null;
      setIsPanning(false);
      flushViewport();
    },
    [
      beginTextEdit,
      commitHistory,
      onPlacementEnd,
      flushViewport,
      layers,
      patternPointFromEvent,
    ],
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const isTypingTarget = (t: EventTarget | null) => {
      if (!(t instanceof HTMLElement)) return false;
      const tag = t.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        t.isContentEditable
      );
    };
    const cloneLayerSnapshot = (layer: PrintLayer): PrintLayer =>
      ({
        ...layer,
        transform: { ...layer.transform },
        ...(layer.type === "image"
          ? { naturalSize: { ...layer.naturalSize } }
          : {}),
      }) as PrintLayer;

    const onKey = async (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (
        (e.key === "Backspace" || e.key === "Delete") &&
        selectedLayerId &&
        !layers.find(layer => layer.id === selectedLayerId)?.locked &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        removeLayer(selectedLayerId);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "c" || e.key === "C") && selectedLayerId) {
        const layer = layers.find((l) => l.id === selectedLayerId);
        if (!layer) return;
        e.preventDefault();
        layerClipboardRef.current = cloneLayerSnapshot(layer);
        return;
      }

      if (mod && (e.key === "v" || e.key === "V")) {
        const clip = layerClipboardRef.current;
        if (clip) {
          e.preventDefault();
          pasteLayerClone(clip);
          // Cascade offset for repeated pastes.
          layerClipboardRef.current = {
            ...clip,
            transform: {
              ...clip.transform,
              xMm: clip.transform.xMm + 8,
              yMm: clip.transform.yMm + 8,
            },
          };
          return;
        }

        const items = await navigator.clipboard.read?.().catch(() => null);
        if (items) {
          for (const item of items) {
            for (const type of item.types) {
              if (type.startsWith("image/")) {
                e.preventDefault();
                const blob = await item.getType(type);
                const file = new File([blob], "paste.png", { type });
                await importImageFile(file);
                return;
              }
            }
          }
        }
      }
    };
    // Capture on window so shortcuts work even if focus left the viewport
    // (e.g. after clicking a layer), but skip when typing in form fields.
    window.addEventListener("keydown", onKey);
    el.tabIndex = 0;
    return () => window.removeEventListener("keydown", onKey);
  }, [
    layers,
    importImageFile,
    pasteLayerClone,
    removeLayer,
    selectedLayerId,
    viewportRef,
  ]);

  const gridSize = Math.max(10, pxPerCm * rulerIntervalCm(unit) * liveViewport.renderScale);

  const resizeViewport = useEffectEvent((inspectorResized: boolean) => {
    const zoom = inspectorResized && selectedLayerId ? getViewportLive().zoom : 100;
    syncLayoutAtDisplayZoom(zoom);
  });

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const workspace = el.closest(".bb-workspace");
    const inspector = workspace?.querySelector(".bb-inspector");
    const layersPanel = workspace?.querySelector(".bb-layer-panel");
    const sidebarWidth = () => (inspector?.clientWidth ?? 0) + (layersPanel?.clientWidth ?? 0);
    let inspectorWidth = sidebarWidth();
    let inspectorHeight = inspector?.clientHeight;
    const observer = new ResizeObserver(([entry]) => {
      if (thumbnail || entry.contentRect.width < 10 || entry.contentRect.height < 10) return;
      // A canvas selection can reopen the inspector. Reframe the same point
      // at the existing zoom during that transition, including intermediate frames.
      const nextWidth = sidebarWidth();
      const nextHeight = inspector?.clientHeight;
      resizeViewport(nextWidth !== inspectorWidth || nextHeight !== inspectorHeight);
      inspectorWidth = nextWidth;
      inspectorHeight = nextHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [thumbnail, viewportRef]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpad pinch (and ctrl/meta+wheel) → zoom; otherwise pan the view.
      if (e.ctrlKey || e.metaKey) {
        if (!e.deltaY) return;
        // Trackpads send many tiny pixel deltas. Keep them fractional and
        // retain the 10-point step for a full mouse-wheel notch.
        const delta = e.deltaMode === 0
          ? Math.max(-10, Math.min(10, -e.deltaY))
          : -Math.sign(e.deltaY) * 10;
        setZoomAnchored(z => z + delta, {
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }
      if (selectedIsText) return;
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [selectedIsText, setPan, setZoomAnchored, viewportRef]);

  // Pinch-to-zoom via two simultaneous touch pointers.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const distOf = (
      a: { x: number; y: number },
      b: { x: number; y: number },
    ) => Math.hypot(a.x - b.x, a.y - b.y);

    const midOf = (
      a: { x: number; y: number },
      b: { x: number; y: number },
    ) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || (e.target as Element).closest("[data-selection-controls], textarea")) return;
      // The native listener runs before React's delegated sheet pointerdown.
      // Count this finger here, and reserve only the second one for pinch.
      if (pointersRef.current.size >= 2) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        dragRef.current = null;
        setIsPanning(false);
        const pts = [...pointersRef.current.values()];
        pinchRef.current = {
          startDist: Math.max(1, distOf(pts[0], pts[1])),
          startZoom: getViewportLive().zoom,
          midpoint: midOf(pts[0], pts[1]),
        };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size < 2 || !pinchRef.current) return;
      e.preventDefault();
      const pts = [...pointersRef.current.values()];
      const dist = Math.max(1, distOf(pts[0], pts[1]));
      const mid = midOf(pts[0], pts[1]);
      const ratio = dist / pinchRef.current.startDist;
      const nextZoom = pinchRef.current.startZoom * ratio;
      const previous = pinchRef.current.midpoint;
      setZoomAnchored(nextZoom, { clientX: previous.x, clientY: previous.y });
      setPan(pan => ({ x: pan.x + mid.x - previous.x, y: pan.y + mid.y - previous.y }));
      pinchRef.current.midpoint = mid;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
      }
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove, { passive: false });
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
    };
  }, [getViewportLive, setPan, setZoomAnchored, viewportRef]);

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const place = pendingPlaceRef.current;
    pendingPlaceRef.current = null;
    if (!file || !place) return;
    void placeFile(file, place);
  };

  async function placeFile(file: File, place: NonNullable<typeof pendingPlaceRef.current>) {
    const placed = await importImageFile(file, {
      pieceId: place.pieceId,
      atMm: { xMm: place.xMm, yMm: place.yMm },
    });
    if (placed) requestPatternTool("select");
  };

  const onViewportPointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Click/drag on the dotted chrome (outside the pattern sheet).
      if (e.target !== e.currentTarget || pointersRef.current.size > 1) return;
      if (activeTool !== "select") return;
      lastTextTapRef.current = null;
      moveOriginRef.current = null;
      if (selectedIsText) {
        selectLayer(null);
        return;
      }
      selectLayer(null);
      beginPanDrag(e);
    },
    [activeTool, beginPanDrag, selectLayer, selectedIsText],
  );

  const setViewportNode = useCallback(
    (node: HTMLDivElement | null) => {
      registerViewportElement(node);
    },
    [registerViewportElement],
  );

  const setSheetNode = useCallback(
    (node: HTMLDivElement | null) => {
      registerSheetElement(node);
    },
    [registerSheetElement],
  );

  const selectionId = !thumbnail && activeTool === "select" ? selected?.id : undefined;

  // Zoom and pan only move the sheet. Reuse the SVG including its text
  // layout, print clips and uploaded images while the viewport changes.
  const artwork = useMemo(() => (
    <>
      <defs>
        <filter
          id="pieceShadow"
          x="-8%"
          y="-8%"
          width="116%"
          height="116%"
        >
          <feDropShadow
            dx="0"
            dy="1"
            stdDeviation="1.2"
            floodColor="#000000"
            floodOpacity="0.22"
          />
        </filter>
        {colorMode === "gradient" && patternPieces.map(({ id, folded }) => {
          const gradient = gradientForPiece(fabricGradient, id);
          if (!gradient) return null;
          return <linearGradient key={id} id={`fabric-gradient-fill-${id}`} x1="0" y1="0" x2="0" y2={folded ? "50%" : "100%"} spreadMethod={folded ? "reflect" : "pad"} gradientUnits="objectBoundingBox">
            {fabricGradientSvgStops(gradient).map((stop, index) => <stop key={index} offset={stop.offset} stopColor={`color-mix(in srgb, ${stop.color} ${stop.opacity * 100}%, white)`} />)}
          </linearGradient>;
        })}
      </defs>
      {patternPieces.map((piece) => (
        <PatternPiece
          key={piece.id}
          piece={piece}
          active={piece.id === activePieceId}
          onActivate={() => { selectLayer(null); setActivePieceId(piece.id as PatternPieceId, true); }}
          fabricFill={
            colorMode === "gradient" &&
            pieceUsesFabricGradient(piece.id as PatternPieceId) && gradientForPiece(fabricGradient, piece.id)
              ? `url(#fabric-gradient-fill-${piece.id})`
              : (pieceColors[piece.id as PatternPieceId] ?? fabricColor)
          }
          unit={unit}
          showAnnotations={showAnnotations}
          showDecorLogo={
            !!piece.showLogo &&
            !layers.some((l) => l.pieceId === piece.id && l.visible)
          }
        />
      ))}
      {patternPieces.map((piece) => {
        const x = piece.xCm * MM_PER_CM;
        const y = piece.yCm * MM_PER_CM;
        return (
          <PrintLayersOverlay
            key={`prints-${piece.id}`}
            pieceId={piece.id as PatternPieceId}
            pieceXMm={x}
            pieceYMm={y}
            layers={layers}
            patternSide={patternSide}
            selectionId={selectionId}
            editingTextId={editingTextId}
          />
        );
      })}
    </>
  ), [
    colorMode, fabricGradient, patternPieces, activePieceId, selectLayer, setActivePieceId,
    pieceColors, fabricColor, unit, showAnnotations, layers, patternSide, editingTextId, selectionId,
  ]);

  return (
    <div
      ref={setViewportNode}
      className={cn(
        "bb-pattern-viewport bb-pattern-dots absolute inset-0 overflow-hidden overscroll-none outline-none touch-none",
        cursorsReady &&
          activeTool === "select" &&
          !selectedIsText &&
          (isPanning ? "cursor-grabbing" : "cursor-grab"),
        cursorsReady &&
          activeTool === "select" &&
          selectedIsText &&
          "cursor-default",
      )}
      onPointerDown={onViewportPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => onPointerUp()}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const file = [...e.dataTransfer.files].find(f => f.type.startsWith("image/")) ?? e.dataTransfer.files[0];
        if (!file) return;
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        const pieceId = pt ? hitTestPiece(pt.xMm, pt.yMm, patternPieces) : null;
        if (!pieceId || !pt) return;
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (!local) return;
        void placeFile(file, { pieceId, xMm: local.xMm - 40, yMm: local.yMm - 40 });
      }}
      style={
        {
          "--pattern-dot-size": `${gridSize}px`,
          backgroundPosition: `${liveViewport.pan.x}px ${liveViewport.pan.y}px`,
        } as React.CSSProperties
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={onFilePick}
      />
      <div
        // The inset SVG fits by viewBox, without the editor’s zoom and ruler offsets.
        ref={thumbnail ? null : setSheetNode}
        className={cn(
          "absolute origin-top-left touch-none will-change-transform",
          cursorsReady &&
            activeTool === "select" &&
            !selectedIsText &&
            (isPanning ? "cursor-grabbing" : "cursor-grab"),
          cursorsReady &&
            activeTool === "select" &&
            selectedIsText &&
            "cursor-default",
          cursorsReady &&
            (activeTool === "image" || activeTool === "text") &&
            "cursor-crosshair",
        )}
        style={thumbnail ? { inset: 0 } : {
          left: PATTERN_RULER_INSET_LEFT,
          top: PATTERN_RULER_INSET_TOP,
          width: svgWidthPx,
          height: svgHeightPx,
          transform: `translate(${liveViewport.pan.x}px, ${liveViewport.pan.y}px) scale(${liveViewport.renderScale})`,
        }}
        onPointerDown={onPointerDown}
        onDoubleClick={onDoubleClick}
      >
        {activeTool !== "select" && (
          <PlacementHint activeTool={activeTool} />
        )}
        <svg
          width={thumbnail ? "100%" : svgWidthPx}
          height={thumbnail ? "100%" : svgHeightPx}
          viewBox={svgMetrics.viewBox}
          className="group/sheet block"
          aria-label="Sewing pattern pieces"
          data-selectable={activeTool === "select" && !isPanning ? "" : undefined}
        >
          {artwork}
        </svg>
      </div>
      {!thumbnail && activeTool === "select" && selected && center && (
        <LayerSelection
          onPlacementEnd={onPlacementEnd}
          key={selected.id}
          layer={selected}
          viewport={viewportRef}
          centerX={PATTERN_RULER_INSET_LEFT + liveViewport.pan.x + (center.xMm - minX) * pxPerMm}
          centerY={PATTERN_RULER_INSET_TOP + liveViewport.pan.y + (center.yMm - minY) * pxPerMm}
          pxPerMm={pxPerMm}
          unit={unit}
        />
      )}
      {editingTextLayer && (
        <TextLayerInlineEditor
          key={editingTextLayer.id}
          layer={editingTextLayer}
          pan={liveViewport.pan}
          scale={liveViewport.renderScale}
          pxPerCm={pxPerCm}
          onChange={(text) => {
            updateLayer(
              editingTextLayer.id,
              (l) =>
                l.type === "text"
                  ? ({ ...l, ...textLayerFromEditedContent(l, text) } as PrintLayer)
                  : l,
              false,
            );
          }}
          onCommit={() => {
            commitHistory();
            setEditingTextId(null);
          }}
          onCancel={(originalText) => {
            updateLayer(
              editingTextLayer.id,
              (l) =>
                l.type === "text"
                  ? ({
                      ...l,
                      ...textLayerFromEditedContent(l, originalText),
                    } as PrintLayer)
                  : l,
              false,
            );
            commitHistory();
            setEditingTextId(null);
          }}
        />
      )}
    </div>
  );
}

function PlacementHint({ activeTool }: { activeTool: PatternTool }) {
  const message =
    activeTool === "text"
      ? "Tap a piece to add text"
      : "Choose a piece for your image";
  return (
    <div
      className="bb-placement-hint pointer-events-none absolute left-1/2 top-14 z-30 w-max max-w-[85%] -translate-x-1/2 text-center rounded-lg border border-bb-accent/40 bg-white px-3 py-1.5 text-[12px] text-bb-text shadow-md dark:bg-bb-surface/95"
      aria-live="polite"
    >
      {message}
    </div>
  );
}

function PatternPiece({
  piece,
  fabricFill,
  unit,
  showAnnotations,
  showDecorLogo,
  active,
  onActivate,
}: {
  piece: PatternPieceData;
  fabricFill: string;
  unit: "mm" | "cm" | "in";
  showAnnotations: boolean;
  showDecorLogo: boolean;
  active: boolean;
  onActivate: () => void;
}) {
  const x = piece.xCm * MM_PER_CM;
  const y = piece.yCm * MM_PER_CM;
  const w = piece.widthCm * MM_PER_CM;
  const h = piece.heightCm * MM_PER_CM;
  const cx = x + w / 2;

  const cutH = cutHeightCm(piece) * MM_PER_CM;
  const path = buildPiecePath(piece, x, y, w, cutH);

  const sizeLabel = formatPieceSize(
    piece.widthCm,
    cutHeightCm(piece),
    piece.cut,
    unit,
  );

  const showCenterLine =
    showAnnotations && (piece.kind === "sleeve" || piece.kind === "body");

  return (
    <g filter="url(#pieceShadow)" pointerEvents="none">
      <path
        className="group-data-selectable/sheet:pointer-events-auto group-data-selectable/sheet:cursor-pointer active:cursor-grabbing"
        role="button"
        tabIndex={0}
        aria-label={`Select ${piece.label}`}
        aria-pressed={active}
        onKeyDown={event => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          event.stopPropagation();
          onActivate();
        }}
        data-pattern-piece={piece.id}
        d={path}
        fill={fabricFill}
        stroke={active ? "var(--bb-text)" : PIECE_STROKE}
        strokeWidth={active ? 2.5 : 1.35}
        strokeLinejoin="round"
      />
      {piece.folded && (
        <g pointerEvents="none">
          <rect x={x} y={y + h} width={w} height={cutH - h} fill="#101017" opacity={0.5} />
          <line x1={x} x2={x + w} y1={y + h} y2={y + h}
            stroke="white" strokeDasharray="5 4" strokeWidth={1.3} />
          <text x={cx} y={y + h * 1.5} textAnchor="middle" dominantBaseline="middle"
            fontSize={16} fontWeight={500} fill="white">Folds inside</text>
        </g>
      )}
      {showCenterLine && (
        <line
          x1={cx}
          y1={y + (piece.kind === "body" ? h * 0.06 : h * 0.12)}
          x2={cx}
          y2={y + h - (piece.kind === "body" ? h * 0.02 : h * 0.04)}
          stroke={CENTER_LINE}
          strokeWidth={0.9}
          strokeDasharray="5 4"
          opacity={0.9}
        />
      )}
      {showDecorLogo && (
        <image
          href="/Forgex-Builder-Logo.png"
          x={cx - 34}
          y={y + h * 0.38}
          width={68}
          height={68}
          preserveAspectRatio="xMidYMid meet"
          opacity={0.94}
        />
      )}
      <text
        x={cx}
        y={y - 22}
        textAnchor="middle"
        fill="var(--bb-text)"
        fontSize={24}
        fontWeight={600}
      >
        {piece.label}
      </text>
      {showAnnotations && (
        <text
          x={cx}
          y={y + cutH + 34}
          textAnchor="middle"
          fill="var(--bb-measurement)"
          fontSize={19}
          fontWeight={500}
        >
          {piece.atlas && "≈ "}{sizeLabel}
        </text>
      )}
    </g>
  );
}
