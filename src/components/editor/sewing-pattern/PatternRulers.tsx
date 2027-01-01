"use client";

import { usePatternViewport } from "./PatternViewportContext";
import { MM_PER_CM, rulerIntervalCm, patternSvgMetrics } from "./patternData";
import { useEditorDesign } from "../EditorDesignContext";

export function PatternRulers() {
  const { unit, renderZoomPercent, pan, pxPerCm } = usePatternViewport();
  const scale = renderZoomPercent / 100;
  const { patternPieces } = useEditorDesign();
  const metrics = patternSvgMetrics(patternPieces);
  // Use exact whole-inch intervals instead of rounding 25 cm to an inch label.
  const major = unit === "in" ? 10 : unit === "cm" ? 25 : 250;
  const majorMm = 5 * rulerIntervalCm(unit) * MM_PER_CM;
  const majorStep = majorMm / MM_PER_CM * pxPerCm * scale;
  const horizontalStride = Math.max(1, Math.ceil((unit === "mm" ? 40 : 30) / majorStep));
  const verticalStride = Math.max(1, Math.ceil((unit === "mm" ? 38 : 28) / majorStep));

  const count = Math.ceil(Math.max(metrics.widthMm, metrics.heightMm) / majorMm);
  const ticks = Array.from({ length: count + 1 }, (_, index) => ({
    label: String(index * major),
    px: index * majorStep,
  }));
  const minorTicks = Array.from({ length: count * 5 }, (_, i) => i + 1)
    .filter(i => i % 5 !== 0);

  return (
    <>
      <div className="bb-pattern-ruler pointer-events-none absolute left-0 right-0 top-0 z-10 flex h-6 border-b border-bb-border pl-7">
        <div className="bb-pattern-ruler absolute left-0 top-0 flex h-6 w-7 items-center justify-center border-r border-bb-border text-[10px] leading-none font-medium uppercase text-bb-muted">
          {unit}
        </div>
        <div className="relative h-full flex-1 overflow-hidden">
          {ticks.map(({ label, px }, index) => (
            <RulerTickH
              key={label}
              left={pan.x + px}
              label={index % horizontalStride === 0 ? label : undefined}
              major
            />
          ))}
          {minorTicks.map(i => (
              <RulerTickH
                key={`m-${i}`}
                left={pan.x + i * majorStep / 5}
                major={false}
              />
            ))}
        </div>
      </div>
      <div className="bb-pattern-ruler pointer-events-none absolute bottom-0 left-0 top-6 z-10 w-7 overflow-hidden border-r border-bb-border">
        <div className="relative h-full w-full overflow-hidden">
          {ticks.map(({ label, px }, index) => (
            <RulerTickV
              key={label}
              top={pan.y + px}
              label={index % verticalStride === 0 ? label : undefined}
              major
            />
          ))}
          {minorTicks.map(i => (
              <RulerTickV
                key={`v-${i}`}
                top={pan.y + i * majorStep / 5}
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
