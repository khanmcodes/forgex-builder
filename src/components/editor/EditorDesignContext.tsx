"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createLayerId,
  defaultTransform,
  fitImageToMm,
  IMAGE_TYPES,
  IMAGE_LIMIT_MB,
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
import { transferGarmentDesign, type GarmentDesign } from "@/lib/transferGarmentDesign";
import { loadDraftFonts } from "@/lib/jerseyFonts";
import { draftKeyForModel, loadLocalDraft, storeLocalDraft } from "@/lib/localDraft";
import { piecesForModel, ALL_PATTERN_PIECES, MM_PER_CM } from "./sewing-pattern/patternData";
import { measureTextLayerBoxMm } from "@/lib/textLayerMeasure";

import { createDefaultPieceColors, type PieceColors } from "@/lib/pieceColors";
import { createDefaultFabricGradient, type FabricGradient } from "@/lib/fabricGradient";
import { DEFAULT_FABRIC_COLOR } from "@/lib/kitFabricColors";

export type DesignAppearance = {
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  material: string;
};
type ImagePlacement = { pieceId: PatternPieceId; atMm?: { xMm: number; yMm: number } };


function mirrorSleeveTransform(layer: PrintLayer, destination: PatternPieceId) {
  const source = ALL_PATTERN_PIECES.find(piece => piece.id === layer.pieceId)!;
  const target = ALL_PATTERN_PIECES.find(piece => piece.id === destination)!;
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
  | { type: "reset"; defaults: DesignReducerState }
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
  | { type: "setActivePieceId"; pieceId: PatternPieceId; inspect?: boolean }
  | { type: "toggleLayerVisible"; id: string }
  | { type: "duplicateLayer"; id: string }
  | { type: "syncSleeve"; id: string }
  | { type: "cloneLayerFrom"; layer: PrintLayer; offsetMm?: number }
  | { type: "setLayers"; layers: PrintLayer[]; selectedLayerId?: string | null }
  | { type: "appearance"; patch: Partial<DesignAppearance>; recordHistory: boolean }
  | { type: "restoreDraft"; draft: HistoryBundle }
  | { type: "syncModel"; design: GarmentDesign; initial: boolean }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "commitHistory" };

type HistoryBundle = Pick<DesignLayersState, "layers" | "selectedLayerId"> & { appearance: DesignAppearance };

type Draft = Pick<DesignReducerState, "layers" | "appearance"> & { version: 1 | 2 };

function sameDraft(a: Draft | null, b: Draft | null) {
  return a?.layers === b?.layers && a?.appearance === b?.appearance;
}

function snapshot(state: DesignReducerState): HistoryBundle {
  return {
    layers: state.layers.map((l) => ({ ...l, transform: { ...l.transform } })),
    selectedLayerId: state.selectedLayerId,
    appearance: state.appearance,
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
    activePieceId: snap.layers.find(layer => layer.id === snap.selectedLayerId)?.pieceId ?? state.activePieceId,
    appearance: snap.appearance,
  };
}

type DesignReducerState = DesignLayersState & {
  layerSelectionToken: number;
  pieceSelectionToken: number;
  appearance: DesignAppearance;
  past: HistoryBundle[];
  future: HistoryBundle[];
  gestureStart?: HistoryBundle;
};

function withHistory(
  state: DesignReducerState,
  next: DesignLayersState & { appearance?: DesignAppearance },
  recordHistory: boolean,
): DesignReducerState {
  if (!recordHistory) return { ...state, ...next, gestureStart: state.gestureStart ?? snapshot(state), future: [] };
  const past = [...state.past, state.gestureStart ?? snapshot(state)].slice(-HISTORY_CAP);
  return { ...state, ...next, past, future: [], gestureStart: undefined };
}

