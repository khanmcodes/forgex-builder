"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  formatPieceSize,
  MM_PER_CM,
  patternSvgMetrics,
  PATTERN_PIECES,
  type PatternPieceData,
} from "./patternData";
import { buildPiecePath } from "./patternShapes";
import {
  PATTERN_ZOOM_DEFAULT,
  usePatternViewport,
  type PatternTool,
} from "./PatternViewportContext";
import {
  fabricGradientSvgStops,
  type FabricGradient,
} from "@/lib/fabricGradient";
import { useEditorDesign } from "../EditorDesignContext";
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
  ImagePrintLayer,
  PatternPieceId,
  PrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import { fitImageToMm } from "@/lib/designDocument";
import { requestPatternTool } from "./patternToolBridge";
import {
  angleDegAroundLayerCenter,
  hitTestDeleteHandle,
  hitTestLayerBody,
  hitTestResizeHandle,
  hitTestRotateHandle,
  resizeTransformFromHandle,
  type ResizeHandle,
} from "@/lib/patternLayerGeometry";
import { fitTextTransformToContent } from "@/lib/textLayerMeasure";
import {
  TextLayerInlineEditor,
  textLayerFromEditedContent,
} from "./TextLayerInlineEditor";

import {
  pieceUsesFabricGradient,
  type PieceColors,
} from "@/lib/pieceColors";

type PatternCanvasProps = {
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
};

const PIECE_STROKE = "var(--bb-piece-stroke)";
const CENTER_LINE = "var(--bb-piece-guide)";

