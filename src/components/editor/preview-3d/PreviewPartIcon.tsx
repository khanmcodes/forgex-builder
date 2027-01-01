import type { GarmentPreviewView } from "@/lib/garmentPreview";

// Geometry from public/tshirt-*.svg, inlined to inherit theme colors.
const parts = {
  collar: (
    <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M24 8 L16 11 Q14 19 18 28 V56 H46 V28 Q50 19 48 11 L40 8 C40 19 24 19 24 8 Z" fill="var(--base)" />
      <path d="M16 11 L4 23 L11 33 L18 28 Q14 19 16 11 Z" fill="var(--base)" />
      <path d="M48 11 L60 23 L53 33 L46 28 Q50 19 48 11 Z" fill="var(--base)" />
      <path d="M24 8 Q32 5 40 8 C40 19 24 19 24 8 Z M27 8.5 C28 15 36 15 37 8.5 Q32 7 27 8.5 Z" fill="var(--highlight)" fillRule="evenodd" />
    </g>
  ),
  front: (
    <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M24 8 L16 11 Q14 19 18 28 V56 H46 V28 Q50 19 48 11 L40 8 C40 19 24 19 24 8 Z" fill="var(--highlight)"/>
    <path d="M16 11 L4 23 L11 33 L18 28 Q14 19 16 11 Z" fill="var(--base)"/>
    <path d="M48 11 L60 23 L53 33 L46 28 Q50 19 48 11 Z" fill="var(--base)"/>
    <path d="M24 8 Q32 5 40 8" fill="none"/>
    <path d="M27 8.5 C28 15 36 15 37 8.5" fill="none" strokeWidth="1.25"/>
  </g>
  ),
  back: (
    <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M24 8 L16 11 Q14 19 18 28 V56 H46 V28 Q50 19 48 11 L40 8 C38 12 26 12 24 8 Z" fill="var(--highlight)"/>
    <path d="M16 11 L4 23 L11 33 L18 28 Q14 19 16 11 Z" fill="var(--base)"/>
    <path d="M48 11 L60 23 L53 33 L46 28 Q50 19 48 11 Z" fill="var(--base)"/>
    <path d="M24 8 Q32 10 40 8" fill="none"/>
    <path d="M29 15 H35" fill="none" stroke="#fff"/>
  </g>
  ),
  right: (
    <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M24 8 L16 11 Q14 19 18 28 V56 H46 V28 Q50 19 48 11 L40 8 C40 19 24 19 24 8 Z" fill="var(--base)"/>
    <path d="M16 11 L4 23 L11 33 L18 28 Q14 19 16 11 Z" fill="var(--highlight)"/>
    <path d="M48 11 L60 23 L53 33 L46 28 Q50 19 48 11 Z" fill="var(--base)"/>
    <path d="M24 8 Q32 5 40 8" fill="none"/>
    <path d="M27 8.5 C28 15 36 15 37 8.5" fill="none" strokeWidth="1.25"/>
  </g>
  ),
  left: (
    <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M24 8 L16 11 Q14 19 18 28 V56 H46 V28 Q50 19 48 11 L40 8 C40 19 24 19 24 8 Z" fill="var(--base)"/>
    <path d="M16 11 L4 23 L11 33 L18 28 Q14 19 16 11 Z" fill="var(--base)"/>
    <path d="M48 11 L60 23 L53 33 L46 28 Q50 19 48 11 Z" fill="var(--highlight)"/>
    <path d="M24 8 Q32 5 40 8" fill="none"/>
    <path d="M27 8.5 C28 15 36 15 37 8.5" fill="none" strokeWidth="1.25"/>
  </g>
  ),
};

const viewBoxes: Record<GarmentPreviewView, string> = {
  front: "0 0 64 64",
  back: "0 0 64 64",
  right: "1 4 34 34",
  left: "29 4 34 34",
  collar: "18 2 28 28",
};

export function PreviewPartIcon({ view, hoodie }: { view: GarmentPreviewView; hoodie?: boolean }) {
  if (hoodie) {
    const body = view === "front" || view === "back";
    return (
      <svg className="part-icon h-7 w-7" viewBox="0 0 64 64" aria-hidden="true"
        stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" fill="var(--base)">
        <path d="M20 17 11 22 4 53 12 55 20 34Z" fill={view === "right" ? "var(--highlight)" : undefined} />
        <path d="M44 17 53 22 60 53 52 55 44 34Z" fill={view === "left" ? "var(--highlight)" : undefined} />
        <path d="M20 17 32 12 44 17 47 30 46 59H18L17 30Z" fill={body ? "var(--highlight)" : undefined} />
        <path d="M20 17Q17 4 32 4Q47 4 44 17L32 26Z" />
        {view === "back" ? <path d="M32 5V26" /> : <>
          <path d="M23 15Q32 6 41 15L32 24ZM28 23V32M36 23V32M26 39H38L43 51H21Z" fill="none" />
        </>}
        <path d="M18 55H46" />
      </svg>
    );
  }
  return (
    <svg className="part-icon h-7 w-7" viewBox={viewBoxes[view]} aria-hidden="true">
      {parts[view]}
    </svg>
  );
}
