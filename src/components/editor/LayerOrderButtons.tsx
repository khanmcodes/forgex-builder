import { LayerArrowDown, LayerArrowUp } from "lucide-react";
import { sortLayersByZIndex } from "@/lib/designDocument";
import { useEditorDesign } from "./EditorDesignContext";

export function LayerOrderButtons({ id }: { id: string }) {
  const { layers, reorderLayer } = useEditorDesign();
  const stack = sortLayersByZIndex(layers);
  const index = stack.findIndex(layer => layer.id === id);
  if (index < 0) return null;

  return (
    <>
      {[
        { label: "Move layer up", icon: LayerArrowUp, target: stack[index + 1] },
        { label: "Move layer down", icon: LayerArrowDown, target: stack[index - 1] },
      ].map(({ label, icon: Icon, target }) => (
        <button key={label} type="button" aria-label={label} data-tooltip={label}
          disabled={!target} onClick={() => reorderLayer(id, target.id)}
          className="bb-button grid size-8 shrink-0 place-items-center">
          <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
        </button>
      ))}
    </>
  );
}
