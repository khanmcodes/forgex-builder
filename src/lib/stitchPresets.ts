import * as THREE from "three";

/** Stitch types selectable from code / UI. */
export const STITCH_TYPE_OPTIONS = [
  "None",
  "Flatlock",
  "Overlock",
  "Double-Needle Coverstitch",
] as const;

export type StitchTypeOption = (typeof STITCH_TYPE_OPTIONS)[number];

export const THREAD_FINISH_OPTIONS = ["Matte", "Gloss", "Metallic"] as const;
export type ThreadFinishOption = (typeof THREAD_FINISH_OPTIONS)[number];

/** Internal ids for code-driven switching. */
export type StitchPresetId =
  | "none"
  | "flatlock"
  | "overlock"
  | "coverstitch";

const STITCH_ID_BY_LABEL: Record<StitchTypeOption, StitchPresetId> = {
  None: "none",
  Flatlock: "flatlock",
  Overlock: "overlock",
  "Double-Needle Coverstitch": "coverstitch",
};

const STITCH_LABEL_BY_ID: Record<StitchPresetId, StitchTypeOption> = {
  none: "None",
  flatlock: "Flatlock",
  overlock: "Overlock",
  coverstitch: "Double-Needle Coverstitch",
};

export function normalizeStitchType(value: string): StitchTypeOption {
  if ((STITCH_TYPE_OPTIONS as readonly string[]).includes(value)) {
    return value as StitchTypeOption;
  }
  const asId = value.toLowerCase().replace(/[\s-]+/g, "_") as StitchPresetId;
  if (asId in STITCH_LABEL_BY_ID) return STITCH_LABEL_BY_ID[asId];
  return "None";
}

export function stitchPresetId(value: string): StitchPresetId {
  return STITCH_ID_BY_LABEL[normalizeStitchType(value)];
}

export type ThreadMaterialProps = {
  roughness: number;
  metalness: number;
  sheen: number;
  sheenRoughness: number;
  sheenColor: THREE.Color;
};

export function getThreadMaterialProps(
  finish: string,
  threadColor: string,
): ThreadMaterialProps {
  const normalized = (THREAD_FINISH_OPTIONS as readonly string[]).includes(
    finish,
  )
    ? (finish as ThreadFinishOption)
    : "Matte";
  const sheenColor = new THREE.Color(threadColor || "#E8E8E8");

  switch (normalized) {
    case "Gloss":
      return {
        roughness: 0.28,
        metalness: 0.05,
        sheen: 0.55,
        sheenRoughness: 0.22,
        sheenColor,
      };
    case "Metallic":
      return {
        roughness: 0.18,
        metalness: 0.72,
        sheen: 0.15,
        sheenRoughness: 0.35,
        sheenColor,
      };
    case "Matte":
    default:
      return {
        roughness: 0.92,
        metalness: 0,
        sheen: 0.08,
        sheenRoughness: 0.85,
        sheenColor,
      };
  }
}

/**
 * Procedural seam/stitch alpha overlay for UV compositing.
 * Artist-authored stitch meshes / seam masks are preferred when available;
 * this is a clean runtime fallback so the app runs without extra assets.
 */
export function drawStitchOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  stitchType: string,
  threadColor: string,
  intensity = 0.85,
) {
  const id = stitchPresetId(stitchType);
  if (id === "none" || intensity <= 0) return;

  const color = threadColor || "#D0D0D0";
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, intensity));

  // Approximate garment UV island for this model (exterior atlas window).
  const u0 = 0.016;
  const v0 = 0.022;
  const u1 = 0.208;
  const v1 = 0.716;
  const x0 = u0 * size;
  const y0 = v0 * size;
  const x1 = u1 * size;
  const y1 = v1 * size;
  const w = x1 - x0;
  const h = y1 - y0;

  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (id === "flatlock") {
    ctx.lineWidth = Math.max(1.2, size * 0.0011);
    const rows = 14;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const y = y0 + h * (0.08 + t * 0.84);
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.06, y);
      ctx.lineTo(x1 - w * 0.06, y);
      ctx.stroke();
      // zig secondary
      ctx.globalAlpha = intensity * 0.45;
      ctx.beginPath();
      for (let x = x0 + w * 0.06; x < x1 - w * 0.06; x += 6) {
        const zig = ((Math.floor(x / 6) % 2) * 2 - 1) * 2.2;
        if (x === x0 + w * 0.06) ctx.moveTo(x, y + zig);
        else ctx.lineTo(x, y + zig);
      }
      ctx.stroke();
      ctx.globalAlpha = intensity;
    }
  } else if (id === "overlock") {
    ctx.lineWidth = Math.max(1.4, size * 0.0014);
    const loops = 48;
    const margin = Math.min(w, h) * 0.04;
    // Perimeter overlock loops
    for (let i = 0; i < loops; i++) {
      const t = i / loops;
      const px =
        t < 0.25
          ? x0 + margin + (w - 2 * margin) * (t / 0.25)
          : t < 0.5
            ? x1 - margin
            : t < 0.75
              ? x1 - margin - (w - 2 * margin) * ((t - 0.5) / 0.25)
              : x0 + margin;
      const py =
        t < 0.25
          ? y0 + margin
          : t < 0.5
            ? y0 + margin + (h - 2 * margin) * ((t - 0.25) / 0.25)
            : t < 0.75
              ? y1 - margin
              : y1 - margin - (h - 2 * margin) * ((t - 0.75) / 0.25);
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (id === "coverstitch") {
    ctx.lineWidth = Math.max(1.1, size * 0.001);
    const pairs = 10;
    for (let i = 0; i < pairs; i++) {
      const t = (i + 0.5) / pairs;
      const y = y0 + h * (0.12 + t * 0.76);
      const gap = 3.5;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.08, y - gap);
      ctx.lineTo(x1 - w * 0.08, y - gap);
      ctx.moveTo(x0 + w * 0.08, y + gap);
      ctx.lineTo(x1 - w * 0.08, y + gap);
      ctx.stroke();
      // cover looper dashes
      ctx.globalAlpha = intensity * 0.5;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.08, y);
      ctx.lineTo(x1 - w * 0.08, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = intensity;
    }
  }

  ctx.restore();
}

/**
 * Mesh names the 3D artist should provide for real stitch geometry (not in current GLB).
 * When these appear, visibility can be toggled instead of the texture fallback.
 */
export const EXPECTED_STITCH_MESH_NAMES = [
  "stitch_flatlock",
  "stitch_overlock",
  "stitch_coverstitch",
] as const;

export function findStitchMeshes(root: THREE.Object3D) {
  const found: Partial<Record<StitchPresetId, THREE.Mesh>> = {};
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const n = obj.name.toLowerCase();
    if (n.includes("flatlock")) found.flatlock = obj;
    else if (n.includes("overlock")) found.overlock = obj;
    else if (n.includes("coverstitch") || n.includes("cover_stitch")) {
      found.coverstitch = obj;
    }
  });
  return found;
}
