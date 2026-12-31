import type { UvModelConfig } from "./types";
import { R_NECK_SHIRT_UV_CONFIG } from "./constants";

export function getUvModelConfigForGlb(glbUrl: string): UvModelConfig | null {
  // The hoodie uses pre-parsed panels from generate-hoodie-pattern.mjs.
  if (glbUrl.endsWith("/hoodie.glb")) return { printMesh: "hoodie", uvLayoutSvg: null };
  if (glbUrl.includes("model_R_neck_shirt")) {
    return { ...R_NECK_SHIRT_UV_CONFIG };
  }
  return null;
}

export const PRINT_MESH = R_NECK_SHIRT_UV_CONFIG.printMesh;