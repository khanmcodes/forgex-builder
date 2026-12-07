#!/usr/bin/env python3
"""Regenerate patternData.ts + patternReferencePaths.ts from BlankBuilder model.bin."""

from __future__ import annotations

import gzip
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BIN = ROOT / "scripts" / "tee-t12-model.bin"
OUT_DATA = ROOT / "src/components/editor/sewing-pattern/patternData.ts"
OUT_PATHS = ROOT / "src/components/editor/sewing-pattern/patternReferencePaths.ts"
MARGIN_CM = 1.5

ID_MAP = {
    "neckF": "neck-front",
    "neckB": "neck-back",
    "sleeveR": "sleeve-right",
    "sleeveL": "sleeve-left",
    "front": "front",
    "back": "back",
}

CONST_MAP = {
    "neck-front": "PATTERN_NECK_FRONT_NORM",
    "neck-back": "PATTERN_NECK_BACK_NORM",
    "sleeve-right": "PATTERN_SLEEVE_RIGHT_NORM",
    "sleeve-left": "PATTERN_SLEEVE_LEFT_NORM",
    "front": "PATTERN_FRONT_NORM",
    "back": "PATTERN_BACK_NORM",
}

EPSILON = {
    "neck-front": 0.6,
    "neck-back": 0.6,
    "sleeve-right": 1.2,
    "sleeve-left": 1.2,
    "front": 1.8,
    "back": 1.8,
}


def douglas_peucker(points: list[tuple[float, float]], epsilon: float):
    if len(points) <= 2:
        return points
    start, end = points[0], points[-1]
    max_dist, index = 0.0, 0
    for i in range(1, len(points) - 1):
        p = points[i]
        dx, dy = end[0] - start[0], end[1] - start[1]
        if dx == 0 and dy == 0:
            dist = math.hypot(p[0] - start[0], p[1] - start[1])
        else:
            t = max(
                0,
                min(
                    1,
                    ((p[0] - start[0]) * dx + (p[1] - start[1]) * dy)
                    / (dx * dx + dy * dy),
                ),
            )
            proj = (start[0] + t * dx, start[1] + t * dy)
            dist = math.hypot(p[0] - proj[0], p[1] - proj[1])
        if dist > max_dist:
            max_dist, index = dist, i
    if max_dist > epsilon:
        left = douglas_peucker(points[: index + 1], epsilon)
        right = douglas_peucker(points[index:], epsilon)
        return left[:-1] + right
    return [start, end]


def classic_layout(sA: dict, sV: dict, px_per_cm: float) -> dict[str, list[float]]:
    def width(pid: str) -> float:
        return sV[pid][2] - sV[pid][0]

    def height(pid: str) -> float:
        return sV[pid][3] - sV[pid][1]

    overlap = (
        sV["front"][0] - sV["back"][2]
        if sV["front"][0] > sV["back"][2]
        else sV["back"][0] - sV["front"][2]
    )
    sk = max(overlap, 3 * px_per_cm)
    sr = max(2 * px_per_cm, min(sk, 4 * px_per_cm))

    layout: dict[str, list[float]] = {}
    row = [x for x in ["sleeveR", "panelR", "front", "panelL", "back", "sleeveL"] if x in sA]

    def present(items: list[str]) -> list[str]:
        return [x for x in items if x in sA]

    def groups(g: list[list[str]]) -> list[list[str]]:
        return [present(row) for row in g if present(row)]

    above = {
        "front": groups([["neckF"], ["neckFR", "neckFL"]]),
        "back": groups([["neckB"], ["collar"], ["hoodR", "hoodL"]]),
    }
    below = {
        "front": groups([["pocket"], ["placket", "buttons"], ["hemF"], ["hemRibF"]]),
        "back": groups([["hemB"], ["hemRibB"]]),
        "sleeveR": groups([["cuffR"], ["cuffRibR"]]),
        "sleeveL": groups([["cuffL"], ["cuffRibL"]]),
    }

    def row_width(ids: list[str]) -> float:
        return sum(width(x) for x in ids) + sr * (len(ids) - 1)

    def stack_height(ids: list[str]) -> float:
        return max(height(x) for x in ids)

    def stack_depth(stacks: list[list[str]]) -> float:
        return sum(stack_height(s) + sr for s in stacks)

    label_h = height("label") + sr if "label" in sA else 0
    top_row_y = max(label_h, *(stack_depth(v) for v in above.values()))

    x = 0.0
    for pid in row:
        layout[pid] = [
            x,
            top_row_y + height("front") - height(pid) if pid.startswith("panel") else top_row_y,
        ]
        x += width(pid) + sk

    def place_row(ids: list[str], center_x: float, y: float) -> None:
        cursor = center_x - row_width(ids) / 2
        for piece_id in ids:
            layout[piece_id] = [cursor, y]
            cursor += width(piece_id) + sr

    for body in above:
        y = top_row_y
        for stack in above[body]:
            y -= sr + stack_height(stack)
            place_row(stack, layout[body][0] + width(body) / 2, y)

    max_y = 0.0
    for pid in below:
        if pid not in layout:
            continue
        y = layout[pid][1] + height(pid)
        for stack in below[pid]:
            y += sr
            place_row(stack, layout[pid][0] + width(pid) / 2, y)
            y += stack_height(stack)
        max_y = max(max_y, y)

    if "label" in sA and "label" not in layout:
        layout["label"] = [
            (layout["front"][0] + width("front") + layout["back"][0]) / 2 - width("label") / 2,
            top_row_y - sr - height("label"),
        ]

    max_y = max(max_y, layout["back"][1] + height("back"), layout["front"][1] + height("front"))

    for pid in sA:
        if pid not in layout:
            max_y += sr
            layout[pid] = [layout["back"][0], max_y]
            max_y += height(pid)

    return layout


