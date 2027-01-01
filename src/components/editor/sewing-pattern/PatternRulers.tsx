"use client";

import { usePatternViewport } from "./PatternViewportContext";

const CM_MAJORS = [0, 25, 50, 75, 100, 125];

export function PatternRulers() {
  const { unit, renderZoomPercent, pan, pxPerCm } = usePatternViewport();
  const scale = renderZoomPercent / 100;
  const majorStep = 25 * pxPerCm * scale;
  const horizontalStride = Math.max(1, Math.ceil((unit === "mm" ? 40 : 30) / majorStep));
  const verticalStride = Math.max(1, Math.ceil((unit === "mm" ? 38 : 28) / majorStep));

  const ticks = CM_MAJORS.map((cm) => ({
    cm,
    label:
      unit === "mm"
        ? String(cm * 10)
        : unit === "in"
          ? (cm / 2.54).toFixed(0)
          : String(cm),
    px: cm * pxPerCm * scale,
  }));

  return (
    <>
      <div className="bb-pattern-ruler pointer-events-none absolute left-0 right-0 top-0 z-10 flex h-6 border-b border-bb-border pl-7">
        <div className="bb-pattern-ruler absolute left-0 top-0 flex h-6 w-7 items-center justify-center border-r border-bb-border text-[10px] leading-none font-medium uppercase text-bb-muted">
          {unit}
        </div>
        <div className="relative h-full flex-1 overflow-hidden">
          {ticks.map(({ cm, label, px }, index) => (
            <RulerTickH
              key={cm}
              left={pan.x + px}
              label={index % horizontalStride === 0 ? label : undefined}
              major
            />
          ))}
          {Array.from({ length: 26 }, (_, i) => (i + 1) * 5)
            .filter((cm) => cm % 25 !== 0)
            .map((cm) => (
              <RulerTickH
                key={`m-${cm}`}
                left={pan.x + cm * pxPerCm * scale}
                major={false}
              />
            ))}
        </div>
      </div>
      <div className="bb-pattern-ruler pointer-events-none absolute bottom-0 left-0 top-6 z-10 w-7 overflow-hidden border-r border-bb-border">
        <div className="relative h-full w-full overflow-hidden">
          {ticks.map(({ cm, label, px }, index) => (
            <RulerTickV
              key={cm}
              top={pan.y + px}
              label={index % verticalStride === 0 ? label : undefined}
              major
            />
          ))}
          {Array.from({ length: 24 }, (_, i) => (i + 1) * 5)
            .filter((cm) => cm % 25 !== 0)
            .map((cm) => (
              <RulerTickV
                key={`v-${cm}`}
                top={pan.y + cm * pxPerCm * scale}
                major={false}
              />
            ))}
        </div>
      </div>
    </>
  );
}

function RulerTickH({
  left,
  label,
  major,
}: {
  left: number;
  label?: string;
  major: boolean;
}) {
  return (
    <div
      className="absolute bottom-0 flex flex-col items-center"
      style={{ left, transform: "translateX(-50%)" }}
    >
      {major && label !== undefined && (
        <span className="mb-1 text-[10px] leading-none tabular-nums text-bb-muted">
          {label}
        </span>
      )}
      <div
        className={
          major
            ? "h-1.5 w-px bg-bb-muted/45 dark:bg-white/28"
            : "h-[3px] w-px bg-bb-muted/25 dark:bg-white/14"
        }
      />
    </div>
  );
}

function RulerTickV({
  top,
  label,
  major,
}: {
  top: number;
  label?: string;
  major: boolean;
}) {
  return (
    <div
      className="absolute right-0 flex items-center gap-1 pr-px"
      style={{ top, transform: "translateY(-50%)" }}
    >
      {major && label !== undefined && (
        <span className="text-[10px] leading-none tabular-nums text-bb-muted [writing-mode:vertical-rl] rotate-180">{label}</span>
      )}
      <div
        className={
          major
            ? "h-px w-1.5 bg-bb-muted/45 dark:bg-white/28"
            : "h-px w-[3px] bg-bb-muted/25 dark:bg-white/14"
        }
      />
    </div>
  );
}
