import { cn } from "@/lib/cn";

type PreviewView = "front" | "back" | "side";

type TShirtSceneProps = {
  fabricColor: string;
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  hangerColor: string;
  showHanger: boolean;
  previewView: PreviewView;
  view360?: boolean;
};

export function TShirtScene({
  fabricColor,
  backdropColor,
  backdropBrightness,
  backdropContrast,
  hangerColor,
  showHanger,
  previewView,
  view360 = false,
}: TShirtSceneProps) {
  const viewClass =
    previewView === "back"
      ? "bb-preview-view-back"
      : previewView === "side"
        ? "bb-preview-view-side"
        : "bb-preview-view-front";
  const darker = shadeColor(fabricColor, -18);
  const highlight = shadeColor(fabricColor, 12);
  const backdropHi = shadeColor(backdropColor, 20);
  const backdropLo = shadeColor(backdropColor, -25);
  const hangerHi = shadeColor(hangerColor, 35);
  const hangerLo = shadeColor(hangerColor, -35);
  const hookStroke = shadeColor(hangerColor, -55);

  const backdropFilter = `blur(8px) brightness(${backdropBrightness}) contrast(${backdropContrast}) saturate(1.08)`;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0 overflow-hidden" aria-hidden>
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
          <DappledBackdropPattern tone={backdropColor} />
        </div>
      </div>
      <div
        className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_78%_68%_at_50%_44%,transparent_48%,rgba(0,0,0,0.22)_100%)]"
        aria-hidden
      />
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-10 flex items-center justify-center",
          view360 ? "bb-preview-spin" : "bb-preview-stage",
          !view360 && viewClass,
        )}
        aria-hidden
      >
        <svg viewBox="0 0 400 520" className="h-full w-full">
        <defs>
          <linearGradient
            id="hangerMetal"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor={hangerHi} />
            <stop offset="50%" stopColor={hangerColor} />
            <stop offset="100%" stopColor={hangerLo} />
          </linearGradient>
          <linearGradient id="shirtShade" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={highlight} />
            <stop offset="100%" stopColor={darker} />
          </linearGradient>
          <filter id="softShadow">
            <feDropShadow dx="0" dy="8" stdDeviation="12" floodOpacity="0.25" />
          </filter>
        </defs>

        <ellipse cx="200" cy="470" rx="120" ry="18" fill="rgba(0,0,0,0.2)" />

        {showHanger && (
          <>
            <path
              d="M 200 55 L 175 95 L 55 115 L 68 135 L 175 118 L 175 380 Q 200 395 225 380 L 225 118 L 332 135 L 345 115 L 225 95 Z"
              fill="url(#hangerMetal)"
              stroke={hangerLo}
              strokeWidth="1"
            />
            <path
              d="M 200 55 Q 200 42 212 40"
              fill="none"
              stroke={hookStroke}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        )}

        <g filter="url(#softShadow)">
          <path
            d="M 118 145 
               Q 145 128 175 132 
               L 195 118 Q 200 108 205 118 L 225 132 Q 255 128 282 145
               L 310 175 L 298 195 L 268 178 L 268 400 Q 200 430 132 400 L 132 178 L 102 195 L 90 175 Z"
            fill="url(#shirtShade)"
          />
          <path
            d="M 155 178 Q 200 188 245 178"
            fill="none"
            stroke={darker}
            strokeWidth="1.5"
            opacity="0.5"
          />
          <text
            x="200"
            y="265"
            textAnchor="middle"
            fill="white"
            fontSize="15"
            fontWeight="700"
            opacity="0.95"
          >
            BUILD IT.
          </text>
          <text
            x="200"
            y="282"
            textAnchor="middle"
            fill="white"
            fontSize="15"
            fontWeight="700"
            opacity="0.95"
          >
            NOT GENERATE IT.
          </text>
        </g>
        </svg>
      </div>
    </div>
  );
}

function DappledBackdropPattern({ tone }: { tone: string }) {
  const shadowDeep = shadeColor(tone, -42);
  const shadowMid = shadeColor(tone, -28);
  const highlight = shadeColor(tone, 32);

  const foliageTile = buildFoliageShadowSvg(shadowDeep, shadowMid);
  const lightTile = buildDappleLightSvg(highlight);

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