"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  rulerIntervalCm,
  MM_PER_CM,
  PATTERN_PIECES, patternSvgMetrics,
  PX_PER_CM,
  type PatternUnit,
} from "./patternData";
import {
  PATTERN_RULER_INSET_LEFT as RULER_INSET_LEFT,
  PATTERN_RULER_INSET_TOP as RULER_INSET_TOP,
} from "@/lib/patternCoordinates";
import { usePatternUnit } from "../editorPreferences";
import { registerPatternToolController } from "./patternToolBridge";

export type PatternTool = "select" | "image" | "text";

/** User-facing zoom UI (100 = default framed view of the pattern). */
export const PATTERN_ZOOM_MIN = 100;
export const PATTERN_ZOOM_MAX = 500;
export const PATTERN_ZOOM_DEFAULT = PATTERN_ZOOM_MIN;
/** At 100% UI zoom, show the pattern 18% smaller than a tight fit. */
export const PATTERN_DEFAULT_FIT_SCALE = 0.82;

export function clampPatternZoom(z: number) {
  return Math.max(PATTERN_ZOOM_MIN, Math.min(PATTERN_ZOOM_MAX, Math.round(z)));
}

// The floating controls occupy the bottom of the dotted canvas at every size.
export const PATTERN_DOCK_SPACE = 64;

function viewportArea(width: number, height: number) {
  // Interpolate the framing so the sheet never jumps at a divider breakpoint.
  const room = Math.max(0, Math.min(1, (width - 480) / 240, (height - 320) / 240));
  return {
    width: Math.max(1, width - RULER_INSET_LEFT - 12 - 28 * room),
    height: Math.max(1, height - RULER_INSET_TOP - PATTERN_DOCK_SPACE),
    fit: 0.91 + (PATTERN_DEFAULT_FIT_SCALE - 0.91) * room,
  };
}

/** Zoom % that fits the full pattern SVG in the viewport (internal). */
export function computeFitBaselineZoom(
  viewportWidth: number,
  viewportHeight: number,
  pieces = PATTERN_PIECES,
) {
  const metrics = patternSvgMetrics(pieces);
  const contentW = (metrics.widthMm / MM_PER_CM) * PX_PER_CM;
  const contentH = (metrics.heightMm / MM_PER_CM) * PX_PER_CM;
  const area = viewportArea(viewportWidth, viewportHeight);
  if (contentW <= 0 || contentH <= 0) {
    return 100;
  }
  const scale = Math.min(area.width / contentW, area.height / contentH);
  return Math.max(1, scale * 100 * area.fit);
}

export function displayZoomToRenderPercent(
  displayZoom: number,
  fitBaselineZoom: number,
) {
  return (displayZoom / 100) * fitBaselineZoom;
}

/**
 * Pan offset that centers the full pattern SVG in the drawable area.
 * The canvas element already sits at the ruler insets, so pan is relative
 * to that origin (do not add insets or viewBox mins again).
 */
export function computePatternPan(
  viewportWidth: number,
  viewportHeight: number,
  renderZoomPercent: number,
  pieces = PATTERN_PIECES,
) {
  const metrics = patternSvgMetrics(pieces);
  const contentW = (metrics.widthMm / MM_PER_CM) * PX_PER_CM;
  const contentH = (metrics.heightMm / MM_PER_CM) * PX_PER_CM;
  const area = viewportArea(viewportWidth, viewportHeight);
  const z = renderZoomPercent / 100;
  const scaledW = contentW * z;
  const scaledH = contentH * z;
  return {
    x: (area.width - scaledW) / 2,
    y: (area.height - scaledH) / 2,
  };
}

// Let the sheet slide a little past its horizontal limits, even at Fit.
// Vertical travel still ends at the top and bottom of the sewing pattern.
function boundedPan(pan: PanState, width: number, height: number, renderZoom: number, pieces = PATTERN_PIECES) {
  const center = computePatternPan(width, height, renderZoom, pieces);
  const slack = Math.min(48, viewportArea(width, height).width * 0.06);
  const reachX = Math.max(0, -center.x) + slack;
  const reachY = Math.max(0, -center.y);
  return {
    x: Math.max(center.x - reachX, Math.min(center.x + reachX, pan.x)),
    y: Math.max(center.y - reachY, Math.min(center.y + reachY, pan.y)),
  };
}

