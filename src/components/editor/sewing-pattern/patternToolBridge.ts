import type { ShapeKind } from "@/lib/designDocument";
import type { PatternTool } from "./PatternViewportContext";

let setActiveToolGlobal: ((tool: PatternTool) => void) | null = null;
let setShapeKindGlobal: ((kind: ShapeKind) => void) | null = null;

export function registerPatternToolController(
  setter: ((tool: PatternTool) => void) | null,
) {
  setActiveToolGlobal = setter;
}

export function registerPatternShapeController(
  setter: ((kind: ShapeKind) => void) | null,
) {
  setShapeKindGlobal = setter;
}

export function requestPatternTool(tool: PatternTool) {
  setActiveToolGlobal?.(tool);
}

export function requestPatternShape(kind: ShapeKind) {
  setShapeKindGlobal?.(kind);
  setActiveToolGlobal?.("shapes");
}
