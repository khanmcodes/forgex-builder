import type { BackdropLightMode } from "@/lib/previewSceneSettings";

type PreviewBackdropProps = {
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  backdropLight: BackdropLightMode;
  invertBackdropLight: boolean;
};

export function PreviewBackdrop({
  backdropColor,
  backdropBrightness,
  backdropContrast,
  studioBackdrop,
  backdropLight,
  invertBackdropLight,
}: PreviewBackdropProps) {
  const backdropHi = shadeColor(backdropColor, 20);
  const backdropLo = shadeColor(backdropColor, -25);
  const backdropFilter = `blur(38px) brightness(${backdropBrightness}) contrast(${backdropContrast}) saturate(1.08)${
    invertBackdropLight ? " invert(1)" : ""
  }`;

  const isLightBackdrop = hexLuminance(backdropColor) > 0.55;
  const vignette = isLightBackdrop
    ? "radial-gradient(ellipse 78% 68% at 50% 44%, transparent 48%, rgba(0,0,0,0.08) 100%)"
    : "radial-gradient(ellipse 78% 68% at 50% 44%, transparent 48%, rgba(0,0,0,0.22) 100%)";

  if (!studioBackdrop) {
    return (
      <div
        className="absolute inset-0 z-0"
        style={{ backgroundColor: backdropColor }}
        aria-hidden
      />
    );
  }

  return (
    <div className="absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <div
        className="absolute -inset-[18%] scale-[1.28]"
        style={{ filter: backdropFilter }}
      >
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 90% 80% at 50% 36%, ${backdropHi} 0%, ${backdropColor} 48%, ${backdropLo} 100%)`,
          }}
        />
        <DappledBackdropPattern
          tone={backdropColor}
          mode={backdropLight}
        />
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: vignette }}
        aria-hidden
      />
    </div>
  );
}

function DappledBackdropPattern({
  tone,
  mode,
}: {
  tone: string;
  mode: BackdropLightMode;
}) {
  const shadowDeep = shadeColor(tone, -42);
  const shadowMid = shadeColor(tone, -28);
  const highlight = shadeColor(tone, 32);
  const foliageTile = buildFoliageShadowSvg(shadowDeep, shadowMid);
  const lightTile = buildDappleLightSvg(highlight);

  if (mode === "None") {
    return null;
  }

  if (mode === "Soft gradient") {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: [
            `radial-gradient(ellipse 55% 48% at 28% 22%, ${hexToRgba(highlight, 0.55)} 0%, transparent 72%)`,
            `radial-gradient(ellipse 50% 45% at 78% 32%, rgba(255, 255, 255, 0.35) 0%, transparent 70%)`,
          ].join(", "),
        }}
      />
    );
  }

  if (mode === "Studio grey") {
    return (
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: `radial-gradient(circle, rgba(255, 255, 255, 0.08) 1px, transparent 1.75px)`,
          backgroundSize: "28px 28px",
        }}
      />
    );
  }

  if (mode === "Window light") {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(115deg, ${hexToRgba(highlight, 0.65)} 0%, transparent 45%), radial-gradient(ellipse 40% 90% at 8% 50%, ${hexToRgba(highlight, 0.4)} 0%, transparent 70%)`,
        }}
      />
    );
  }

  if (mode === "Dappled sun") {
    return (
      <>
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            backgroundImage: `url("${lightTile}")`,
            backgroundSize: "min(120%, 600px)",
            backgroundPosition: "35% 40%",
            backgroundRepeat: "repeat",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(ellipse 70% 60% at 40% 30%, ${hexToRgba(highlight, 0.5)} 0%, transparent 70%)`,
          }}
        />
      </>
    );
  }

  if (mode === "Spotlight") {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(ellipse 45% 55% at 50% 28%, ${hexToRgba(highlight, 0.7)} 0%, transparent 72%), radial-gradient(ellipse 90% 80% at 50% 100%, ${hexToRgba(shadowDeep, 0.45)} 0%, transparent 65%)`,
        }}
      />
    );
  }

  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.92]"
        style={{
          backgroundImage: `url("${foliageTile}")`,
          backgroundSize: "min(140%, 720px)",
          backgroundPosition: "42% 38%",
          backgroundRepeat: "repeat",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.75]"
        style={{
          backgroundImage: `url("${foliageTile}")`,
          backgroundSize: "min(115%, 580px)",
          backgroundPosition: "68% 62%",
          backgroundRepeat: "repeat",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage: `url("${lightTile}")`,
          backgroundSize: "min(130%, 640px)",
          backgroundPosition: "30% 55%",
          backgroundRepeat: "repeat",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: [
            `radial-gradient(ellipse 55% 48% at 28% 22%, ${hexToRgba(highlight, 0.55)} 0%, transparent 72%)`,
            `radial-gradient(ellipse 50% 45% at 78% 32%, rgba(255, 255, 255, 0.35) 0%, transparent 70%)`,
            `radial-gradient(ellipse 60% 52% at 55% 88%, ${hexToRgba(shadowMid, 0.35)} 0%, transparent 75%)`,
          ].join(", "),
        }}
      />
    </>
  );
}

