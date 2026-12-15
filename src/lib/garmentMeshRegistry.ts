import * as THREE from "three";
import type { PatternPieceId } from "@/lib/designDocument";
import { PIECE_COLOR_IDS } from "@/lib/pieceColors";

/** glTF / Blender object names expected for each configurator piece (first match wins). */
export const PIECE_MESH_NAME_RULES: ReadonlyArray<{
  pieceId: PatternPieceId;
  /** Tested against normalized node name (lowercase, alphanumeric only). */
  patterns: RegExp[];
}> = [
  {
    pieceId: "front",
    patterns: [/^front$/, /^frontpanel$/, /^frontbody$/, /^chest$/],
  },
  {
    pieceId: "back",
    patterns: [/^back$/, /^backpanel$/, /^backbody$/],
  },
  {
    pieceId: "sleeve-left",
    patterns: [
      /^sleeveleft$/,
      /^leftsleeve$/,
      /^lsleeve$/,
      /^sleevl$/,
      /^armsleeveleft$/,
    ],
  },
  {
    pieceId: "sleeve-right",
    patterns: [
      /^sleeveright$/,
      /^rightsleeve$/,
      /^rsleeve$/,
      /^sleever$/,
      /^armsleeveright$/,
    ],
  },
  {
    pieceId: "neck-rib",
    patterns: [
      /^neckrib$/,
      /^neckband$/,
      /^collarrib$/,
      /^collarband$/,
      /^ribneck$/,
    ],
  },
];

export type GarmentMeshRecord = {
  mesh: THREE.Mesh;
  name: string;
  parentName: string;
  type: string;
  materialNames: string[];
  materialUuids: string[];
  materialGroupCount: number;
  groups: Array<{ start: number; count: number; materialIndex: number }>;
  vertexCount: number;
  triangleCount: number;
  boundingBoxSize: { x: number; y: number; z: number };
  /** Resolved configurator piece, if any. */
  pieceId: PatternPieceId | null;
};

export type GarmentMeshAudit = {
  meshes: GarmentMeshRecord[];
  /** pieceId -> mesh names (one mesh per piece when model is split correctly). */
  pieceToMeshNames: Record<PatternPieceId, string[]>;
  sharedMaterialGroups: Array<{
    materialUuid: string;
    materialName: string;
    meshNames: string[];
  }>;
  structuralIssues: string[];
  hasAllPieceMeshes: boolean;
  usesCombinedShirtMesh: boolean;
};

function normalizeMeshName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * Resolve which configurator piece a mesh belongs to from object name or exporter metadata only.
 * Returns null for shells like `shirt`, `garment`, or `interior` (handled separately).
 */
export function resolveMeshPieceId(mesh: THREE.Object3D): PatternPieceId | null {
  const fromUserData = mesh.userData?.patternPieceId ?? mesh.userData?.garmentPiece;
  if (
    typeof fromUserData === "string" &&
    (PIECE_COLOR_IDS as string[]).includes(fromUserData)
  ) {
    return fromUserData as PatternPieceId;
  }

  const normalized = normalizeMeshName(mesh.name);
  if (!normalized) return null;
  if (
    normalized === "shirt" ||
    normalized === "garment" ||
    normalized === "body" ||
    normalized === "exterior" ||
    normalized === "interior" ||
    normalized === "inside" ||
    normalized === "lining"
  ) {
    return null;
  }

  for (const rule of PIECE_MESH_NAME_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return rule.pieceId;
    }
  }

  // Loose contains rules for exporter naming like `Left_Sleeve_geo`
  const loose = mesh.name.toLowerCase();
  if (loose.includes("neck") && (loose.includes("rib") || loose.includes("band"))) {
    return "neck-rib";
  }
  if (loose.includes("sleeve") && loose.includes("left")) return "sleeve-left";
  if (loose.includes("sleeve") && loose.includes("right")) return "sleeve-right";
  if (/\bfront\b/.test(loose)) return "front";
  if (/\bback\b/.test(loose)) return "back";

  return null;
}

/** Clone materials so tinting one mesh never affects another. */
export function detachMeshMaterials(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (Array.isArray(object.material)) {
      object.material = object.material.map((material) => material.clone());
      return;
    }
    if (object.material) {
      object.material = object.material.clone();
    }
  });
}