function designReducer(
  state: DesignReducerState,
  action: DesignAction,
): DesignReducerState {
  const record = action.type === "updateLayer" ? action.recordHistory !== false : true;

  switch (action.type) {
    case "appearance": {
      const appearance = { ...state.appearance, ...action.patch };
      if (JSON.stringify(appearance) === JSON.stringify(state.appearance)) return state;
      return withHistory(state, { ...state, appearance }, action.recordHistory);
    }
    case "syncModel": {
      const selected = action.design.layers.find(layer => layer.id === state.selectedLayerId);
      const next = {
        ...state,
        ...action.design,
        selectedLayerId: selected?.id ?? null,
        activePieceId: selected?.pieceId ?? state.activePieceId,
      };
      return action.initial ? next : withHistory(state, next, true);
    }
    case "reset":
      return action.defaults;
    case "restoreDraft":
      return { ...applySnapshot(state, action.draft), past: [], future: [] };

    case "addLayer": {
      const next = withHistory(
        state,
        {
          ...state,
          layers: [...state.layers, action.layer],
          selectedLayerId: action.layer.id,
          activePieceId: action.layer.pieceId,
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
      // Mirroring shares artwork and placement, never the other row's identity
      // or visibility. A locked partner cannot be edited indirectly.
      const localOnly = typeof action.patch !== "function" &&
        Object.keys(action.patch).every(key => key === "name" || key === "locked" || key === "visible");
      const unlink = broken || (!localOnly && !!source.sleeveSyncId &&
        state.layers.some(other => other.id !== source.id && other.sleeveSyncId === source.sleeveSyncId && other.locked));
      const layers = state.layers.map(other => {
        if (other.id === source.id) return unlink ? { ...updated, sleeveSyncId: undefined } : updated;
        if (!source.sleeveSyncId || other.sleeveSyncId !== source.sleeveSyncId || localOnly) return other;
        if (unlink) return { ...other, sleeveSyncId: undefined };
        return {
          ...updated,
          id: other.id,
          pieceId: other.pieceId,
          zIndex: other.zIndex,
          name: other.name,
          visible: other.visible,
          locked: other.locked,
          transform: mirrorSleeveTransform(updated, other.pieceId),
        };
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
    case "selectLayer": {
      const selected = state.layers.find(layer => layer.id === action.id);
      return {
        ...state,
        selectedLayerId: action.id,
        activePieceId: selected?.pieceId ?? state.activePieceId,
        layerSelectionToken: state.layerSelectionToken + 1,
      };
    }
    case "setPatternSide":
      // Outside-only sewing pattern — ignore inside.
      return { ...state, patternSide: "outside" };
    case "setActivePieceId":
      return { ...state, activePieceId: action.pieceId, pieceSelectionToken: state.pieceSelectionToken + (action.inspect ? 1 : 0) };
    case "toggleLayerVisible": {
      const layer = state.layers.find(item => item.id === action.id);
      if (!layer) return state;
      return designReducer(state, {
        type: "updateLayer",
        id: action.id,
        patch: { visible: !layer.visible },
        recordHistory: true,
      });
    }
    case "syncSleeve": {
      const source = state.layers.find(l => l.id === action.id);
      if (!source || source.type === "shape" || !source.pieceId.includes("sleeve-")) return state;
      const destination = source.pieceId.replace(/(left|right)$/, source.pieceId.endsWith("left") ? "right" : "left") as PatternPieceId;
      if (source.sleeveSyncId) {
        const layers = state.layers.map(l => l.sleeveSyncId === source.sleeveSyncId ? { ...l, sleeveSyncId: undefined } : l);
        return withHistory(state, { ...state, layers }, true);
      }
      const syncId = createLayerId();
      const copy = { ...source, id: createLayerId(), sleeveSyncId: syncId,
        pieceId: destination,
        zIndex: nextZIndex(state.layers), transform: mirrorSleeveTransform(source, destination) } as PrintLayer;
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
        locked: false,
        name: `${layerTitle(source)} copy`,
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
      if (state.gestureStart) return { ...applySnapshot(state, state.gestureStart), gestureStart: undefined, future: [snapshot(state), ...state.future] };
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
      return state.gestureStart ? withHistory(state, state, true) : state;
    default:
      return state;
  }
}

const initialState: DesignReducerState = {
  layerSelectionToken: 0,
  pieceSelectionToken: 0,
  appearance: {
    pieceColors: createDefaultPieceColors(DEFAULT_FABRIC_COLOR),
    colorMode: "solid",
    fabricGradient: createDefaultFabricGradient(DEFAULT_FABRIC_COLOR),
    material: "Cotton",
  },
  layers: [],
  selectedLayerId: null,
  patternSide: "outside",
  activePieceId: "front",
  past: [],
  future: [],
};

export type EditorDesignContextValue = {
  hasDesign: boolean;
  patternPieces: typeof ALL_PATTERN_PIECES;
  layerSelectionToken: number;
  pieceSelectionToken: number;
  appearance: DesignAppearance;
  updateAppearance: (patch: Partial<DesignAppearance>) => void;
  saveStatus: "loading" | "saving" | "saved" | "error";
  saveDraft: () => void;
  imageImportStatus: string | null;
  layers: PrintLayer[];
  selectedLayerId: string | null;
  selectedLayer: PrintLayer | null;
  patternSide: PrintSide;
  activePieceId: PatternPieceId;
  canUndo: boolean;
  canRedo: boolean;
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
  setActivePieceId: (pieceId: PatternPieceId, inspect?: boolean) => void;
  toggleLayerVisible: (id: string) => void;
  duplicateLayer: (id: string) => void;
  syncSleeve: (id: string) => void;
  pasteLayerClone: (layer: PrintLayer) => void;
  importImageFile: (file: File, placement?: ImagePlacement) => Promise<boolean>;
  clearImageImportStatus: () => void;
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

export function EditorDesignProvider({ children, modelId, active = true, incoming, resetVersion = 0 }: {
  resetVersion?: number;
  children: ReactNode;
  modelId?: string;
  active?: boolean;
  incoming?: GarmentDesign | null;
}) {
  const patternPieces = piecesForModel(modelId);
  const draftKey = draftKeyForModel(modelId);
  const [state, dispatch] = useReducer(designReducer, initialState, seed => {
    if (modelId !== "hoodie") return seed;
    return {
      ...seed,
      activePieceId: "hoodie-front" as const,
      appearance: {
        ...seed.appearance,
        pieceColors: Object.fromEntries(patternPieces.map(p => [p.id, DEFAULT_FABRIC_COLOR])),
      },
    };
  });

  const [defaults] = useState(state);
  const blankAppearance = defaults.appearance;
  const lastReset = useRef(0);
  const emptyDraft = useRef(false);
  const appliedTransfer = useRef<GarmentDesign | null>(null);
  const [imageImportStatus, setImageImportStatus] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"loading" | "saving" | "saved" | "error">("loading");
  const [draftReady, setDraftReady] = useState(false);
  const lastSaved = useRef<Draft | null>(null);
  const currentDraft = useRef<Draft | null>(null);
  const pendingSave = useRef<Draft | null>(null);
  const editGesture = useRef(false);
  const updateAppearance = useCallback((patch: Partial<DesignAppearance>) => {
    dispatch({ type: "appearance", patch, recordHistory: !editGesture.current });
  }, []);
  const beginEditGesture = useCallback(() => {
    if (editGesture.current) return;
    editGesture.current = true;
    dispatch({ type: "commitHistory" });
  }, []);

  const saveDraft = useCallback(() => {
    const draft = currentDraft.current;
    if (!draft || pendingSave.current === draft) return;
    pendingSave.current = draft;
    const complete = () => {
      if (pendingSave.current !== draft) return;
      pendingSave.current = null;
      lastSaved.current = draft;
      if (currentDraft.current === draft) setSaveStatus("saved");
    };
    const failed = () => {
      if (pendingSave.current !== draft) return;
      pendingSave.current = null;
      if (currentDraft.current === draft) setSaveStatus("error");
    };
    try {
      // Serialize once after a burst of edits, not on every frame of a drag.
      const write = storeLocalDraft(JSON.stringify(draft), draftKey);
      if (write) void write.then(complete, failed);
      else complete();
    } catch {
      failed();
    }
  }, [draftKey]);

  // Both providers stay mounted. Invalidate outstanding imports and draft reads
  // before saving the blank designs, including the inactive garment's trims.
  useLayoutEffect(() => {
    if (lastReset.current === resetVersion) return;
    lastReset.current = resetVersion;
    appliedTransfer.current = null;
    editGesture.current = false;
    emptyDraft.current = true;
    setImageImportStatus(null);
    dispatch({ type: "reset", defaults });
    currentDraft.current = { version: 2, layers: defaults.layers, appearance: defaults.appearance };
    setDraftReady(true);
    saveDraft();
  }, [resetVersion, defaults, saveDraft]);

  useEffect(() => {
    if (lastReset.current) return;
    let canceled = false;
    async function restore() {
      try {
        const raw = await loadLocalDraft(draftKey);
        if (canceled || lastReset.current) return;
        emptyDraft.current = raw === null;
        if (raw) {
          const draft = JSON.parse(raw);
          if (![1, 2].includes(draft.version) || !Array.isArray(draft.layers) ||
            !draft.layers.every((layer: PrintLayer) => layer?.id && layer.transform &&
              patternPieces.some(piece => piece.id === layer.pieceId)) || !draft.appearance?.pieceColors ||
            !Array.isArray(draft.appearance?.fabricGradient?.stops)) throw new Error("Invalid draft");
          await loadDraftFonts(draft.layers);
          // Older drafts stored only dimensions. Keep existing custom wrapping.
          for (const layer of draft.layers as PrintLayer[]) {
            // Keep the relative centre of artwork saved on the full cuff strip.
            if (draft.version === 1 && patternPieces.find(p => p.id === layer.pieceId)?.folded) {
              const t = layer.transform;
              t.yMm = (t.yMm + t.heightMm / 2) / 2 - t.heightMm / 2;
            }
            if (layer.type === "text" && layer.fixedWidth == null) {
              const natural = measureTextLayerBoxMm(layer);
              layer.fixedWidth = Math.abs(layer.transform.widthMm - natural.widthMm) > 0.1;
            }
          }
          if (canceled || lastReset.current) return;
          dispatch({ type: "restoreDraft", draft: { ...draft, selectedLayerId: null } });
        }
        setSaveStatus("saved");
      } catch {
        if (canceled || lastReset.current) return;
        setSaveStatus("error");
      }
      setDraftReady(true);
    }
    void restore();
    return () => { canceled = true; };
  }, [draftKey, patternPieces]);

  // Wait for the target draft so its private pieces are available. Apply a
  // switch once, even under Strict Mode or when the user clears all artwork.
  useLayoutEffect(() => {
    if (!draftReady || !active || !incoming || !modelId || appliedTransfer.current === incoming) return;
    appliedTransfer.current = incoming;
    const initial = emptyDraft.current && !state.layers.length &&
      !state.past.length && !state.future.length && !state.gestureStart;
    const design = transferGarmentDesign(incoming, modelId, state, initial);
    if (design.layers !== state.layers || design.appearance !== state.appearance) {
      dispatch({ type: "syncModel", design, initial });
    }
  }, [active, draftReady, incoming, modelId, state]);

  useEffect(() => {
    if (!draftReady) return;
    const draft: Draft = { version: 2, layers: state.layers, appearance: state.appearance };
    // The first render after recovery is already the stored version. This also
    // keeps an unreadable stored copy intact until an explicit save or edit.
    if (!currentDraft.current) {
      currentDraft.current = lastSaved.current = draft;
      return;
    }
    currentDraft.current = draft;
    if (!pendingSave.current && sameDraft(draft, lastSaved.current)) {
      queueMicrotask(() => setSaveStatus("saved"));
      return;
    }
    queueMicrotask(() => setSaveStatus("saving"));
    const timer = window.setTimeout(saveDraft, 450);
    return () => window.clearTimeout(timer);
  }, [draftReady, state.layers, state.appearance, saveDraft]);

  useEffect(() => {
    const begin = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.react-colorful, [data-slot="slider"], input[type="range"]')) {
        beginEditGesture();
      }
    };
    const end = () => {
      if (editGesture.current) dispatch({ type: "commitHistory" });
      editGesture.current = false;
    };
    const leave = (event: BeforeUnloadEvent) => {
      if (!pendingSave.current && sameDraft(currentDraft.current, lastSaved.current)) return;
      saveDraft();
      if (pendingSave.current || !sameDraft(currentDraft.current, lastSaved.current)) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    document.addEventListener("pointerdown", begin, true);
    document.addEventListener("pointerup", end, true);
    window.addEventListener("blur", end);
    document.addEventListener("pointercancel", end, true);
    const flushDraft = () => {
      if (pendingSave.current || !sameDraft(currentDraft.current, lastSaved.current)) saveDraft();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushDraft();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flushDraft);
    window.addEventListener("beforeunload", leave);
    return () => {
      document.removeEventListener("pointerdown", begin, true);
      document.removeEventListener("pointerup", end, true);
      window.removeEventListener("blur", end);
      document.removeEventListener("pointercancel", end, true);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flushDraft);
      window.removeEventListener("beforeunload", leave);
    };
  }, [saveDraft, beginEditGesture]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      dispatch({ type: key === "y" || event.shiftKey ? "redo" : "undo" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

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
        locked: false,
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
        fixedWidth: false,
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
        locked: false,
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
      dispatch({ type: "updateLayer", id, patch, recordHistory: recordHistory ?? !editGesture.current });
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

  const importImageFile = useCallback(
    async (file: File, placement?: ImagePlacement) => {
      const startedAt = lastReset.current;
      // Fast local imports finish before the loading notice needs to appear.
      const loadingTimer = setTimeout(() => {
        if (startedAt === lastReset.current) setImageImportStatus("Loading image…");
      }, 180);
      setImageImportStatus(null);
      try {
        if (!IMAGE_TYPES.includes(file.type))
          throw new Error("Choose a PNG, JPEG, WebP, SVG, GIF, or AVIF image.");
        if (file.size > IMAGE_LIMIT_MB * 1024 * 1024)
          throw new Error(`This image is larger than ${IMAGE_LIMIT_MB} MB. Choose a smaller file.`);
        const src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read the image. Try choosing it again."));
          reader.readAsDataURL(file);
        });
        const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => reject(new Error("This image could not be opened. Try exporting it as PNG or JPEG."));
          img.src = src;
        });
        if (startedAt !== lastReset.current) return false;
        addImageLayer({ ...placement, src, naturalSize: dims, name: file.name || "Image" });
        setImageImportStatus(null);
        return true;
      } catch (error) {
        if (startedAt !== lastReset.current) return false;
        setImageImportStatus(error instanceof Error ? error.message : "Image upload failed. Try again.");
        return false;
      } finally {
        clearTimeout(loadingTimer);
      }
    },

    [addImageLayer],
  );

  const value = useMemo<EditorDesignContextValue>(
    () => ({
      patternPieces,
      // A deliberate clear or undo-to-empty is authoritative on the next switch.
      hasDesign: state.layers.length > 0 || state.appearance !== blankAppearance ||
        !!state.past.length || !!state.future.length || !!state.gestureStart,
      layerSelectionToken: state.layerSelectionToken,
      pieceSelectionToken: state.pieceSelectionToken,
      appearance: state.appearance,
      updateAppearance,
      saveStatus,
      imageImportStatus,
      clearImageImportStatus: () => setImageImportStatus(null),
      saveDraft,
      layers: state.layers,
      selectedLayerId: state.selectedLayerId,
      selectedLayer,
      patternSide: state.patternSide,
      activePieceId: state.activePieceId,
      canUndo: state.past.length > 0 || !!state.gestureStart,
      canRedo: state.future.length > 0,
      addTextLayer,
      addShapeLayer,
      updateLayer,
      updateLayerTransform,
      removeLayer: (id) => dispatch({ type: "removeLayer", id }),
      reorderLayer: (from, to) =>
        dispatch({ type: "reorderLayer", fromId: from, toId: to }),
      selectLayer: (id) => dispatch({ type: "selectLayer", id }),
      setPatternSide: (side) => dispatch({ type: "setPatternSide", side }),
      setActivePieceId: (pieceId, inspect) =>
        dispatch({ type: "setActivePieceId", pieceId, inspect }),
      toggleLayerVisible: (id) => dispatch({ type: "toggleLayerVisible", id }),
      duplicateLayer: (id) => dispatch({ type: "duplicateLayer", id }),
      syncSleeve: (id) => dispatch({ type: "syncSleeve", id }),
      pasteLayerClone: (layer) =>
        dispatch({ type: "cloneLayerFrom", layer, offsetMm: 8 }),
      importImageFile,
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
      blankAppearance,
      patternPieces,
      state.layers,
      state.appearance,
      state.pieceSelectionToken,
      state.layerSelectionToken,
      updateAppearance,
      saveStatus,
      imageImportStatus,
      saveDraft,
      state.selectedLayerId,
      state.patternSide,
      state.activePieceId,
      state.gestureStart,
      state.past.length,
      state.future.length,
      selectedLayer,
      addTextLayer,
      addShapeLayer,
      updateLayer,
      updateLayerTransform,
      importImageFile,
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