export type ZoomAnchorPoint = { clientX: number; clientY: number };

type PanState = { x: number; y: number };

type PatternViewportContextValue = {
  zoom: number;
  setZoomAnchored: (
    z: number | ((prev: number) => number),
    anchor?: ZoomAnchorPoint,
  ) => void;
  smoothZoomAnchored: (
    z: number | ((prev: number) => number),
    anchor?: ZoomAnchorPoint,
  ) => void;
  /** Actual CSS/ruler scale derived from user zoom × fit baseline. */
  renderZoomPercent: number;
  pan: PanState;
  setPan: (p: PanState | ((prev: PanState) => PanState)) => void;
  /** Latest pan/zoom without waiting for React — use during gestures. */
  getViewportLive: () => {
    pan: PanState;
    zoom: number;
    renderScale: number;
  };
  /** Register the sheet element for direct transform updates during gestures. */
  registerSheetElement: (el: HTMLElement | null) => void;
  registerViewportElement: (el: HTMLElement | null) => void;
  /** Flush pending pan/zoom React state immediately (e.g. pointer up). */
  flushViewport: () => void;
  unit: PatternUnit;
  setUnit: (u: PatternUnit) => void;
  showAnnotations: boolean;
  setShowAnnotations: (v: boolean) => void;
  activeTool: PatternTool;
  setActiveTool: (t: PatternTool) => void;
  fitToView: () => void;
  syncLayoutAtDisplayZoom: (displayZoom: number) => void;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  pxPerCm: number;
};

const PatternViewportContext = createContext<PatternViewportContextValue | null>(
  null,
);

type PatternViewportProviderProps = {
  children: ReactNode;
  pieces?: typeof PATTERN_PIECES;
  showAnnotations?: boolean;
  onShowAnnotationsChange?: (value: boolean) => void;
};

