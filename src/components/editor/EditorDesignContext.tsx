"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import {
  createLayerId,
  defaultTransform,
  fitImageToMm,
  layerMeta,
  layerTitle,
  nextZIndex,
  sortLayersByZIndex,
  type DesignLayersState,
  type ImagePrintLayer,
  type PatternPieceId,
  type PrintLayer,
  type PrintSide,
  type ShapeKind,
  type ShapePrintLayer,
  type TextPrintLayer,
} from "@/lib/designDocument";
import { PATTERN_PIECES, MM_PER_CM } from "./sewing-pattern/patternData";
import { measureTextLayerBoxMm } from "@/lib/textLayerMeasure";

function mirrorSleeveTransform(layer: PrintLayer, destination: PatternPieceId) {
  const source = PATTERN_PIECES.find(piece => piece.id === layer.pieceId)!;
  const target = PATTERN_PIECES.find(piece => piece.id === destination)!;
  const t = layer.transform;
  const sourceWidth = source.widthCm * MM_PER_CM;
  const targetWidth = target.widthCm * MM_PER_CM;
  return {
    ...t,
    xMm: targetWidth * (1 - (t.xMm + t.widthMm / 2) / sourceWidth) - t.widthMm / 2,
    yMm: (t.yMm + t.heightMm / 2) * target.heightCm / source.heightCm - t.heightMm / 2,
    rotationDeg: -t.rotationDeg,
  };
}

const HISTORY_CAP = 50;

type DesignAction =
  | { type: "addLayer"; layer: PrintLayer; recordHistory?: boolean }
  | {
      type: "updateLayer";
      id: string;
      patch: Partial<PrintLayer> | ((layer: PrintLayer) => PrintLayer);
      recordHistory?: boolean;
    }
  | { type: "removeLayer"; id: string }
  | { type: "reorderLayer"; fromId: string; toId: string }
  | { type: "selectLayer"; id: string | null }
  | { type: "setPatternSide"; side: PrintSide }
  | { type: "setActivePieceId"; pieceId: PatternPieceId }
  | { type: "toggleLayerVisible"; id: string }
  | { type: "duplicateLayer"; id: string }
  | { type: "syncSleeve"; id: string }
  | { type: "cloneLayerFrom"; layer: PrintLayer; offsetMm?: number }
  | { type: "setLayers"; layers: PrintLayer[]; selectedLayerId?: string | null }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "commitHistory" };

type HistoryBundle = Pick<DesignLayersState, "layers" | "selectedLayerId">;

function snapshot(state: DesignLayersState): HistoryBundle {
  return {
    layers: state.layers.map((l) => ({ ...l, transform: { ...l.transform } })),
    selectedLayerId: state.selectedLayerId,
  };
}

function applySnapshot(
  state: DesignReducerState,
  snap: HistoryBundle,
): DesignReducerState {
  return {
    ...state,
    layers: snap.layers.map((l) => ({
      ...l,
      transform: { ...l.transform },
    })) as PrintLayer[],
    selectedLayerId: snap.selectedLayerId,
  };
}

type DesignReducerState = DesignLayersState & {
  past: HistoryBundle[];
  future: HistoryBundle[];
};

function withHistory(
  state: DesignReducerState,
  next: DesignLayersState,
  recordHistory: boolean,
): DesignReducerState {
  if (!recordHistory) return { ...state, ...next };
  const past = [...state.past, snapshot(state)].slice(-HISTORY_CAP);
  return { ...state, ...next, past, future: [] };
}

