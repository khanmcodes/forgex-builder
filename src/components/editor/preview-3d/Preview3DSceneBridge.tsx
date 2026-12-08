"use client";

import { useEditorDesign } from "../EditorDesignContext";
import { Preview3DScene, type Preview3DSceneProps } from "./Preview3DScene";

type Props = Omit<
  Preview3DSceneProps,
  "layers" | "modelId" | "patternSide"
> & {
  selectedModelId: string;
};

export function Preview3DSceneBridge({
  selectedModelId,
  ...props
}: Props) {
  const { layers, patternSide } = useEditorDesign();
  return (
    <Preview3DScene
      {...props}
      layers={layers}
      patternSide={patternSide}
      modelId={selectedModelId}
    />
  );
}