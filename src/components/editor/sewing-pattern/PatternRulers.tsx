"use client";

import { usePatternViewport } from "./PatternViewportContext";

const CM_MAJORS_H = [0, 25, 50, 75, 100, 125];
const CM_MAJORS_V = [0, 25, 50, 75, 100, 125];

const RULER_INSET_LEFT = 28;
const RULER_INSET_TOP = 24;

export function PatternRulers() {
  const { unit, renderZoomPercent, pan, pxPerCm } = usePatternViewport();
  const scale = renderZoomPercent / 100;

  const majorsH = CM_MAJORS_H.map((cm) => ({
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
        <div className="bb-pattern-ruler absolute left-0 top-0 flex h-6 w-7 items-center justify-center border-r border-bb-border text-[9px] font-medium uppercase text-bb-muted-dim">
          {unit}
        </div>
        <div className="relative h-full flex-1 overflow-hidden">
          {majorsH.map(({ cm, label, px }) => (
            <RulerTickH
              key={cm}
              left={pan.x + px + RULER_INSET_LEFT}
              label={label}
              major
            />
          ))}
          {Array.from({ length: 26 }, (_, i) => (i + 1) * 5)
            .filter((cm) => cm % 25 !== 0)
            .map((cm) => (
              <RulerTickH
                key={`m-${cm}`}
                left={pan.x + cm * pxPerCm * scale + RULER_INSET_LEFT}
                major={false}
              />
            ))}
        </div>
      </div>
      <div className="bb-pattern-ruler pointer-events-none absolute bottom-0 left-0 top-6 z-10 w-7 overflow-hidden border-r border-bb-border">
        <div className="relative h-full w-full overflow-hidden">
          {CM_MAJORS_V.map((cm) => {
            const label =
              unit === "mm"
                ? String(cm * 10)
                : unit === "in"
                  ? (cm / 2.54).toFixed(0)
                  : String(cm);
            const top = pan.y + cm * pxPerCm * scale + RULER_INSET_TOP;
            return (
              <RulerTickV key={cm} top={top} label={label} major />
            );
          })}
          {Array.from({ length: 24 }, (_, i) => (i + 1) * 5)
            .filter((cm) => cm % 25 !== 0)
            .map((cm) => (
              <RulerTickV
                key={`v-${cm}`}
                top={pan.y + cm * pxPerCm * scale + RULER_INSET_TOP}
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
        <span className="mb-0.5 text-[9px] tabular-nums text-bb-muted-dim">
          {label}
        </span>
      )}
      <div
        className={
          major
            ? "h-2 w-px bg-bb-muted/45 dark:bg-white/28"
            : "h-1 w-px bg-bb-muted/25 dark:bg-white/14"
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
      className="absolute right-0 flex items-center gap-0.5 pr-0.5"
      style={{ top, transform: "translateY(-50%)" }}
    >
      {major && label !== undefined && (
        <span className="text-[8px] tabular-nums text-bb-muted-dim">{label}</span>
      )}
      <div
        className={
          major
            ? "h-px w-2.5 bg-bb-muted/45 dark:bg-white/28"
            : "h-px w-1 bg-bb-muted/25 dark:bg-white/14"
        }
      />
    </div>
  );
}