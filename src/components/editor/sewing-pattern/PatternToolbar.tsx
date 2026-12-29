"use client";

import { usePatternViewport } from "./PatternViewportContext";

const units = ["mm", "cm", "in"] as const;

export function PatternUnits() {
  const { unit, setUnit } = usePatternViewport();
  return (
    <>
      <div className="bb-pattern-units flex items-center gap-0.5" role="group" aria-label="Measurement units">
        {units.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            aria-pressed={unit === u}
            className="bb-button bb-quiet px-2.5 py-1 text-xs uppercase tracking-wide"
          >
            {u}
          </button>
        ))}
      </div>
      <select
        aria-label="Measurement unit"
        className="bb-pattern-unit-select h-9 rounded-lg bg-bb-surface text-xs font-medium uppercase text-bb-text"
        value={unit}
        onChange={event => setUnit(event.target.value as typeof unit)}
      >
        {units.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </>
  );
}
