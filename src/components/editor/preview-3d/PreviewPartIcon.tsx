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

export function PreviewPartIcon({ view }: { view: GarmentPreviewView }) {
  return (
    <svg className="part-icon h-7 w-7" viewBox={viewBoxes[view]} aria-hidden="true">
      {parts[view]}
    </svg>
  );
}