function buildFoliageShadowSvg(dark: string, mid: string): string {
  const d = dark.replace("#", "");
  const m = mid.replace("#", "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">
    <ellipse cx="110" cy="145" rx="88" ry="125" fill="#${d}" opacity="0.55" transform="rotate(-18 110 145)"/>
    <ellipse cx="250" cy="95" rx="72" ry="98" fill="#${m}" opacity="0.5" transform="rotate(12 250 95)"/>
    <ellipse cx="420" cy="170" rx="105" ry="72" fill="#${d}" opacity="0.48" transform="rotate(-32 420 170)"/>
    <ellipse cx="520" cy="280" rx="65" ry="110" fill="#${m}" opacity="0.52" transform="rotate(22 520 280)"/>
    <ellipse cx="85" cy="320" rx="92" ry="58" fill="#${d}" opacity="0.45" transform="rotate(8 85 320)"/>
    <ellipse cx="210" cy="400" rx="78" ry="115" fill="#${m}" opacity="0.5" transform="rotate(-25 210 400)"/>
    <ellipse cx="380" cy="350" rx="118" ry="85" fill="#${d}" opacity="0.42" transform="rotate(15 380 350)"/>
    <ellipse cx="500" cy="480" rx="90" ry="130" fill="#${m}" opacity="0.48" transform="rotate(-8 500 480)"/>
    <ellipse cx="150" cy="520" rx="70" ry="95" fill="#${d}" opacity="0.5" transform="rotate(28 150 520)"/>
    <ellipse cx="320" cy="560" rx="95" ry="68" fill="#${m}" opacity="0.46" transform="rotate(-15 320 560)"/>
    <ellipse cx="560" cy="120" rx="55" ry="82" fill="#${d}" opacity="0.4" transform="rotate(35 560 120)"/>
    <ellipse cx="300" cy="230" rx="62" ry="88" fill="#${m}" opacity="0.38" transform="rotate(-5 300 230)"/>
    <ellipse cx="450" cy="55" rx="48" ry="70" fill="#${d}" opacity="0.42" transform="rotate(18 450 55)"/>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function buildDappleLightSvg(light: string): string {
  const l = light.replace("#", "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520">
    <ellipse cx="130" cy="180" rx="55" ry="78" fill="#${l}" opacity="0.35" transform="rotate(-12 130 180)"/>
    <ellipse cx="310" cy="120" rx="48" ry="65" fill="#ffffff" opacity="0.28" transform="rotate(20 310 120)"/>
    <ellipse cx="420" cy="260" rx="62" ry="45" fill="#${l}" opacity="0.32" transform="rotate(-22 420 260)"/>
    <ellipse cx="180" cy="380" rx="70" ry="52" fill="#ffffff" opacity="0.25" transform="rotate(8 180 380)"/>
    <ellipse cx="360" cy="420" rx="58" ry="80" fill="#${l}" opacity="0.3" transform="rotate(-18 360 420)"/>
    <ellipse cx="90" cy="450" rx="42" ry="58" fill="#ffffff" opacity="0.22" transform="rotate(25 90 450)"/>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return `rgba(255, 255, 255, ${alpha})`;
  }
  const num = parseInt(normalized, 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function shadeColor(hex: string, percent: number): string {
  const normalized = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return hex;
  const num = parseInt(normalized, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + percent));
  const b = Math.min(255, Math.max(0, (num & 0xff) + percent));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function hexLuminance(hex: string): number {
  const normalized = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return 0;
  const num = parseInt(normalized, 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}