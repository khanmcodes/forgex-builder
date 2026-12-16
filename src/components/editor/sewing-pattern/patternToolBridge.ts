import type { PatternTool } from "./PatternViewportContext";

let setActiveToolGlobal: ((tool: PatternTool) => void) | null = null;

export function registerPatternToolController(
  setter: ((tool: PatternTool) => void) | null,
) {
  setActiveToolGlobal = setter;
}

export function requestPatternTool(tool: PatternTool) {
  setActiveToolGlobal?.(tool);
}