export function auditGarmentMeshes(root: THREE.Object3D): GarmentMeshAudit {
  const meshes: GarmentMeshRecord[] = [];
  const materialUsers = new Map<
    string,
    { name: string; meshes: string[] }
  >();
  const pieceToMeshNames = Object.fromEntries(
    PIECE_COLOR_IDS.map((id) => [id, [] as string[]]),
  ) as Record<PatternPieceId, string[]>;

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;

    const geometry = object.geometry;
    const position = geometry.attributes.position;
    const index = geometry.index;
    const triangleCount = index
      ? Math.floor(index.count / 3)
      : position
        ? Math.floor(position.count / 3)
        : 0;

    geometry.computeBoundingBox();
    const bb = geometry.boundingBox;
    const boundingBoxSize = bb
      ? {
          x: bb.max.x - bb.min.x,
          y: bb.max.y - bb.min.y,
          z: bb.max.z - bb.min.z,
        }
      : { x: 0, y: 0, z: 0 };

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    const materialNames = materials.map((m) => m?.name ?? "(unnamed)");
    const materialUuids = materials.map((m) => m?.uuid ?? "none");

    for (const material of materials) {
      if (!material) continue;
      const entry = materialUsers.get(material.uuid) ?? {
        name: material.name,
        meshes: [] as string[],
      };
      if (!entry.meshes.includes(object.name)) entry.meshes.push(object.name);
      materialUsers.set(material.uuid, entry);
    }

    type GeoGroup = { start: number; count: number; materialIndex: number };
    const groups: GeoGroup[] = geometry.groups?.length
      ? geometry.groups
      : [{ start: 0, count: index?.count ?? position?.count ?? 0, materialIndex: 0 }];

    const pieceId = resolveMeshPieceId(object);
    if (pieceId) pieceToMeshNames[pieceId].push(object.name);

    meshes.push({
      mesh: object,
      name: object.name,
      parentName: object.parent?.name ?? "(root)",
      type: object.type,
      materialNames,
      materialUuids,
      materialGroupCount: groups.length,
      groups: groups.map((g) => ({
        start: g.start,
        count: g.count,
        materialIndex: g.materialIndex,
      })),
      vertexCount: position?.count ?? 0,
      triangleCount,
      boundingBoxSize,
      pieceId,
    });
  });

  const structuralIssues: string[] = [];
  const sharedMaterialGroups = [...materialUsers.entries()]
    .filter(([, v]) => v.meshes.length > 1)
    .map(([materialUuid, v]) => ({
      materialUuid,
      materialName: v.name,
      meshNames: v.meshes,
    }));

  if (sharedMaterialGroups.length > 0) {
    structuralIssues.push(
      `Shared material instance across meshes: ${sharedMaterialGroups
        .map((g) => `${g.materialName || g.materialUuid} → [${g.meshNames.join(", ")}]`)
        .join("; ")}`,
    );
  }

  const usesCombinedShirtMesh = meshes.some(
    (m) => normalizeMeshName(m.name) === "shirt",
  );

  for (const pieceId of PIECE_COLOR_IDS) {
    const names = pieceToMeshNames[pieceId];
    if (names.length === 0) {
      structuralIssues.push(`No mesh mapped to configurator piece "${pieceId}".`);
    } else if (names.length > 1) {
      structuralIssues.push(
        `Multiple meshes mapped to "${pieceId}": ${names.join(", ")}.`,
      );
    }
  }

  if (usesCombinedShirtMesh) {
    structuralIssues.push(
      'Combined mesh "shirt" contains multiple pattern pieces in one geometry; per-part 3D colour requires separate meshes per piece.',
    );
  }

  const hasAllPieceMeshes = PIECE_COLOR_IDS.every(
    (id) => pieceToMeshNames[id].length === 1,
  );

  return {
    meshes,
    pieceToMeshNames,
    sharedMaterialGroups,
    structuralIssues,
    hasAllPieceMeshes,
    usesCombinedShirtMesh,
  };
}

export function garmentHasDedicatedPieceMeshes(
  audit: GarmentMeshAudit,
): boolean {
  return audit.hasAllPieceMeshes && !audit.usesCombinedShirtMesh;
}