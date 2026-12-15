import { REGION_MAP_SIZE } from "./constants";
import type { RegionMapData, UvDecal } from "./types";
import { parseSvgDocument } from "./svgCustomize";

const PANEL_SELECTOR = "[ElementName]";

function isPanelElement(el: Element): boolean {
  const name = el.getAttribute("ElementName") ?? "";
  return Boolean(el.id) && !name.startsWith("ELEMENT");
}

export async function buildRegionMap(
  svgText: string,
  size = REGION_MAP_SIZE,
): Promise<RegionMapData | null> {
  if (typeof document === "undefined") return null;
  const doc = parseSvgDocument(svgText);
  const panels = [...doc.querySelectorAll(PANEL_SELECTOR)].filter(isPanelElement);
  if (panels.length === 0) return null;

  const labelsByRgb = new Map<string, string>();
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  const sorted = [...panels].sort((a, b) => {
    const area = (el: Element) => {
      const w = Number(el.getAttribute("width") ?? 0);
      const h = Number(el.getAttribute("height") ?? 0);
      return w * h;
    };
    return area(b) - area(a);
  });

  sorted.forEach((el, i) => {
    const label = el.getAttribute("ElementName") ?? el.id;
    const step = (i + 1) * 40;
    const color = `rgb(${step}, ${step}, ${step})`;
    labelsByRgb.set(color, label);

    const x = Number(el.getAttribute("x") ?? 0);
    const y = Number(el.getAttribute("y") ?? 0);
    const w = Number(el.getAttribute("width") ?? 0);
    const h = Number(el.getAttribute("height") ?? 0);

    ctx.fillStyle = color;
    ctx.fillRect(x * size, y * size, w * size, h * size);
  });

  return { canvas, size, labelsByRgb };
}

export function regionAt(
  map: RegionMapData,
  u: number,
  v: number,
): string | null {
  const x = Math.floor(u * map.size);
  const y = Math.floor(v * map.size);
  if (x < 0 || y < 0 || x >= map.size || y >= map.size) return null;
  const ctx = map.canvas.getContext("2d");
  if (!ctx) return null;
  const pixel = ctx.getImageData(x, y, 1, 1).data;
  if (pixel[3] < 8) return null;
  const key = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
  return map.labelsByRgb.get(key) ?? null;
}

export type DecalUvFootprint = {
  u: number;
  v: number;
  w: number;
  h: number;
  rot: number;
};

export function regionsCovered(
  map: RegionMapData,
  decal: DecalUvFootprint,
): { ok: boolean; regions: Set<string> } {
  const { u, v, w, h, rot } = decal;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const halfW = w / 2;
  const halfH = h / 2;
  const corners = [
    [-halfW, -halfH],
    [halfW, -halfH],
    [halfW, halfH],
    [-halfW, halfH],
    [0, -halfH],
    [0, halfH],
    [-halfW, 0],
    [halfW, 0],
  ];
  const regions = new Set<string>();
  for (const [lx, ly] of corners) {
    const ux = u + lx * cos - ly * sin;
    const vy = v + lx * sin + ly * cos;
  if (ux < 0 || ux > 1 || vy < 0 || vy > 1) {
      return { ok: false, regions };
    }
    const label = regionAt(map, ux, vy);
    if (!label) return { ok: false, regions };
    regions.add(label);
  }
  return { ok: regions.size === 1, regions };
}

export function decalFootprintFromUvDecal(
  decal: UvDecal,
  aspect: number,
): DecalUvFootprint {
  const h = decal.h;
  const w = h * aspect;
  return { u: decal.u, v: decal.v, w, h, rot: decal.rot };
}

export function hitTestDecal(
  decals: UvDecal[],
  u: number,
  v: number,
  aspectById: Map<string, number>,
): UvDecal | null {
  for (let i = decals.length - 1; i >= 0; i--) {
    const d = decals[i];
    const aspect = aspectById.get(d.id) ?? 2.5;
    const { w, h, rot } = decalFootprintFromUvDecal(d, aspect);
    const du = u - d.u;
    const dv = v - d.v;
    const cos = Math.cos(-rot);
    const sin = Math.sin(-rot);
    const lx = du * cos - dv * sin;
    const ly = du * sin + dv * cos;
    if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) return d;
  }
  return null;
}