export function PatternCanvas({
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
    addImageLayer,
    addTextLayer,
    pasteLayerClone,
    pasteImageFromClipboard,
    commitHistory,
  } = useEditorDesign();

  /** Snapshot of the last Ctrl/Cmd+C layer for Ctrl/Cmd+V paste. */
  const layerClipboardRef = useRef<PrintLayer | null>(null);
  /** Double-click / double-tap inline text editing. */
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  /** Completed click (little/no drag) on a text layer — used for double-tap. */
  const lastTextTapRef = useRef<{ id: string; t: number } | null>(null);
  const moveOriginRef = useRef<{ x: number; y: number } | null>(null);

  const {
    zoom,
    pan,
    setPan,
    unit,
    showAnnotations,
    activeTool,
    pxPerCm,
    viewportRef,
    setZoomAnchored,
    renderZoomPercent,
    syncLayoutAtDisplayZoom,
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
        /** Pointer offset from layer top-left in global pattern mm. */
        grabDx: number;
        grabDy: number;
        widthMm: number;
        heightMm: number;
      }
    | {
        kind: "resize";
        layerId: string;
        handle: ResizeHandle;
        startTransform: PrintLayer["transform"];
        lockAspect: boolean;
        aspect: number | null;
        startFontSize?: number;
      }
    | {
        kind: "rotate";
        layerId: string;
        startAngleDeg: number;
        startRotationDeg: number;
      }
    | null
  >(null);
  const [isPanning, setIsPanning] = useState(false);
  /** Avoid SSR/client className drift on interactive cursors. */
  const [cursorsReady, setCursorsReady] = useState(false);
  useEffect(() => {
    setCursorsReady(true);
  }, []);
  /** Active pointers for pinch-to-zoom (id → client coords). */
  const pointersRef = useRef(
    new Map<number, { x: number; y: number }>(),
  );
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
  } | null>(null);
  const zoomLiveRef = useRef(zoom);
  useEffect(() => {
    zoomLiveRef.current = zoom;
  }, [zoom]);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingPlaceRef = useRef<{ xMm: number; yMm: number; pieceId: PatternPieceId } | null>(
    null,
  );
  const scale = renderZoomPercent / 100;
  // Prefer live refs so a React commit can't overwrite a newer DOM transform.
  const liveViewport = getViewportLive();

  const svgMetrics = useMemo(() => patternSvgMetrics(), []);
  const svgWidthPx = (svgMetrics.widthMm / MM_PER_CM) * pxPerCm;
  const svgHeightPx = (svgMetrics.heightMm / MM_PER_CM) * pxPerCm;
  const gradientY2 = useMemo(() => {
    const metrics = patternSvgMetrics();
    return metrics.heightMm + 200;
  }, []);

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
      );
    },
    [getViewportLive, pxPerCm, viewportRef],
  );

  const hitTestLayer = useCallback(
    (xMm: number, yMm: number): PrintLayer | null => {
      // Search all visible layers (top z first) so artwork remains selectable
      // even when the pointer sits just outside a piece silhouette.
      const candidates = layers
        .filter((l) => l.side === patternSide && l.visible)
        .sort((a, b) => b.zIndex - a.zIndex);
      for (const layer of candidates) {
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
      dragRef.current = null;
      selectLayer(layerId);
      // Snapshot pre-edit state so Undo restores the previous text.
      commitHistory();
      setEditingTextId(layerId);
    },
    [commitHistory, selectLayer],
  );

  useEffect(() => {
    if (editingTextId && !layers.some((l) => l.id === editingTextId)) {
      setEditingTextId(null);
    }
  }, [editingTextId, layers]);

  const selectedIsText = useMemo(() => {
    if (!selectedLayerId) return false;
    return layers.some(
      (l) => l.id === selectedLayerId && l.type === "text",
    );
  }, [layers, selectedLayerId]);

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
      if (e.pointerType === "touch" && pointersRef.current.size >= 1) {
        return;
      }

      const pt = patternPointFromEvent(e.clientX, e.clientY);
      if (!pt) return;

      const pieceId = hitTestPiece(pt.xMm, pt.yMm);
      if (pieceId) setActivePieceId(pieceId);

      if (activeTool === "select") {
        const layer = hitTestLayer(pt.xMm, pt.yMm);

        // Another print layer under the pointer always wins over the selected
        // layer’s handles (labels/stitching are non-interactive).
        if (layer && layer.id !== selectedLayerId) {
          selectLayer(layer.id);
          setActivePieceId(layer.pieceId);
          moveOriginRef.current = { x: pt.xMm, y: pt.yMm };
          const globalTopLeft = pieceLocalToGlobalMm(
            layer.pieceId,
            layer.transform.xMm,
            layer.transform.yMm,
          );
          dragRef.current = {
            kind: "move",
            layerId: layer.id,
            grabDx: globalTopLeft ? pt.xMm - globalTopLeft.xMm : 0,
            grabDy: globalTopLeft ? pt.yMm - globalTopLeft.yMm : 0,
            widthMm: layer.transform.widthMm,
            heightMm: layer.transform.heightMm,
          };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          return;
        }

        if (selectedLayerId) {
          const selected = layers.find((l) => l.id === selectedLayerId);
          const selectedLocal = selected
            ? globalMmToPieceLocal(selected.pieceId, pt.xMm, pt.yMm)
            : null;
          if (selected && selectedLocal) {
            if (
              hitTestDeleteHandle(
                selectedLocal.xMm,
                selectedLocal.yMm,
                selected.transform,
              )
            ) {
              removeLayer(selected.id);
              return;
            }

            if (
              hitTestRotateHandle(
                selectedLocal.xMm,
                selectedLocal.yMm,
                selected.transform,
              )
            ) {
              dragRef.current = {
                kind: "rotate",
                layerId: selected.id,
                startAngleDeg: angleDegAroundLayerCenter(
                  selectedLocal.xMm,
                  selectedLocal.yMm,
                  selected.transform,
                ),
                startRotationDeg: selected.transform.rotationDeg,
              };
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              return;
            }

            const handle = hitTestResizeHandle(
              selectedLocal.xMm,
              selectedLocal.yMm,
              selected.transform,
            );
            if (handle) {
              const lockAspect =
                selected.type === "image" ||
                selected.type === "text" ||
                e.shiftKey;
              const aspect =
                selected.type === "image"
                  ? (selected as ImagePrintLayer).naturalSize.w /
                    (selected as ImagePrintLayer).naturalSize.h
                  : selected.transform.widthMm /
                    Math.max(1e-6, selected.transform.heightMm);
              dragRef.current = {
                kind: "resize",
                layerId: selected.id,
                handle,
                startTransform: { ...selected.transform },
                lockAspect,
                aspect: Number.isFinite(aspect) && aspect > 0 ? aspect : null,
                startFontSize:
                  selected.type === "text" ? selected.fontSize : undefined,
              };
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              return;
            }
          }
        }

        if (layer) {
          selectLayer(layer.id);
          setActivePieceId(layer.pieceId);
          moveOriginRef.current = { x: pt.xMm, y: pt.yMm };
          const globalTopLeft = pieceLocalToGlobalMm(
            layer.pieceId,
            layer.transform.xMm,
            layer.transform.yMm,
          );
          dragRef.current = {
            kind: "move",
            layerId: layer.id,
            grabDx: globalTopLeft ? pt.xMm - globalTopLeft.xMm : 0,
            grabDy: globalTopLeft ? pt.yMm - globalTopLeft.yMm : 0,
            widthMm: layer.transform.widthMm,
            heightMm: layer.transform.heightMm,
          };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        } else {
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
      activeTool,
      addTextLayer,
      beginPanDrag,
      hitTestLayer,
      layers,
      patternPointFromEvent,
      patternSide,
      beginTextEdit,
      removeLayer,
      selectLayer,
      selectedIsText,
      selectedLayerId,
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
        const hitPiece = hitTestPiece(centerGlobalX, centerGlobalY);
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

      if (drag.kind === "resize") {
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        if (!pt) return;
        const layer = layers.find((l) => l.id === drag.layerId);
        if (!layer) return;
        const nowLocal = globalMmToPieceLocal(layer.pieceId, pt.xMm, pt.yMm);
        if (!nowLocal) return;
        const next = resizeTransformFromHandle(
          drag.startTransform,
          drag.handle,
          nowLocal.xMm,
          nowLocal.yMm,
          drag.lockAspect || e.shiftKey,
          drag.aspect,
        );
        if (layer.type === "text" && drag.startFontSize) {
          const scale =
            next.widthMm / Math.max(1e-6, drag.startTransform.widthMm);
          const fontSize = Math.max(
            1,
            Math.round(drag.startFontSize * scale * 10) / 10,
          );
          const box = fitTextTransformToContent({
            ...layer,
            fontSize,
            transform: { ...layer.transform, ...next },
          });
          updateLayer(
            drag.layerId,
            { fontSize, transform: { ...layer.transform, ...box } },
            false,
          );
          return;
        }
        updateLayerTransform(
          drag.layerId,
          {
            xMm: next.xMm,
            yMm: next.yMm,
            widthMm: next.widthMm,
            heightMm: next.heightMm,
          },
          false,
        );
        return;
      }

      if (drag.kind === "rotate") {
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        if (!pt) return;
        const layer = layers.find((l) => l.id === drag.layerId);
        if (!layer) return;
        const nowLocal = globalMmToPieceLocal(layer.pieceId, pt.xMm, pt.yMm);
        if (!nowLocal) return;
        const angle = angleDegAroundLayerCenter(
          nowLocal.xMm,
          nowLocal.yMm,
          layer.transform,
        );
        let next = drag.startRotationDeg + (angle - drag.startAngleDeg);
        if (e.shiftKey) {
          // Snap to 15° while holding Shift.
          next = Math.round(next / 15) * 15;
        }
        updateLayerTransform(drag.layerId, { rotationDeg: next }, false);
      }
    },
    [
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
      } else if (drag?.kind === "resize" || drag?.kind === "rotate") {
        commitHistory();
        lastTextTapRef.current = null;
      }
      moveOriginRef.current = null;
      dragRef.current = null;
      setIsPanning(false);
      flushViewport();
    },
    [
      beginTextEdit,
      commitHistory,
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
                await pasteImageFromClipboard(file);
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
    pasteImageFromClipboard,
    pasteLayerClone,
    removeLayer,
    selectedLayerId,
    viewportRef,
  ]);

  const gridSize = Math.max(10, pxPerCm * 5 * liveViewport.renderScale);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let cancelled = false;
    const alignDefault = () => {
      if (cancelled) return;
      const { width, height } = el.getBoundingClientRect();
      if (width < 10 || height < 10) {
        requestAnimationFrame(alignDefault);
        return;
      }
      syncLayoutAtDisplayZoom(PATTERN_ZOOM_DEFAULT);
    };
    alignDefault();
    return () => {
      cancelled = true;
    };
    // Re-center when sheet size changes (row gaps / piece layout).
  }, [syncLayoutAtDisplayZoom, svgMetrics.heightMm, svgMetrics.widthMm, viewportRef]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onResize = () => {
      if (zoom !== PATTERN_ZOOM_DEFAULT) return;
      syncLayoutAtDisplayZoom(PATTERN_ZOOM_DEFAULT);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [zoom, syncLayoutAtDisplayZoom, viewportRef]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpad pinch (and ctrl/meta+wheel) → zoom; otherwise pan the view.
      if (e.ctrlKey || e.metaKey) {
        const delta = e.deltaY > 0 ? -10 : 10;
        setZoomAnchored((z) => z + delta, {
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
      if (e.pointerType !== "touch") return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        dragRef.current = null;
        setIsPanning(false);
        const pts = [...pointersRef.current.values()];
        pinchRef.current = {
          startDist: Math.max(1, distOf(pts[0], pts[1])),
          startZoom: zoomLiveRef.current,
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
      const nextZoom = Math.round(pinchRef.current.startZoom * ratio);
      setZoomAnchored(nextZoom, { clientX: mid.x, clientY: mid.y });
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
  }, [setZoomAnchored, viewportRef]);

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const place = pendingPlaceRef.current;
    pendingPlaceRef.current = null;
    if (!file || !place) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const { widthMm, heightMm } = fitImageToMm(img.naturalWidth, img.naturalHeight);
        addImageLayer({
          src,
          naturalSize: { w: img.naturalWidth, h: img.naturalHeight },
          pieceId: place.pieceId,
          side: patternSide,
          atMm: { xMm: place.xMm, yMm: place.yMm },
        });
        void widthMm;
        void heightMm;
        requestPatternTool("select");
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const onViewportPointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Click/drag on the dotted chrome (outside the pattern sheet).
      if (e.target !== e.currentTarget) return;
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

  return (
    <div
      ref={setViewportNode}
      className={cn(
        "bb-pattern-dots absolute inset-0 overflow-hidden overscroll-none outline-none touch-none",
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
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const file = [...e.dataTransfer.files].find((f) =>
          f.type.startsWith("image/"),
        );
        if (!file) return;
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        const pieceId = pt ? hitTestPiece(pt.xMm, pt.yMm) : null;
        if (!pieceId || !pt) return;
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (!local) return;
        pendingPlaceRef.current = {
          pieceId,
          xMm: local.xMm - 40,
          yMm: local.yMm - 40,
        };
        const reader = new FileReader();
        reader.onload = () => {
          const src = String(reader.result);
          const img = new Image();
          img.onload = () => {
            addImageLayer({
              src,
              naturalSize: { w: img.naturalWidth, h: img.naturalHeight },
              pieceId,
              side: patternSide,
              atMm: {
                xMm: local.xMm - 40,
                yMm: local.yMm - 40,
              },
            });
            requestPatternTool("select");
          };
          img.src = src;
        };
        reader.readAsDataURL(file);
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
        accept="image/*"
        className="hidden"
        onChange={onFilePick}
      />
      {selectedIsText && (
        <div
          className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-lg border border-bb-border bg-white/95 px-3 py-1.5 text-[12px] text-bb-text shadow-md dark:bg-bb-surface/95"
          role="status"
        >
          Deselect the text to drag
        </div>
      )}
      <div
        ref={setSheetNode}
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
        style={{
          left: PATTERN_RULER_INSET_LEFT,
          top: PATTERN_RULER_INSET_TOP,
          width: svgWidthPx,
          height: svgHeightPx,
          transform: `translate(${liveViewport.pan.x}px, ${liveViewport.pan.y}px) scale(${liveViewport.renderScale})`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => onPointerUp()}
        onPointerCancel={() => onPointerUp()}
        onDoubleClick={onDoubleClick}
      >
        {activeTool !== "select" && (
          <PlacementHint activeTool={activeTool} />
        )}
        <svg
          width={svgWidthPx}
          height={svgHeightPx}
          viewBox={svgMetrics.viewBox}
          className="block"
          aria-label="Sewing pattern pieces"
        >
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
            {colorMode === "gradient" && (
              <linearGradient
                id="fabric-gradient-fill"
                x1="0"
                y1="0"
                x2="0"
                y2={gradientY2}
                gradientUnits="userSpaceOnUse"
              >
                {fabricGradientSvgStops(fabricGradient).map((stop, index) => (
                  <stop
                    key={`fabric-stop-${index}`}
                    offset={stop.offset}
                    stopColor={stop.color}
                    stopOpacity={stop.opacity}
                  />
                ))}
              </linearGradient>
            )}
          </defs>
          {PATTERN_PIECES.map((piece) => (
            <PatternPiece
              key={piece.id}
              piece={piece}
              fabricFill={
                colorMode === "gradient" &&
                pieceUsesFabricGradient(piece.id as PatternPieceId)
                  ? "url(#fabric-gradient-fill)"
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
          {PATTERN_PIECES.map((piece) => {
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
                selectedLayerId={selectedLayerId}
                editingTextId={editingTextId}
              />
            );
          })}
        </svg>
      </div>
      {editingTextLayer && (
        <TextLayerInlineEditor
          key={editingTextLayer.id}
          layer={editingTextLayer}
          pan={pan}
          scale={scale}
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
          onCommit={() => setEditingTextId(null)}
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
      ? "Click a piece to place text · drag to move after"
      : "Click a piece to place an image · or drop a file onto the pattern";
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-14 z-30 -translate-x-1/2 rounded-lg border border-bb-accent/40 bg-white px-3 py-1.5 text-[12px] text-bb-text shadow-md dark:bg-bb-surface/95"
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
}: {
  piece: PatternPieceData;
  fabricFill: string;
  unit: "mm" | "cm" | "in";
  showAnnotations: boolean;
  showDecorLogo: boolean;
}) {
  const x = piece.xCm * MM_PER_CM;
  const y = piece.yCm * MM_PER_CM;
  const w = piece.widthCm * MM_PER_CM;
  const h = piece.heightCm * MM_PER_CM;
  const cx = x + w / 2;

  const path = buildPiecePath(piece, x, y, w, h);

  const sizeLabel = formatPieceSize(
    piece.widthCm,
    piece.heightCm,
    piece.cut,
    unit,
  );

  const showCenterLine =
    showAnnotations && (piece.kind === "sleeve" || piece.kind === "body");

  return (
    <g filter="url(#pieceShadow)" pointerEvents="none">
      <path
        d={path}
        fill={fabricFill}
        stroke={PIECE_STROKE}
        strokeWidth={1.35}
        strokeLinejoin="round"
      />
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
          y={y + h + 34}
          textAnchor="middle"
          fill="var(--bb-measurement)"
          fontSize={19}
          fontWeight={500}
        >
          {sizeLabel}
        </text>
      )}
    </g>
  );
}