function designReducer(
  state: DesignReducerState,
  action: DesignAction,
): DesignReducerState {
  const record = action.type === "updateLayer" ? action.recordHistory !== false : true;

  switch (action.type) {
    case "addLayer": {
      const next = withHistory(
        state,
        {
          ...state,
          layers: [...state.layers, action.layer],
          selectedLayerId: action.layer.id,
        },
        action.recordHistory !== false,
      );
      return next;
    }
    case "updateLayer": {
      const source = state.layers.find(l => l.id === action.id);
      if (!source) return state;
      const updated = typeof action.patch === "function" ? action.patch(source) : { ...source, ...action.patch } as PrintLayer;
      const broken = source.pieceId !== updated.pieceId;
      const layers = state.layers.map(l => {
        if (l.id === source.id) return broken ? { ...updated, sleeveSyncId: undefined } : updated;
        if (!source.sleeveSyncId || l.sleeveSyncId !== source.sleeveSyncId) return l;
        if (broken) return { ...l, sleeveSyncId: undefined };
        return { ...updated, id: l.id, pieceId: l.pieceId, zIndex: l.zIndex,
          transform: mirrorSleeveTransform(updated, l.pieceId) };
      });
      return withHistory(state, { ...state, layers }, record);
    }
    case "removeLayer": {
      const removed = state.layers.find(l => l.id === action.id);
      const layers = state.layers.filter(l => l.id !== action.id).map(l =>
        removed?.sleeveSyncId && l.sleeveSyncId === removed.sleeveSyncId
          ? { ...l, sleeveSyncId: undefined } : l);
      const selectedLayerId =
        state.selectedLayerId === action.id
          ? (layers.at(-1)?.id ?? null)
          : state.selectedLayerId;
      return withHistory(state, { ...state, layers, selectedLayerId }, true);
    }
    case "reorderLayer": {
      const { fromId, toId } = action;
      if (fromId === toId) return state;
      const sorted = sortLayersByZIndex(state.layers);
      const fromIdx = sorted.findIndex((l) => l.id === fromId);
      const toIdx = sorted.findIndex((l) => l.id === toId);
      if (fromIdx < 0 || toIdx < 0) return state;
      const next = [...sorted];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      const layers = next.map((l, i) => ({ ...l, zIndex: i }));
      return withHistory(state, { ...state, layers }, true);
    }
    case "selectLayer":
      return { ...state, selectedLayerId: action.id };
    case "setPatternSide":
      // Outside-only sewing pattern — ignore inside.
      return { ...state, patternSide: "outside" };
    case "setActivePieceId":
      return { ...state, activePieceId: action.pieceId };
    case "toggleLayerVisible":
      return designReducer(state, {
        type: "updateLayer",
        id: action.id,
        patch: (l) => ({ ...l, visible: !l.visible }),
        recordHistory: true,
      });
    case "syncSleeve": {
      const source = state.layers.find(l => l.id === action.id);
      if (!source || source.type === "shape" || !["sleeve-left", "sleeve-right"].includes(source.pieceId)) return state;
      if (source.sleeveSyncId) {
        const layers = state.layers.map(l => l.sleeveSyncId === source.sleeveSyncId ? { ...l, sleeveSyncId: undefined } : l);
        return withHistory(state, { ...state, layers }, true);
      }
      const syncId = createLayerId();
      const copy = { ...source, id: createLayerId(), sleeveSyncId: syncId,
        pieceId: source.pieceId === "sleeve-left" ? "sleeve-right" : "sleeve-left",
        zIndex: nextZIndex(state.layers), transform: mirrorSleeveTransform(source, source.pieceId === "sleeve-left" ? "sleeve-right" : "sleeve-left") } as PrintLayer;
      const layers = [...state.layers.map(l => l.id === source.id ? { ...l, sleeveSyncId: syncId } : l), copy];
      return withHistory(state, { ...state, layers }, true);
    }
    case "duplicateLayer": {
      const source = state.layers.find((l) => l.id === action.id);
      if (!source) return state;
      return designReducer(state, {
        type: "cloneLayerFrom",
        layer: source,
        offsetMm: 8,
      });
    }
    case "cloneLayerFrom": {
      const source = action.layer;
      const offset = action.offsetMm ?? 8;
      const copy = {
        ...source,
        id: createLayerId(),
        sleeveSyncId: undefined,
        name: / copy$/.test(source.name) ? source.name : `${source.name} copy`,
        zIndex: nextZIndex(state.layers),
        transform: {
          ...source.transform,
          xMm: source.transform.xMm + offset,
          yMm: source.transform.yMm + offset,
        },
      } as PrintLayer;
      return designReducer(state, { type: "addLayer", layer: copy });
    }
    case "setLayers":
      return withHistory(
        state,
        {
          ...state,
          layers: action.layers,
          selectedLayerId:
            action.selectedLayerId !== undefined
              ? action.selectedLayerId
              : state.selectedLayerId,
        },
        true,
      );
    case "undo": {
      if (state.past.length === 0) return state;
      const past = [...state.past];
      const prev = past.pop()!;
      const future = [snapshot(state), ...state.future].slice(0, HISTORY_CAP);
      return {
        ...applySnapshot(state, prev),
        past,
        future,
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const future = [...state.future];
      const next = future.shift()!;
      const past = [...state.past, snapshot(state)].slice(-HISTORY_CAP);
      return {
        ...applySnapshot(state, next),
        past,
        future,
      };
    }
    case "commitHistory":
      return withHistory(state, state, true);
    default:
      return state;
  }
}

const initialState: DesignReducerState = {
  layers: [],
  selectedLayerId: null,
  patternSide: "outside",
  activePieceId: "front",
  past: [],
  future: [],
};

export type EditorDesignContextValue = {
  layers: PrintLayer[];
  selectedLayerId: string | null;
  selectedLayer: PrintLayer | null;
  patternSide: PrintSide;
  activePieceId: PatternPieceId;
  canUndo: boolean;
  canRedo: boolean;
  addImageLayer: (opts: {
    src: string;
    naturalSize: { w: number; h: number };
    name?: string;
    pieceId?: PatternPieceId;
    side?: PrintSide;
    atMm?: { xMm: number; yMm: number };
  }) => void;
  addTextLayer: (opts?: {
    text?: string;
    pieceId?: PatternPieceId;
    side?: PrintSide;
    atMm?: { xMm: number; yMm: number };
  }) => string;
  addShapeLayer: (opts: {
    shapeKind: ShapeKind;
    pieceId?: PatternPieceId;
    side?: PrintSide;
    atMm?: { xMm: number; yMm: number; widthMm?: number; heightMm?: number };
  }) => void;
  updateLayer: (
    id: string,
    patch: Partial<PrintLayer> | ((layer: PrintLayer) => PrintLayer),
    recordHistory?: boolean,
  ) => void;
  updateLayerTransform: (
    id: string,
    patch: Partial<PrintLayer["transform"]>,
    recordHistory?: boolean,
  ) => void;
  removeLayer: (id: string) => void;
  reorderLayer: (fromId: string, toId: string) => void;
  selectLayer: (id: string | null) => void;
  setPatternSide: (side: PrintSide) => void;
  setActivePieceId: (pieceId: PatternPieceId) => void;
  toggleLayerVisible: (id: string) => void;
  duplicateLayer: (id: string) => void;
  syncSleeve: (id: string) => void;
  pasteLayerClone: (layer: PrintLayer) => void;
  pasteImageFromClipboard: (file: File) => Promise<boolean>;
  undo: () => void;
  redo: () => void;
  commitHistory: () => void;
  setLayers: (layers: PrintLayer[], selectedLayerId?: string | null) => void;
  layerMeta: (layer: PrintLayer) => string;
  layerTitle: (layer: PrintLayer) => string;
};

const EditorDesignContext = createContext<EditorDesignContextValue | null>(
  null,
);

export function EditorDesignProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(designReducer, initialState);

  const selectedLayer = useMemo(
    () => state.layers.find((l) => l.id === state.selectedLayerId) ?? null,
    [state.layers, state.selectedLayerId],
  );

  const addImageLayer = useCallback(
    (opts: {
      src: string;
      naturalSize: { w: number; h: number };
      name?: string;
      pieceId?: PatternPieceId;
      side?: PrintSide;
      atMm?: { xMm: number; yMm: number };
    }) => {
      const pieceId = opts.pieceId ?? state.activePieceId;
      const { widthMm, heightMm } = fitImageToMm(
        opts.naturalSize.w,
        opts.naturalSize.h,
      );
      const base = defaultTransform(widthMm, heightMm, pieceId);
      const transform = opts.atMm
        ? { ...base, xMm: opts.atMm.xMm, yMm: opts.atMm.yMm }
        : base;
      const layer: ImagePrintLayer = {
        type: "image",
        id: createLayerId(),
        sleeveSyncId: undefined,
        name: opts.name ?? "Image",
        side: opts.side ?? state.patternSide,
        pieceId,
        visible: true,
        zIndex: nextZIndex(state.layers),
        transform,
        src: opts.src,
        naturalSize: opts.naturalSize,
      };
      dispatch({ type: "addLayer", layer });
    },
    [state.activePieceId, state.layers, state.patternSide],
  );

  const addTextLayer = useCallback(
    (opts?: {
      text?: string;
      pieceId?: PatternPieceId;
      side?: PrintSide;
      atMm?: { xMm: number; yMm: number };
    }) => {
      const pieceId = opts?.pieceId ?? state.activePieceId;
      const text = opts?.text ?? "Your text";
      const fontFamily = "Inter, system-ui, sans-serif";
      // ~45mm glyphs on the pattern — readable at full-piece zoom.
      const fontSize = 128;
      const fontWeight = 600;
      const lineHeight = 1.2;
      const box = measureTextLayerBoxMm({
        text,
        fontFamily,
        fontSize,
        fontWeight,
        lineHeight,
      });
      const base = defaultTransform(box.widthMm, box.heightMm, pieceId);
      // atMm is the desired centre point when placing by click.
      const transform = opts?.atMm
        ? {
            ...base,
            xMm: opts.atMm.xMm - box.widthMm / 2,
            yMm: opts.atMm.yMm - box.heightMm / 2,
          }
        : base;
      const id = createLayerId();
      const layer: TextPrintLayer = {
        type: "text",
        id,
        name: "Text",
        side: opts?.side ?? state.patternSide,
        pieceId,
        visible: true,
        zIndex: nextZIndex(state.layers),
        transform,
        text,
        fontFamily,
        fontSize,
        fill: "#FFFFFF",
        fontWeight,
        align: "center",
        lineHeight,
        letterSpacing: 0,
      };
      dispatch({ type: "addLayer", layer });
      return id;
    },
    [state.activePieceId, state.layers, state.patternSide],
  );

  const addShapeLayer = useCallback(
    (opts: {
      shapeKind: ShapeKind;
      pieceId?: PatternPieceId;
      side?: PrintSide;
      atMm?: { xMm: number; yMm: number; widthMm?: number; heightMm?: number };
    }) => {
      const pieceId = opts.pieceId ?? state.activePieceId;
      const w =
        opts.atMm?.widthMm ?? (opts.shapeKind === "line" ? 80 : 60);
      const h =
        opts.atMm?.heightMm ?? (opts.shapeKind === "line" ? 4 : 60);
      const transform = opts.atMm
        ? {
            ...defaultTransform(w, h, pieceId),
            xMm: opts.atMm.xMm,
            yMm: opts.atMm.yMm,
            widthMm: w,
            heightMm: h,
          }
        : defaultTransform(w, h, pieceId);
      const shapeName =
        opts.shapeKind === "rect"
          ? "Rectangle"
          : opts.shapeKind === "circle"
            ? "Circle"
            : "Line";
      const layer: ShapePrintLayer = {
        type: "shape",
        id: createLayerId(),
        sleeveSyncId: undefined,
        name: shapeName,
        side: opts.side ?? state.patternSide,
        pieceId,
        visible: true,
        zIndex: nextZIndex(state.layers),
        transform,
        shapeKind: opts.shapeKind,
        fill: "#FFFFFF",
        stroke: "#1a1a1a",
        strokeWidth: 2,
      };
      dispatch({ type: "addLayer", layer });
    },
    [state.activePieceId, state.layers, state.patternSide],
  );

  const updateLayer = useCallback(
    (
      id: string,
      patch: Partial<PrintLayer> | ((layer: PrintLayer) => PrintLayer),
      recordHistory?: boolean,
    ) => {
      dispatch({ type: "updateLayer", id, patch, recordHistory });
    },
    [],
  );

  /** Coalesce live (non-history) transform drags to one dispatch per frame. */
  const pendingTransformsRef = useRef<
    Map<string, Partial<PrintLayer["transform"]>>
  >(new Map());
  const transformRafRef = useRef(0);

  useEffect(() => {
    return () => {
      if (transformRafRef.current) {
        cancelAnimationFrame(transformRafRef.current);
      }
    };
  }, []);

  const updateLayerTransform = useCallback(
    (
      id: string,
      patch: Partial<PrintLayer["transform"]>,
      recordHistory?: boolean,
    ) => {
      // Commit / sidebar edits: apply immediately.
      if (recordHistory !== false) {
        if (transformRafRef.current) {
          cancelAnimationFrame(transformRafRef.current);
          transformRafRef.current = 0;
        }
        // Flush any coalesced live patches first so history stays consistent.
        const pending = pendingTransformsRef.current;
        if (pending.size > 0) {
          for (const [pendingId, pendingPatch] of pending) {
            dispatch({
              type: "updateLayer",
              id: pendingId,
              patch: (l) => ({
                ...l,
                transform: { ...l.transform, ...pendingPatch },
              }),
              recordHistory: false,
            });
          }
          pending.clear();
        }
        dispatch({
          type: "updateLayer",
          id,
          patch: (l) => ({
            ...l,
            transform: { ...l.transform, ...patch },
          }),
          recordHistory,
        });
        return;
      }

      const prev = pendingTransformsRef.current.get(id) ?? {};
      pendingTransformsRef.current.set(id, { ...prev, ...patch });
      if (transformRafRef.current) return;
      transformRafRef.current = requestAnimationFrame(() => {
        transformRafRef.current = 0;
        const updates = pendingTransformsRef.current;
        pendingTransformsRef.current = new Map();
        for (const [layerId, layerPatch] of updates) {
          dispatch({
            type: "updateLayer",
            id: layerId,
            patch: (l) => ({
              ...l,
              transform: { ...l.transform, ...layerPatch },
            }),
            recordHistory: false,
          });
        }
      });
    },
    [],
  );

  const pasteImageFromClipboard = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return false;
      const src = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => resolve({ w: 100, h: 100 });
        img.src = src;
      });
      addImageLayer({ src, naturalSize: dims, name: file.name || "Image" });
      return true;
    },
    [addImageLayer],
  );

  const value = useMemo<EditorDesignContextValue>(
    () => ({
      layers: state.layers,
      selectedLayerId: state.selectedLayerId,
      selectedLayer,
      patternSide: state.patternSide,
      activePieceId: state.activePieceId,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      addImageLayer,
      addTextLayer,
      addShapeLayer,
      updateLayer,
      updateLayerTransform,
      removeLayer: (id) => dispatch({ type: "removeLayer", id }),
      reorderLayer: (from, to) =>
        dispatch({ type: "reorderLayer", fromId: from, toId: to }),
      selectLayer: (id) => dispatch({ type: "selectLayer", id }),
      setPatternSide: (side) => dispatch({ type: "setPatternSide", side }),
      setActivePieceId: (pieceId) =>
        dispatch({ type: "setActivePieceId", pieceId }),
      toggleLayerVisible: (id) => dispatch({ type: "toggleLayerVisible", id }),
      duplicateLayer: (id) => dispatch({ type: "duplicateLayer", id }),
      syncSleeve: (id) => dispatch({ type: "syncSleeve", id }),
      pasteLayerClone: (layer) =>
        dispatch({ type: "cloneLayerFrom", layer, offsetMm: 8 }),
      pasteImageFromClipboard,
      undo: () => dispatch({ type: "undo" }),
      redo: () => dispatch({ type: "redo" }),
      commitHistory: () => {
        if (transformRafRef.current) {
          cancelAnimationFrame(transformRafRef.current);
          transformRafRef.current = 0;
        }
        const pending = pendingTransformsRef.current;
        if (pending.size > 0) {
          for (const [pendingId, pendingPatch] of pending) {
            dispatch({
              type: "updateLayer",
              id: pendingId,
              patch: (l) => ({
                ...l,
                transform: { ...l.transform, ...pendingPatch },
              }),
              recordHistory: false,
            });
          }
          pending.clear();
        }
        dispatch({ type: "commitHistory" });
      },
      setLayers: (layers, selectedLayerId) =>
        dispatch({ type: "setLayers", layers, selectedLayerId }),
      layerMeta,
      layerTitle,
    }),
    [
      state.layers,
      state.selectedLayerId,
      state.patternSide,
      state.activePieceId,
      state.past.length,
      state.future.length,
      selectedLayer,
      addImageLayer,
      addTextLayer,
      addShapeLayer,
      updateLayer,
      updateLayerTransform,
      pasteImageFromClipboard,
    ],
  );

  return (
    <EditorDesignContext.Provider value={value}>
      {children}
    </EditorDesignContext.Provider>
  );
}

export function useEditorDesign() {
  const ctx = useContext(EditorDesignContext);
  if (!ctx) {
    throw new Error("useEditorDesign must be used within EditorDesignProvider");
  }
  return ctx;
}