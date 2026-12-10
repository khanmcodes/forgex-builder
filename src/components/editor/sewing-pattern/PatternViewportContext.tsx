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
  MM_PER_CM,
  patternSvgMetrics,
  PX_PER_CM,
  type PatternUnit,
} from "./patternData";
import type { ShapeKind } from "@/lib/designDocument";
import {
  registerPatternShapeController,
  registerPatternToolController,
} from "./patternToolBridge";

export type PatternTool = "select" | "hand" | "image" | "text" | "shapes";

/** User-facing zoom UI (100 = default framed view of the pattern). */
export const PATTERN_ZOOM_MIN = 0;
export const PATTERN_ZOOM_MAX = 200;
export const PATTERN_ZOOM_DEFAULT = 100;
/** At 100% UI zoom, show the pattern 15% smaller than a tight fit. */
export const PATTERN_DEFAULT_FIT_SCALE = 0.85;

export function clampPatternZoom(z: number) {
  return Math.max(PATTERN_ZOOM_MIN, Math.min(PATTERN_ZOOM_MAX, Math.round(z)));
}

const VIEWPORT_PAD = 40;
const RULER_INSET_LEFT = 28;
const RULER_INSET_TOP = 24;

/** Zoom % that fits the full pattern SVG in the viewport (internal). */
export function computeFitBaselineZoom(
  viewportWidth: number,
  viewportHeight: number,
) {
  const metrics = patternSvgMetrics();
  const contentW = (metrics.widthMm / MM_PER_CM) * PX_PER_CM;
  const contentH = (metrics.heightMm / MM_PER_CM) * PX_PER_CM;
  const areaW = viewportWidth - RULER_INSET_LEFT - VIEWPORT_PAD;
  const areaH = viewportHeight - RULER_INSET_TOP - VIEWPORT_PAD;
  if (areaW <= 0 || areaH <= 0 || contentW <= 0 || contentH <= 0) {
    return 100;
  }
  const scale = Math.min(areaW / contentW, areaH / contentH);
  return Math.max(1, scale * 100 * PATTERN_DEFAULT_FIT_SCALE);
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
) {
  const metrics = patternSvgMetrics();
  const contentW = (metrics.widthMm / MM_PER_CM) * PX_PER_CM;
  const contentH = (metrics.heightMm / MM_PER_CM) * PX_PER_CM;
  const areaW = viewportWidth - RULER_INSET_LEFT - VIEWPORT_PAD;
  const areaH = viewportHeight - RULER_INSET_TOP - VIEWPORT_PAD;
  const z = renderZoomPercent / 100;
  const scaledW = contentW * z;
  const scaledH = contentH * z;
  return {
    x: (areaW - scaledW) / 2,
    y: (areaH - scaledH) / 2,
  };
}

type PatternViewportContextValue = {
  zoom: number;
  setZoomAnchored: (z: number | ((prev: number) => number)) => void;
  /** Actual CSS/ruler scale derived from user zoom × fit baseline. */
  renderZoomPercent: number;
  pan: { x: number; y: number };
  setPan: (p: { x: number; y: number }) => void;
  unit: PatternUnit;
  setUnit: (u: PatternUnit) => void;
  showAnnotations: boolean;
  setShowAnnotations: (v: boolean) => void;
  activeTool: PatternTool;
  setActiveTool: (t: PatternTool) => void;
  shapeKind: ShapeKind;
  setShapeKind: (k: ShapeKind) => void;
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
  showAnnotations?: boolean;
  onShowAnnotationsChange?: (value: boolean) => void;
};

export function PatternViewportProvider({
  children,
  showAnnotations: showAnnotationsProp,
  onShowAnnotationsChange,
}: PatternViewportProviderProps) {
  const [zoom, setZoom] = useState(PATTERN_ZOOM_DEFAULT);
  const [fitBaselineZoom, setFitBaselineZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [unit, setUnit] = useState<PatternUnit>("cm");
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
  const [shapeKind, setShapeKind] = useState<ShapeKind>("rect");
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const fitBaselineRef = useRef(fitBaselineZoom);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  useEffect(() => {
    panRef.current = pan;
  }, [pan]);
  useEffect(() => {
    fitBaselineRef.current = fitBaselineZoom;
  }, [fitBaselineZoom]);

  const renderZoomPercent = displayZoomToRenderPercent(zoom, fitBaselineZoom);

  const setZoomAnchored = useCallback(
    (next: number | ((prev: number) => number)) => {
      const el = viewportRef.current;
      const currentZoom = zoomRef.current;
      const resolved =
        typeof next === "function" ? next(currentZoom) : next;
      const clamped = clampPatternZoom(resolved);
      if (clamped === currentZoom) return;

      const baseline = fitBaselineRef.current;
      const oldScale = displayZoomToRenderPercent(currentZoom, baseline) / 100;
      const newScale = displayZoomToRenderPercent(clamped, baseline) / 100;

      if (el && oldScale > 0 && newScale > 0) {
        const { width, height } = el.getBoundingClientRect();
        const centerX = width / 2;
        const centerY = height / 2;
        const { x: px, y: py } = panRef.current;
        setPan({
          x: centerX - ((centerX - px) / oldScale) * newScale,
          y: centerY - ((centerY - py) / oldScale) * newScale,
        });
      }

      setZoom(clamped);
    },
    [],
  );

  const syncLayoutAtDisplayZoom = useCallback((displayZoom: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    if (width < 10 || height < 10) return;
    const baseline = computeFitBaselineZoom(width, height);
    setFitBaselineZoom(baseline);
    const renderZ = displayZoomToRenderPercent(displayZoom, baseline);
    setPan(computePatternPan(width, height, renderZ));
  }, []);

  const fitToView = useCallback(() => {
    setZoom(PATTERN_ZOOM_DEFAULT);
    syncLayoutAtDisplayZoom(PATTERN_ZOOM_DEFAULT);
  }, [syncLayoutAtDisplayZoom]);

  useEffect(() => {
    registerPatternToolController(setActiveTool);
    registerPatternShapeController(setShapeKind);
    return () => {
      registerPatternToolController(null);
      registerPatternShapeController(null);
    };
  }, []);

  const value = useMemo(
    () => ({
      zoom,
      setZoomAnchored,
      renderZoomPercent,
      pan,
      setPan,
      unit,
      setUnit,
      showAnnotations,
      setShowAnnotations,
      activeTool,
      setActiveTool,
      shapeKind,
      setShapeKind,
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
      showAnnotations,
      setShowAnnotations,
      activeTool,
      shapeKind,
      fitToView,
      syncLayoutAtDisplayZoom,
      setZoomAnchored,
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