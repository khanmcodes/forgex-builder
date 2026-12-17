import { DEFAULT_FABRIC_COLOR } from "@/lib/kitFabricColors";

const HEX6 = /^[0-9a-fA-F]{6}$/;

/** Parses a #RRGGBB string for THREE.Color; falls back when invalid. */
export function hexForThreeColor(
  hex: string,
  fallback = DEFAULT_FABRIC_COLOR,
): string {
  const normalized = hex.replace("#", "").trim();
  if (HEX6.test(normalized)) return `#${normalized}`;
  return fallback;
}

export function adjustFabricColor(
  hex: string,
  brightness: number,
  contrast: number,
): string {
  const normalized = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return hex;
  const num = parseInt(normalized, 16);
  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;

  r = clampByte((r - 128) * contrast + 128);
  g = clampByte((g - 128) * contrast + 128);
  b = clampByte((b - 128) * contrast + 128);

  r = clampByte(r * brightness);
  g = clampByte(g * brightness);
  b = clampByte(b * brightness);

  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function clampByte(n: number) {
  return Math.min(255, Math.max(0, Math.round(n)));
}

export function shadeHex(hex: string, amount: number): string {
  const normalized = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return hex;
  const num = parseInt(normalized, 16);
  const r = clampByte((num >> 16) + amount);
  const g = clampByte(((num >> 8) & 0xff) + amount);
  const b = clampByte((num & 0xff) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}