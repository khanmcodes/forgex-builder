/**
 * Sleeve prints are baked into the garment UV fabric map (material.map) so text
 * and art follow sleeve curvature and pick up lighting/wash.
 *
 * GLB `shirt` mesh (model_R_neck_shirt2.glb):
 * - Single combined mesh; no separate sleeve objects.
 * - Exterior UV footprint ≈ U 0.016–0.208, V 0.023–0.716 (tiny atlas corner).
 * - sleeve-left primary island: U 0.016–0.095, V 0.065–0.259 (avoid front V band)
 * - sleeve-right island: U 0.125–0.208, V 0.071–0.245 (~686 verts)
 * - Left sleeve UV shows gaps along U (split/wrapped island — possible seam);
 *   right sleeve is more continuous in U.
 * - Front/back overlap in UV; only sleeves are UV-baked (decals for other pieces).
 */
import type { PatternPieceId, PrintLayer } from "@/lib/designDocument";
import { uvRectForLayer } from "@/lib/printUvCalibration";
import { createLayerDecalTexture } from "@/lib/layerDecalTexture";

export const SLEEVE_UV_PIECE_IDS = [
  "sleeve-left",
  "sleeve-right",
] as const satisfies readonly PatternPieceId[];

export function isSleeveUvPiece(pieceId: PatternPieceId): boolean {
  return (SLEEVE_UV_PIECE_IDS as readonly string[]).includes(pieceId);
}

export function layersForSleeveUvBake(
  layers: PrintLayer[],
  side: "outside" | "inside",
): PrintLayer[] {
  return layers.filter(
    (layer) =>
      layer.visible &&
      layer.side === side &&
      isSleeveUvPiece(layer.pieceId),
  );
}

/** Stamp one layer into the fabric UV atlas using its calibrated UV rectangle. */
export type SleeveUvMasks = Partial<
  Record<PatternPieceId, HTMLCanvasElement>
>;

export async function stampLayerOnUvFabricMap(
  ctx: CanvasRenderingContext2D,
  layer: PrintLayer,
  modelId: string,
  textureSize: number,
  side: "outside" | "inside",
  pieceMask?: HTMLCanvasElement | null,
) {
  const rect = uvRectForLayer(layer.pieceId, layer.transform, modelId, {
    side,
  });
  if (!rect) return;

  const destX = rect.u0 * textureSize;
  const destY = rect.v0 * textureSize;
  const destW = Math.max(2, (rect.u1 - rect.u0) * textureSize);
  const destH = Math.max(2, (rect.v1 - rect.v0) * textureSize);

  const maxEdge = Math.min(
    2048,
    Math.max(256, Math.ceil(Math.max(destW, destH) * 2)),
  );
  const stamp = await createLayerDecalTexture(layer, maxEdge);
  if (!stamp) return;

  const { rotationDeg, opacity } = layer.transform;

  const drawStamp = (target: CanvasRenderingContext2D) => {
    target.save();
    target.beginPath();
    target.rect(
      rect.clip.u0 * textureSize,
      rect.clip.v0 * textureSize,
      (rect.clip.u1 - rect.clip.u0) * textureSize,
      (rect.clip.v1 - rect.clip.v0) * textureSize,
    );
    target.clip();
    target.globalAlpha = opacity;
    target.globalCompositeOperation = "source-over";
    target.translate(destX + destW / 2, destY + destH / 2);
    target.rotate((rotationDeg * Math.PI) / 180);
    target.translate(-destW / 2, -destH / 2);
    target.drawImage(stamp, 0, 0, destW, destH);
    target.restore();
  };

  if (pieceMask) {
    const scratch = document.createElement("canvas");
    scratch.width = textureSize;
    scratch.height = textureSize;
    const sctx = scratch.getContext("2d");
    if (!sctx) return;
    drawStamp(sctx);
    sctx.globalCompositeOperation = "destination-in";
    sctx.drawImage(pieceMask, 0, 0, textureSize, textureSize);
    ctx.drawImage(scratch, 0, 0);
    return;
  }

  drawStamp(ctx);
}

export async function bakeSleeveLayersOnFabricMap(
  ctx: CanvasRenderingContext2D,
  layers: PrintLayer[],
  modelId: string,
  textureSize: number,
  side: "outside" | "inside",
  masks?: SleeveUvMasks,
) {
  const sleeveLayers = layersForSleeveUvBake(layers, side).sort(
    (a, b) => a.zIndex - b.zIndex,
  );
  for (const layer of sleeveLayers) {
    await stampLayerOnUvFabricMap(
      ctx,
      layer,
      modelId,
      textureSize,
      side,
      masks?.[layer.pieceId],
    );
  }
}