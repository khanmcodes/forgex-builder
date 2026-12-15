import type { UvModelConfig } from "./types";
import { R_NECK_SHIRT_UV_CONFIG } from "./constants";

export function getUvModelConfigForGlb(glbUrl: string): UvModelConfig | null {
  if (glbUrl.includes("model_R_neck_shirt")) {
    return { ...R_NECK_SHIRT_UV_CONFIG };
  }
  return null;
}

export const PRINT_MESH = R_NECK_SHIRT_UV_CONFIG.printMesh;