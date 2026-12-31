import * as THREE from "three";
import { adjustFabricColor } from "@/lib/fabricColor";
import { gradientForPiece, sampleFabricGradientRgb, type FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";

// The R-neck interior has its own atlas. Seam allowances and folded edges
// share their panel's UVs, including where they turn onto the outside.
const liningPanels = [
  { id: "sleeve-right", u0: .0577, u1: .2878, v0: .1788, v1: .3315 },
  { id: "sleeve-left", u0: .4273, u1: .6573, v0: .1788, v1: .3315 },
  { id: "front", u0: .0318, u1: .3137, v0: .5734, v1: .982 },
  { id: "back", u0: .3989, u1: .6857, v0: .5561, v1: .982 },
] as const;

// The hoodie lining has its own 2048-square UV atlas.
const hoodieLining = [
  { id: "hoodie-sleeve-right", u0: .047, u1: .307, v0: .043, v1: .359 },
  { id: "hoodie-sleeve-left", u0: .412, u1: .673, v0: .041, v1: .358 },
  { id: "hoodie-front", u0: .011, u1: .335, v0: .568, v1: .934 },
  { id: "hoodie-back", u0: .381, u1: .704, v0: .555, v1: .934 },
] as const;

export function paintInteriorFabric(
  geometry: THREE.BufferGeometry,
  colors: PieceColors,
  gradient: FabricGradient | null,
  brightness: number,
  contrast: number,
  modelId?: string,
) {
  const uv = geometry.getAttribute("uv");
  if (!uv) return;
  const panels = (modelId === "hoodie" ? hoodieLining : liningPanels).map(panel => ({
    ...panel,
    tint: new THREE.Color(adjustFabricColor(colors[panel.id], brightness, contrast)),
    gradient: gradient && gradientForPiece(gradient, panel.id),
  }));
  const rgb = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
  const tint = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const panel = panels.find(p => u >= p.u0 && u <= p.u1 && v >= p.v0 && v <= p.v1);
    if (!panel) {
      rgb.setXYZ(i, 1, 1, 1);
      continue;
    }
    if (panel.gradient) {
      const t = (v - panel.v0) / (panel.v1 - panel.v0);
      const { r, g, b } = sampleFabricGradientRgb(panel.gradient, t, brightness, contrast);
      tint.setRGB(r, g, b, THREE.SRGBColorSpace);
    } else {
      tint.copy(panel.tint);
    }
    rgb.setXYZ(i, tint.r, tint.g, tint.b);
  }
  geometry.setAttribute("color", rgb);
}
