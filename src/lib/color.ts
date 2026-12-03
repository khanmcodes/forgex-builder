export type Rgb = { r: number; g: number; b: number };
export type Hsv = { h: number; s: number; v: number };

export function normalizeHex(hex: string): string {
  const raw = hex.replace("#", "").trim();
  if (raw.length === 3) {
    return `#${raw
      .split("")
      .map((c) => c + c)
      .join("")
      .toUpperCase()}`;
  }
  if (raw.length === 6 && /^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }
  return "#000000";
}

export function hexEquals(a: string, b: string): boolean {
  return normalizeHex(a).toUpperCase() === normalizeHex(b).toUpperCase();
}

export async function pickScreenColor(): Promise<string | null> {
  const win = window as Window & {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  };
  if (!win.EyeDropper) return null;
  try {
    const dropper = new win.EyeDropper();
    const result = await dropper.open();
    return normalizeHex(result.sRGBHex);
  } catch {
    return null;
  }
}

export function hexToRgb(hex: string): Rgb {
  const n = normalizeHex(hex).slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const to = (v: number) =>
    Math.min(255, Math.max(0, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

export function hexToHsv(hex: string): Hsv {
  const { r, g, b } = hexToRgb(hex);
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    switch (max) {
      case rr:
        h = ((gg - bb) / d + (gg < bb ? 6 : 0)) * 60;
        break;
      case gg:
        h = ((bb - rr) / d + 2) * 60;
        break;
      default:
        h = ((rr - gg) / d + 4) * 60;
        break;
    }
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;

  return { h, s: s * 100, v: v * 100 };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const ss = s / 100;
  const vv = v / 100;
  const c = vv * ss;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vv - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return rgbToHex({
    r: (rp + m) * 255,
    g: (gp + m) * 255,
    b: (bp + m) * 255,
  });
}