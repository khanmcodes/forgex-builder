import type { PrintLayer } from "@/lib/designDocument";
import { useEditorDesign } from "./EditorDesignContext";

export function canMirrorSleeve(layer: PrintLayer) {
  return layer.type !== "shape" && (layer.pieceId === "sleeve-left" || layer.pieceId === "sleeve-right");
}

export function SleeveMirrorButton({ layer, compact = false }: { layer: PrintLayer; compact?: boolean }) {
  const { syncSleeve } = useEditorDesign();
  if (!canMirrorSleeve(layer)) return null;

  const target = layer.pieceId === "sleeve-left" ? "right" : "left";
  const linked = !!layer.sleeveSyncId;
  const label = linked ? "Unlink mirrored sleeves" : `Mirror to ${target} sleeve`;

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={linked}
      data-tooltip={compact ? label : undefined}
      className={compact
        ? "bb-button grid size-8 shrink-0 place-items-center"
        : "bb-button bb-surface-button flex w-full items-center justify-center gap-2 py-1.5 text-xs"}
      onClick={() => syncSleeve(layer.id)}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width={compact ? 20 : 22} height={compact ? 20 : 22}>
        <path d="M2 10Q7 2 12 2t10 8l-1 11H3Z M3 18.5h18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        <text x="12" y="16" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="800">
          {target === "right" ? "R" : "L"}
        </text>
      </svg>
      {!compact && label}
    </button>
  );
}