def main() -> int:
    if not BIN.is_file():
        print(f"Missing {BIN}", file=sys.stderr)
        return 1

    raw = BIN.read_bytes()
    data = gzip.decompress(raw)
    header = int.from_bytes(data[0:4], "little")
    meta = json.loads(data[4 : 4 + header].decode("utf-8"))
    px_per_cm = float(meta["pxPerCm"])
    by_id = {p["id"]: p for p in meta["pieces"]}
    bbox = {}
    for pid, piece in by_id.items():
        xs = [pt[0] for pt in piece["pts"]]
        ys = [pt[1] for pt in piece["pts"]]
        bbox[pid] = [min(xs), min(ys), max(xs), max(ys)]

    layout = classic_layout(by_id, bbox, px_per_cm)

    path_lines = [
        "/** Derived from BlankBuilder tee-t12 classic layout (model.bin piece outlines). */",
    ]
    piece_blocks: list[str] = []

    labels = {
        "neck-front": "Neck rib · front",
        "neck-back": "Neck rib · back",
        "sleeve-right": "Right sleeve",
        "sleeve-left": "Left sleeve",
        "front": "Front",
        "back": "Back",
    }
    kinds = {
        "neck-front": "rib",
        "neck-back": "rib",
        "sleeve-right": "sleeve",
        "sleeve-left": "sleeve",
        "front": "body",
        "back": "body",
    }

    for bb_id, forge_id in ID_MAP.items():
        piece = by_id[bb_id]
        lx, ly = layout[bb_id]
        w_px = bbox[bb_id][2] - bbox[bb_id][0]
        h_px = bbox[bb_id][3] - bbox[bb_id][1]
        minx, miny = bbox[bb_id][0], bbox[bb_id][1]
        local = [(x - minx, y - miny) for x, y in piece["pts"]]
        simplified = douglas_peucker(local, EPSILON[forge_id])
        if simplified[0] != simplified[-1]:
            simplified.append(simplified[0])
        segments = []
        for i, (x, y) in enumerate(simplified):
            cmd = "M" if i == 0 else "L"
            segments.append(f"{cmd}{x / w_px:.6f} {y / h_px:.6f}")
        segments.append("Z")
        norm = " ".join(segments)
        path_lines.append(f'export const {CONST_MAP[forge_id]} =')
        path_lines.append(f'  "{norm}";')

        extra = ""
        if forge_id == "sleeve-left":
            extra = "\n    mirror: true,\n    showLogo: true,"
        piece_blocks.append(
            f"""  {{
    id: "{forge_id}",
    xCm: {lx / px_per_cm + MARGIN_CM:.2f},
    yCm: {ly / px_per_cm + MARGIN_CM:.2f},
    widthCm: {w_px / px_per_cm:.2f},
    heightCm: {h_px / px_per_cm:.2f},
    label: "{labels[forge_id]}",
    cut: 1,
    kind: "{kinds[forge_id]}",{extra}
  }},"""
        )

    path_lines.append(
        """
export function mapNormalizedPatternPath(
  normalizedPath: string,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  return normalizedPath.replace(
    /([ML])([\\d.]+)\\s+([\\d.]+)/g,
    (_match, cmd: string, nx: string, ny: string) => {
      const px = x + Number(nx) * w;
      const py = y + Number(ny) * h;
      return `${cmd}${px.toFixed(2)} ${py.toFixed(2)}`;
    },
  );
}
"""
    )
    OUT_PATHS.write_text("\n".join(path_lines) + "\n", encoding="utf-8")

    tail = OUT_DATA.read_text(encoding="utf-8")
    tail_idx = tail.find("export function formatPieceSize")
    if tail_idx < 0:
        print("Could not find formatPieceSize in patternData.ts", file=sys.stderr)
        return 1

    head = """export type PatternUnit = "mm" | "cm" | "in";

export type PatternPieceData = {
  id: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  label: string;
  cut: number;
  kind: "rib" | "sleeve" | "body";
  artwork?: boolean;
  mirror?: boolean;
  showLogo?: boolean;
};

/** Layout and dimensions from BlankBuilder tee-t12 classic sheet (cm). */
export const PATTERN_PIECES: PatternPieceData[] = [
"""
    OUT_DATA.write_text(
        head
        + "\n".join(piece_blocks)
        + "\n];\n\nexport const PX_PER_CM = 9;\nexport const MM_PER_CM = 10;\n\n"
        + tail[tail_idx:],
        encoding="utf-8",
    )
    print(f"Wrote {OUT_PATHS.name} and {OUT_DATA.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())