export function PatternViewportProvider({
  pieces = PATTERN_PIECES,
  children,
  showAnnotations: showAnnotationsProp,
  onShowAnnotationsChange,
}: PatternViewportProviderProps) {
  const [zoom, setZoom] = useState(PATTERN_ZOOM_DEFAULT);
  const [fitBaselineZoom, setFitBaselineZoom] = useState(100);
  const [pan, setPanState] = useState<PanState>({ x: 0, y: 0 });
  const [unit, setUnit] = usePatternUnit();
  const [showAnnotationsInternal, setShowAnnotationsInternal] = useState(true);
  const showAnnotationsControlled = showAnnotationsProp !== undefined;
  const showAnnotations = showAnnotationsControlled
    ? showAnnotationsProp
    : showAnnotationsInternal;
  const setShowAnnotations = useCallback(
    (value: boolean) => {
      onShowAnnotationsChange?.(value);
      if (!showAnnotationsControlled) {
        setShowAnnotationsInternal(value);
      }
    },
    [onShowAnnotationsChange, showAnnotationsControlled],
  );
  const [activeTool, setActiveTool] = useState<PatternTool>("select");
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const lastSize = useRef<{ width: number; height: number } | null>(null);
  const sheetElRef = useRef<HTMLElement | null>(null);
  const viewportChromeRef = useRef<HTMLElement | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const fitBaselineRef = useRef(fitBaselineZoom);
  const commitRafRef = useRef(0);
  const zoomAnimation = useRef(0);
  const zoomTarget = useRef<number | null>(null);

  const cancelZoomAnimation = useCallback(() => {
    if (zoomAnimation.current) cancelAnimationFrame(zoomAnimation.current);
    zoomAnimation.current = 0;
    zoomTarget.current = null;
  }, []);

  const renderZoomPercent = displayZoomToRenderPercent(zoom, fitBaselineZoom);

  // Input events update live coordinates immediately for hit testing. Paint
  // the latest sheet, grid, rulers and selection together once per frame.
  const flushViewport = useCallback(() => {
    if (commitRafRef.current) {
      cancelAnimationFrame(commitRafRef.current);
      commitRafRef.current = 0;
    }
    const sheet = sheetElRef.current;
    const scale = displayZoomToRenderPercent(zoomRef.current, fitBaselineRef.current) / 100;
    const { x, y } = panRef.current;
    if (sheet) {
      sheet.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    }
    const chrome = viewportChromeRef.current;
    if (chrome) {
      chrome.style.backgroundPosition = `${x}px ${y}px`;
      const grid = Math.max(10, PX_PER_CM * rulerIntervalCm(unit) * scale);
      chrome.style.setProperty("--pattern-dot-size", `${grid}px`);
    }
    setPanState(panRef.current);
    setZoom(zoomRef.current);
  }, [unit]);

  const scheduleCommit = useCallback((inFrame = false) => {
    const size = lastSize.current;
    if (size) {
      const renderZoom = displayZoomToRenderPercent(zoomRef.current, fitBaselineRef.current);
      panRef.current = boundedPan(panRef.current, size.width, size.height, renderZoom, pieces);
    }
    if (inFrame) {
      flushViewport();
      return;
    }
    if (commitRafRef.current) return;
    commitRafRef.current = requestAnimationFrame(() => {
      commitRafRef.current = 0;
      flushViewport();
    });
  }, [flushViewport, pieces]);

  const setPan = useCallback(
    (next: PanState | ((prev: PanState) => PanState)) => {
      cancelZoomAnimation();
      panRef.current = typeof next === "function" ? next(panRef.current) : next;
      scheduleCommit();
    },
    [scheduleCommit, cancelZoomAnimation],
  );

  const applyZoom = useCallback(
    (
      next: number | ((prev: number) => number),
      anchor?: ZoomAnchorPoint,
      inFrame = false,
    ) => {
      const el = viewportRef.current;
      const currentZoom = zoomRef.current;
      const resolved =
        typeof next === "function" ? next(currentZoom) : next;
      const clamped = Math.max(PATTERN_ZOOM_MIN, Math.min(PATTERN_ZOOM_MAX, resolved));
      if (clamped === currentZoom) return;

      const baseline = fitBaselineRef.current;
      const oldScale = displayZoomToRenderPercent(currentZoom, baseline) / 100;
      const newScale = displayZoomToRenderPercent(clamped, baseline) / 100;

      if (el && oldScale > 0 && newScale > 0) {
        const rect = el.getBoundingClientRect();
        const area = viewportArea(rect.width, rect.height);
        const centerX = anchor
          ? anchor.clientX - rect.left - RULER_INSET_LEFT
          : area.width / 2;
        const centerY = anchor
          ? anchor.clientY - rect.top - RULER_INSET_TOP
          : area.height / 2;
        const { x: px, y: py } = panRef.current;
        panRef.current = {
          x: centerX - ((centerX - px) / oldScale) * newScale,
          y: centerY - ((centerY - py) / oldScale) * newScale,
        };
      }

      zoomRef.current = clamped;
      scheduleCommit(inFrame);
    },
    [scheduleCommit],
  );

  const setZoomAnchored = useCallback((next: number | ((prev: number) => number), anchor?: ZoomAnchorPoint) => {
    cancelZoomAnimation();
    applyZoom(next, anchor);
  }, [applyZoom, cancelZoomAnimation]);

  const smoothZoomAnchored = useCallback((
    next: number | ((prev: number) => number),
    anchor?: ZoomAnchorPoint,
  ) => {
    const base = zoomTarget.current ?? zoomRef.current;
    const target = clampPatternZoom(typeof next === "function" ? next(base) : next);
    cancelZoomAnimation();
    zoomTarget.current = target;
    const start = zoomRef.current;
    const began = performance.now();
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 120;
    const tick = (now: number) => {
      const progress = duration ? Math.max(0, Math.min(1, (now - began) / duration)) : 1;
      const eased = 1 - Math.pow(1 - progress, 3);
      applyZoom(start + (target - start) * eased, anchor, true);
      if (progress < 1) zoomAnimation.current = requestAnimationFrame(tick);
      else {
        zoomAnimation.current = 0;
        zoomTarget.current = null;
      }
    };
    zoomAnimation.current = requestAnimationFrame(tick);
  }, [cancelZoomAnimation, applyZoom]);

  const getViewportLive = useCallback(() => {
    const renderScale =
      displayZoomToRenderPercent(zoomRef.current, fitBaselineRef.current) / 100;
    return {
      pan: { ...panRef.current },
      zoom: zoomRef.current,
      renderScale,
    };
  }, []);

  const registerSheetElement = useCallback((el: HTMLElement | null) => {
    sheetElRef.current = el;
  }, []);

  const registerViewportElement = useCallback((el: HTMLElement | null) => {
    viewportChromeRef.current = el;
    viewportRef.current = el as HTMLDivElement | null;
  }, []);

  const syncLayoutAtDisplayZoom = useCallback(
    (displayZoom: number) => {
      const el = viewportRef.current;
      if (!el) return;
      const { width, height } = el.getBoundingClientRect();
      if (width < 10 || height < 10) return;
      cancelZoomAnimation();
      const previous = lastSize.current;
      const previousFit = fitBaselineRef.current;
      const previousZoom = zoomRef.current;
      lastSize.current = { width, height };
      const baseline = computeFitBaselineZoom(width, height, pieces);
      setFitBaselineZoom(baseline);
      fitBaselineRef.current = baseline;
      const clamped = clampPatternZoom(displayZoom);
      zoomRef.current = clamped;
      const renderZ = displayZoomToRenderPercent(clamped, baseline);
      const centered = computePatternPan(width, height, renderZ, pieces);
      if (clamped > PATTERN_ZOOM_DEFAULT && previous && previousFit > 0) {
        // Keep the same point on the sheet under the centre after a resize.
        const oldCenter = computePatternPan(previous.width, previous.height, displayZoomToRenderPercent(previousZoom, previousFit), pieces);
        const ratio = renderZ / displayZoomToRenderPercent(previousZoom, previousFit);
        centered.x += (panRef.current.x - oldCenter.x) * ratio;
        centered.y += (panRef.current.y - oldCenter.y) * ratio;
      }
      panRef.current = boundedPan(centered, width, height, renderZ, pieces);
      flushViewport();
    },
    [flushViewport, cancelZoomAnimation, pieces],
  );

  const fitToView = useCallback(() => {
    lastSize.current = null;
    syncLayoutAtDisplayZoom(PATTERN_ZOOM_DEFAULT);
  }, [syncLayoutAtDisplayZoom]);

  useEffect(() => {
    registerPatternToolController(setActiveTool);
    return () => {
      registerPatternToolController(null);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (commitRafRef.current) cancelAnimationFrame(commitRafRef.current);
      cancelAnimationFrame(zoomAnimation.current);
    };
  }, []);

  const value = useMemo(
    () => ({
      zoom,
      setZoomAnchored,
      smoothZoomAnchored,
      renderZoomPercent,
      pan,
      setPan,
      getViewportLive,
      registerSheetElement,
      registerViewportElement,
      flushViewport,
      unit,
      setUnit,
      showAnnotations,
      setShowAnnotations,
      activeTool,
      setActiveTool,
      fitToView,
      syncLayoutAtDisplayZoom,
      viewportRef,
      pxPerCm: PX_PER_CM,
    }),
    [
      zoom,
      renderZoomPercent,
      pan,
      unit,
      setUnit,
      showAnnotations,
      setShowAnnotations,
      activeTool,
      fitToView,
      syncLayoutAtDisplayZoom,
      setZoomAnchored,
      smoothZoomAnchored,
      setPan,
      getViewportLive,
      registerSheetElement,
      registerViewportElement,
      flushViewport,
    ],
  );

  return (
    <PatternViewportContext.Provider value={value}>
      {children}
    </PatternViewportContext.Provider>
  );
}

export function usePatternViewport() {
  const ctx = useContext(PatternViewportContext);
  if (!ctx) {
    throw new Error("usePatternViewport must be used within PatternViewportProvider");
  }
  return ctx;
}

export function usePatternViewportOptional() {
  return useContext(PatternViewportContext);
}
