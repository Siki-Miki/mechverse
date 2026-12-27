import type { ResolvedDistributedLoad } from "../engine/distributedLoads";
import type { EquilibriumResult, ResolvedSupport } from "../engine/equilibrium";
import type { ForceInput, StaticsResult } from "../engine/statics";
import {
  formatForceAuto,
  formatMomentAuto,
  formatNumber,
  formatReactionForce,
  trimTrailingZeros,
} from "../lib/format";
import { SUPPORT_COLOR, distributedColorAt, forceColorAt } from "../lib/palette";
import {
  arrowGeometry,
  momentArcGeometry,
  worldToScreen,
  type ArrowGeometry,
  type CanvasSize,
  type CanvasView,
  type Point,
} from "./canvasMath";
import { distributedLoadGeometry } from "./distributedLoadGeometry";
import { MOMENT_ARC_RADIUS } from "./ResultantMarker";
import {
  reactionForceGeometry,
  reactionMomentArcGeometry,
  supportGeometry,
} from "./SupportLayer";

export type LabelKind =
  | "force"
  | "reaction"
  | "reaction-moment"
  | "resultant"
  | "resultant-moment"
  | "support"
  | "distributed"
  | "grid";

export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelPlacement {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
}

export interface LabelRequest {
  id: string;
  kind: LabelKind;
  priority: number;
  selected?: boolean;
  name: string;
  detail?: string;
  nameClass: string;
  detailClass?: string;
  fontSize: number;
  detailFontSize?: number;
  detailBold?: boolean;
  lineHeight: number;
  /** Geometry point the label belongs to; leaders point back here. */
  anchor: Point;
  preferred: readonly LabelPlacement[];
  cssVars?: Readonly<Record<string, string>>;
  /** Extra class on the label group to preserve legacy ancestor selectors. */
  groupClass?: string;
  /** Distance from the preferred placement that still counts as undisplaced. */
  leaderOffset?: number;
}

export interface PlacedLabel {
  id: string;
  kind: LabelKind;
  priority: number;
  selected: boolean;
  box: LabelBox;
  anchor: Point;
  placement: LabelPlacement;
  displaced: boolean;
  leader: { from: Point; to: Point } | null;
  request: LabelRequest;
}

export const LABEL_SAFE_PADDING = 8;

const CANDIDATE_OFFSETS = [14, 28, 44, 62, 82] as const;
const CANDIDATE_DIRECTIONS: readonly Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];

/** Deterministic conservative text width estimate from character classes. */
export function measureTextWidth(text: string, fontSize: number, bold = false): number {
  let width = 0;
  for (const character of text) {
    if (character === " ") width += 0.32;
    else if ("ilI|!.,:;'`".includes(character)) width += 0.3;
    else if ("mwMW@%&".includes(character)) width += 0.86;
    else if (character >= "A" && character <= "Z") width += 0.68;
    else if (character >= "0" && character <= "9") width += 0.6;
    else if ("−∠°·—".includes(character)) width += 0.6;
    else if (character.charCodeAt(0) > 127) width += 0.7;
    else width += 0.55;
  }
  return width * fontSize * (bold ? 1.06 : 1);
}

/**
 * Horizontal chrome around the status chip text: 10px inline padding, 1px
 * border, 6px dot and 7px gap, matching `.ml-canvas-chip` in styles.css.
 */
const CHIP_CHROME_X = 35;

/**
 * Headroom on top of the bold text metric so the modeled chip obstacle always
 * covers the rendered chip (dot, gap, padding, border, letter-spacing and
 * sub-pixel rounding).
 *
 * Calibrated against live DOM measurements in Edge at 1440×900 and
 * 360/375/390px for all 11 presets:
 * - EN 12px/600 chips: 321.25 (simply-supported / cantilever-fixed /
 *   inclined-roller), 352.83 (unstable-rollers), 357.02 (indeterminate-beam),
 *   297.16 (unstable-unsolvable), 183.78 (equilibrium), 155.2 (cantilever),
 *   141.88 (three-force / concurrent), 138.36 (couple).
 * - AR 13px/600 chips: 344.94 (unstable-rollers), 339.95 (indeterminate-beam),
 *   241.06 (determinate), 321.38 (unstable-unsolvable).
 * Every rendered chip was exactly rendered text + 35px chrome, and the bold
 * `measureTextWidth` text estimate already runs wider than the rendered UI
 * font, so the multiplier below is pure safety margin.
 */
const CHIP_TEXT_HEADROOM = 1.04;

/** Overlay chrome rectangles (status chip and coordinate readout) that labels must avoid. */
export function overlayObstacleBoxes(
  size: CanvasSize,
  statusText: string,
  isRtl: boolean,
): LabelBox[] {
  if (size.width <= 0 || size.height <= 0) return [];
  const inset = 11;
  // Arabic raises the overlay type to 13px; size the obstacles to cover it.
  const fontSize = isRtl ? 13 : 12;
  const chipHeight = isRtl ? 34 : 32;
  const coordsHeight = isRtl ? 32 : 30;
  const maxOverlayWidth = Math.max(0, size.width - inset * 2);
  const chipTextWidth = measureTextWidth(statusText, fontSize, true) * CHIP_TEXT_HEADROOM;
  const chipWidth = Math.min(maxOverlayWidth, Math.ceil(chipTextWidth + CHIP_CHROME_X));
  const coordsWidth = Math.min(maxOverlayWidth, 196);
  return [
    {
      x: isRtl ? size.width - inset - chipWidth : inset,
      y: inset,
      width: chipWidth,
      height: chipHeight,
    },
    {
      x: isRtl ? inset : size.width - inset - coordsWidth,
      y: size.height - inset - coordsHeight,
      width: coordsWidth,
      height: coordsHeight,
    },
  ];
}

/** Priority order: selected force/support/distributed, forces, reactions, resultant, moment arc, supports, distributed, grid. */
export function labelPriority(kind: LabelKind, selected = false): number {
  if (selected && (kind === "force" || kind === "support" || kind === "distributed")) {
    return 0;
  }
  switch (kind) {
    case "force":
      return 1;
    case "reaction":
    case "reaction-moment":
      return 2;
    case "resultant":
      return 3;
    case "resultant-moment":
      return 4;
    case "support":
      return 5;
    case "distributed":
      return 6;
    case "grid":
      return 7;
  }
}

interface MeasuredLabel {
  width: number;
  height: number;
  ascent: number;
}

function measureRequest(request: LabelRequest): MeasuredLabel {
  const detailFontSize = request.detail ? (request.detailFontSize ?? request.fontSize) : request.fontSize;
  const nameWidth = measureTextWidth(request.name, request.fontSize, true);
  const detailWidth = request.detail
    ? measureTextWidth(request.detail, detailFontSize, request.detailBold ?? false)
    : 0;
  const width = Math.max(nameWidth, detailWidth) + 2;
  const ascent = request.fontSize * 1.1;
  const descent = detailFontSize * 0.3;
  const lineCount = request.detail ? 2 : 1;
  const height = (lineCount - 1) * request.lineHeight + ascent + descent;
  return { width, height, ascent };
}

function boxForPlacement(
  placement: LabelPlacement,
  measured: MeasuredLabel,
): LabelBox {
  const left =
    placement.anchor === "start"
      ? placement.x
      : placement.anchor === "middle"
        ? placement.x - measured.width / 2
        : placement.x - measured.width;
  return {
    x: left,
    y: placement.y - measured.ascent,
    width: measured.width,
    height: measured.height,
  };
}

function placementForBox(
  box: LabelBox,
  anchor: LabelPlacement["anchor"],
  ascent: number,
): LabelPlacement {
  const x =
    anchor === "start" ? box.x : anchor === "middle" ? box.x + box.width / 2 : box.x + box.width;
  return { x, y: box.y + ascent, anchor };
}

function boxForDirection(
  anchor: Point,
  direction: Point,
  offset: number,
  measured: MeasuredLabel,
): LabelBox {
  const x =
    direction.x > 0
      ? anchor.x + offset
      : direction.x < 0
        ? anchor.x - offset - measured.width
        : anchor.x - measured.width / 2;
  const y =
    direction.y > 0
      ? anchor.y + offset
      : direction.y < 0
        ? anchor.y - offset - measured.height
        : anchor.y - measured.height / 2;
  return { x, y, width: measured.width, height: measured.height };
}

interface Candidate {
  box: LabelBox;
  placement: LabelPlacement;
}

function buildCandidates(request: LabelRequest, measured: MeasuredLabel): Candidate[] {
  const candidates: Candidate[] = [];
  const add = (box: LabelBox, placement: LabelPlacement) => {
    const duplicate = candidates.some(
      (candidate) =>
        Math.abs(candidate.box.x - box.x) < 0.01 &&
        Math.abs(candidate.box.y - box.y) < 0.01 &&
        Math.abs(candidate.box.width - box.width) < 0.01 &&
        Math.abs(candidate.box.height - box.height) < 0.01,
    );
    if (!duplicate) candidates.push({ box, placement });
  };

  for (const preferred of request.preferred) {
    add(boxForPlacement(preferred, measured), preferred);
  }

  for (const offset of CANDIDATE_OFFSETS) {
    for (const direction of CANDIDATE_DIRECTIONS) {
      const box = boxForDirection(request.anchor, direction, offset, measured);
      add(box, placementForBox(box, "start", measured.ascent));
    }
  }

  return candidates;
}

/** Box intersection test with a small tolerance so near-touching labels never graze. */
export function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  const tolerance = 0.5;
  return (
    a.x - tolerance < b.x + b.width &&
    a.x + a.width + tolerance > b.x &&
    a.y - tolerance < b.y + b.height &&
    a.y + a.height + tolerance > b.y
  );
}

function overlapArea(a: LabelBox, b: LabelBox): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

function isInsideSafeBounds(box: LabelBox, size: CanvasSize): boolean {
  return (
    box.x >= LABEL_SAFE_PADDING &&
    box.y >= LABEL_SAFE_PADDING &&
    box.x + box.width <= size.width - LABEL_SAFE_PADDING &&
    box.y + box.height <= size.height - LABEL_SAFE_PADDING
  );
}

function outOfBoundsArea(box: LabelBox, size: CanvasSize): number {
  const minX = LABEL_SAFE_PADDING;
  const minY = LABEL_SAFE_PADDING;
  const maxX = Math.max(minX, size.width - LABEL_SAFE_PADDING);
  const maxY = Math.max(minY, size.height - LABEL_SAFE_PADDING);
  const safeWidth = Math.max(0, Math.min(box.x + box.width, maxX) - Math.max(box.x, minX));
  const safeHeight = Math.max(0, Math.min(box.y + box.height, maxY) - Math.max(box.y, minY));
  return Math.max(0, box.width * box.height - safeWidth * safeHeight);
}

function distancePointToBox(point: Point, box: LabelBox): number {
  const dx =
    point.x < box.x ? box.x - point.x : point.x > box.x + box.width ? point.x - (box.x + box.width) : 0;
  const dy =
    point.y < box.y ? box.y - point.y : point.y > box.y + box.height ? point.y - (box.y + box.height) : 0;
  return Math.hypot(dx, dy);
}

function nearestPointOnBox(box: LabelBox, point: Point): Point {
  return {
    x: Math.min(Math.max(point.x, box.x), box.x + box.width),
    y: Math.min(Math.max(point.y, box.y), box.y + box.height),
  };
}

function clampBoxCoordinate(value: number, extent: number, canvasExtent: number): number {
  const min = LABEL_SAFE_PADDING;
  const max = Math.max(min, canvasExtent - LABEL_SAFE_PADDING - extent);
  return Math.min(Math.max(value, min), max);
}

function candidatePenalty(
  candidate: Candidate,
  placedBoxes: readonly LabelBox[],
  obstacles: readonly LabelBox[],
  anchor: Point,
  size: CanvasSize,
): number {
  let overlap = 0;
  for (const other of placedBoxes) overlap += overlapArea(candidate.box, other);
  for (const other of obstacles) overlap += overlapArea(candidate.box, other);
  const outOfBounds = outOfBoundsArea(candidate.box, size);
  const distance = distancePointToBox(anchor, candidate.box);
  return overlap + outOfBounds + distance * 2;
}

function candidateIsValid(
  box: LabelBox,
  placedBoxes: readonly LabelBox[],
  obstacles: readonly LabelBox[],
  size: CanvasSize,
): boolean {
  if (!isInsideSafeBounds(box, size)) return false;
  for (const other of placedBoxes) {
    if (boxesOverlap(box, other)) return false;
  }
  for (const other of obstacles) {
    if (boxesOverlap(box, other)) return false;
  }
  return true;
}

/**
 * Single-pass, deterministic label placement. Higher-priority labels choose
 * first, then lower-priority labels avoid placed boxes and fixed obstacles.
 */
export function layoutLabels(
  requests: readonly LabelRequest[],
  size: CanvasSize,
  obstacles: readonly LabelBox[] = [],
): PlacedLabel[] {
  const indexed = requests
    .map((request, index) => ({ request, index }))
    .sort((a, b) => a.request.priority - b.request.priority || a.index - b.index);

  const placedBoxes: LabelBox[] = [];
  const placed: PlacedLabel[] = [];

  for (const { request } of indexed) {
    const measured = measureRequest(request);
    const candidates = buildCandidates(request, measured);
    if (candidates.length === 0) continue;

    let chosenIndex = -1;
    for (let index = 0; index < candidates.length; index += 1) {
      if (candidateIsValid(candidates[index].box, placedBoxes, obstacles, size)) {
        chosenIndex = index;
        break;
      }
    }

    if (chosenIndex === -1) {
      let bestPenalty = Number.POSITIVE_INFINITY;
      for (let index = 0; index < candidates.length; index += 1) {
        const penalty = candidatePenalty(
          candidates[index],
          placedBoxes,
          obstacles,
          request.anchor,
          size,
        );
        if (penalty < bestPenalty - 1e-9) {
          bestPenalty = penalty;
          chosenIndex = index;
        }
      }
    }
    if (chosenIndex === -1) chosenIndex = 0;

    const candidate = candidates[chosenIndex];
    const clampedBox: LabelBox = {
      x: clampBoxCoordinate(candidate.box.x, measured.width, size.width),
      y: clampBoxCoordinate(candidate.box.y, measured.height, size.height),
      width: measured.width,
      height: measured.height,
    };
    const placement = placementForBox(clampedBox, candidate.placement.anchor, measured.ascent);
    const preferredPlacement = candidates[0].placement;
    const preferredOffset = Math.hypot(
      placement.x - preferredPlacement.x,
      placement.y - preferredPlacement.y,
    );
    const movedByClamp = Math.hypot(
      clampedBox.x - candidate.box.x,
      clampedBox.y - candidate.box.y,
    );
    const leaderOffset = request.leaderOffset ?? 10;
    const displaced =
      chosenIndex !== 0 || movedByClamp > 0.5 || preferredOffset > leaderOffset;
    const end = nearestPointOnBox(clampedBox, request.anchor);
    const leader =
      displaced && Math.hypot(end.x - request.anchor.x, end.y - request.anchor.y) > 0.5
        ? { from: { x: request.anchor.x, y: request.anchor.y }, to: end }
        : null;

    placedBoxes.push(clampedBox);
    placed.push({
      id: request.id,
      kind: request.kind,
      priority: request.priority,
      selected: Boolean(request.selected),
      box: clampedBox,
      anchor: request.anchor,
      placement,
      displaced,
      leader,
      request,
    });
  }

  return placed;
}

/** Preferred label placement for a force vector, matching the former ForceVector rule. */
export function forceLabelPlacement(
  start: Point,
  end: Point,
  arrow: ArrowGeometry | null,
  size: CanvasSize,
  name: string,
  detail: string,
): LabelPlacement {
  // Conservative estimate of the rendered label width, used to keep labels in view.
  const blockWidth = Math.max(name.length * 7.4, detail.length * 5.5) + 10;
  const margin = 8;
  const fitsFrom = (x: number) => x + blockWidth <= size.width - margin;
  const fitsTo = (x: number) => x - blockWidth >= margin;

  if (!arrow) {
    // Zero-magnitude force: label sits beside the application point.
    const flip = start.x > size.width - 118;
    return { x: start.x + (flip ? -12 : 12), y: start.y - 9, anchor: flip ? "end" : "start" };
  }

  const { ux, uy } = arrow;

  // Mostly vertical: keep the two-line label beside the tip, switching sides near the edge.
  if (Math.abs(ux) < 0.38) {
    const flip = !fitsFrom(end.x + 12);
    return {
      x: end.x + (flip ? -12 : 12),
      y: uy < 0 ? end.y + 3 : end.y + 16,
      anchor: flip ? "end" : "start",
    };
  }

  if (ux > 0) {
    // Pointing right: prefer the space just beyond the tip.
    const ahead = end.x + ux * 12;
    if (fitsFrom(ahead)) {
      return {
        x: ahead,
        y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
        anchor: "start",
      };
    }
    // Near the right edge: stack the label above the arrowhead for horizontal or
    // rising arrows (shaft lies below the tip line), below it for descending arrows.
    const above = uy <= 0;
    return {
      x: end.x + 6,
      y: above ? end.y - 24 : end.y + 24,
      anchor: "end",
    };
  }

  // Pointing left: prefer the space just beyond the tip.
  const ahead = end.x + ux * 12;
  if (fitsTo(ahead)) {
    return {
      x: ahead,
      y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
      anchor: "end",
    };
  }
  // Near the left edge: stack below the arrowhead for horizontal or falling arrows
  // (shaft lies on or above the tip line), above it for rising arrows.
  const below = uy >= 0;
  return {
    x: end.x - 6,
    y: below ? end.y + 24 : end.y - 24,
    anchor: "start",
  };
}

/** Preferred label placement for the resultant vector, matching the former marker rule. */
export function resultantLabelPlacement(
  end: Point,
  arrow: ArrowGeometry | null,
  size: CanvasSize,
): LabelPlacement {
  if (!arrow) {
    const flip = end.x > size.width - 128;
    return { x: end.x + (flip ? -12 : 12), y: end.y - 9, anchor: flip ? "end" : "start" };
  }

  const { ux, uy } = arrow;
  if (Math.abs(ux) < 0.38) {
    const flip = end.x > size.width - 128;
    return {
      x: end.x + (flip ? -12 : 12),
      y: uy < 0 ? end.y + 3 : end.y + 15,
      anchor: flip ? "end" : "start",
    };
  }

  if (ux > 0) {
    const flip = end.x > size.width - 132;
    return {
      x: flip ? end.x - ux * 12 : end.x + ux * 12,
      y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
      anchor: flip ? "end" : "start",
    };
  }

  const flip = end.x < 136;
  return {
    x: flip ? end.x - ux * 12 : end.x + ux * 12,
    y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
    anchor: flip ? "start" : "end",
  };
}

/** Preferred label placement for a reaction force arrow, matching the former rule. */
export function reactionLabelPlacement(
  end: Point,
  arrow: ArrowGeometry,
  size: CanvasSize,
): LabelPlacement {
  const { ux, uy } = arrow;
  const margin = 66;

  if (Math.abs(ux) < 0.38) {
    const flip = end.x > size.width - margin;
    return {
      x: end.x + (flip ? -8 : 8),
      y: end.y + (uy < 0 ? -2 : 11),
      anchor: flip ? "end" : "start",
    };
  }

  if (ux > 0) {
    const flip = end.x > size.width - margin;
    return {
      x: end.x + (flip ? -8 : 8),
      y: end.y + (uy < 0 ? -5 : -6),
      anchor: flip ? "end" : "start",
    };
  }

  const flip = end.x < margin;
  return {
    x: end.x + (flip ? 8 : -8),
    y: end.y + (uy < 0 ? -5 : -6),
    anchor: flip ? "start" : "end",
  };
}

/** Preferred label placement for a support letter, aligned with its symbol geometry. */
export function supportLabelPlacement(
  support: ResolvedSupport,
  view: CanvasView,
): LabelPlacement {
  const point = worldToScreen(view, support.x, support.y);
  return supportGeometry(support, point).label;
}

export interface DistributedLabelPlacements {
  name: { placement: LabelPlacement; anchor: Point };
  start: { text: string; placement: LabelPlacement; anchor: Point } | null;
  end: { text: string; placement: LabelPlacement; anchor: Point } | null;
}

/** Preferred placements for a distributed load name and endpoint values. */
export function distributedLabelPlacements(
  load: ResolvedDistributedLoad,
  view: CanvasView,
): DistributedLabelPlacements {
  const geometry = distributedLoadGeometry(load, view);
  return {
    name: {
      placement: { x: geometry.midTop.x, y: geometry.midTop.y - 6, anchor: "middle" },
      anchor: geometry.midTop,
    },
    start: geometry.startLabel
      ? {
          text: geometry.startLabel.text,
          placement: {
            x: geometry.startLabel.x,
            y: geometry.startLabel.y,
            anchor: geometry.startLabel.anchor,
          },
          anchor: geometry.topStart,
        }
      : null,
    end: geometry.endLabel
      ? {
          text: geometry.endLabel.text,
          placement: {
            x: geometry.endLabel.x,
            y: geometry.endLabel.y,
            anchor: geometry.endLabel.anchor,
          },
          anchor: geometry.topEnd,
        }
      : null,
  };
}

/** Preferred placement for a moment arc's label, just outside the arc. */
export function momentArcLabelPlacement(
  originX: number,
  originY: number,
  radius: number,
  positive: boolean,
): LabelPlacement {
  const arc = momentArcGeometry(originX, originY, radius, positive);
  return { x: arc.label.x, y: arc.label.y, anchor: "middle" };
}

export interface LabelBuildInput {
  forces: readonly ForceInput[];
  analysis: StaticsResult;
  equilibrium: EquilibriumResult;
  view: CanvasView;
  size: CanvasSize;
  selectedId: string | null;
  selectedSupportId: string | null;
  selectedDistributedId: string | null;
  senseCcw: string;
  senseCw: string;
}

/** Builds every label request needed by the statics canvas. */
export function buildLabelRequests(input: LabelBuildInput): LabelRequest[] {
  const { forces, analysis, equilibrium, view, size } = input;
  const requests: LabelRequest[] = [];

  const resolvedById = new Map(analysis.forces.map((force) => [force.id, force]));
  forces.forEach((forceInput, index) => {
    const resolved = resolvedById.get(forceInput.id);
    if (!resolved) return;
    const start = worldToScreen(view, resolved.x, resolved.y);
    const end = worldToScreen(
      view,
      resolved.x + resolved.fx / view.forceScale,
      resolved.y + resolved.fy / view.forceScale,
    );
    const arrow = arrowGeometry(start, end);
    const name = `F${index + 1}`;
    const magnitudeText = trimTrailingZeros(formatNumber(forceInput.magnitude, 2));
    const angleText = trimTrailingZeros(formatNumber(resolved.angleDeg, 1));
    const detail = `${magnitudeText} ${forceInput.unit} ∠ ${angleText}°`;
    const selected = forceInput.id === input.selectedId;
    requests.push({
      id: `force:${forceInput.id}`,
      kind: "force",
      priority: labelPriority("force", selected),
      selected,
      name,
      detail,
      nameClass: "ml-vector-name",
      detailClass: "ml-vector-detail",
      fontSize: 12.5,
      detailFontSize: 12,
      lineHeight: 15,
      anchor: arrow ? end : start,
      preferred: [forceLabelPlacement(start, end, arrow, size, name, detail)],
      cssVars: { "--force-color": forceColorAt(index) },
      groupClass: "ml-vector-label",
    });
  });

  for (const support of equilibrium.supports) {
    const point = worldToScreen(view, support.x, support.y);
    const geometry = supportGeometry(support, point);
    const selected = support.id === input.selectedSupportId;
    requests.push({
      id: `support:${support.id}`,
      kind: "support",
      priority: labelPriority("support", selected),
      selected,
      name: support.letter,
      nameClass: "ml-support-label",
      fontSize: 12.5,
      lineHeight: 15,
      anchor: point,
      preferred: [geometry.label],
      cssVars: { "--support-color": SUPPORT_COLOR },
    });
  }

  const reactions = equilibrium.reactions;
  if (reactions !== null) {
    for (const reaction of reactions) {
      const prefix = reaction.letter;
      const addReactionForce = (
        key: string,
        name: string,
        fx: number,
        fy: number,
        value: number,
      ) => {
        const geometry = reactionForceGeometry(reaction, fx, fy, view);
        if (!geometry) return;
        requests.push({
          id: `reaction:${reaction.supportId}:${key}`,
          kind: "reaction",
          priority: labelPriority("reaction"),
          selected: false,
          name,
          detail: formatReactionForce(value),
          nameClass: "ml-reaction-label",
          detailClass: "ml-reaction-label",
          detailBold: true,
          fontSize: 12,
          detailFontSize: 12,
          lineHeight: 14.5,
          anchor: geometry.end,
          preferred: [reactionLabelPlacement(geometry.end, geometry.arrow, size)],
        });
      };

      if (reaction.type === "roller") {
        const rx = reaction.rx ?? 0;
        const ry = reaction.ry ?? 0;
        const value = reaction.normalN ?? Math.hypot(rx, ry);
        addReactionForce("rn", `${prefix}·Rn`, rx, ry, value);
      } else {
        const rx = reaction.rx ?? 0;
        const ry = reaction.ry ?? 0;
        addReactionForce("rx", `${prefix}·Rx`, rx, 0, rx);
        addReactionForce("ry", `${prefix}·Ry`, 0, ry, ry);
      }

      const arc = reactionMomentArcGeometry(reaction, view);
      if (arc && reaction.momentZ !== null) {
        const sense = reaction.momentZ > 0 ? input.senseCcw : input.senseCw;
        requests.push({
          id: `reaction:${reaction.supportId}:mz`,
          kind: "reaction-moment",
          priority: labelPriority("reaction-moment"),
          selected: false,
          name: `${prefix}·Mz`,
          detail: `${formatMomentAuto(reaction.momentZ)} ${sense}`,
          nameClass: "ml-reaction-label",
          detailClass: "ml-moment-detail",
          fontSize: 12,
          detailFontSize: 12,
          lineHeight: 14.5,
          anchor: { x: arc.label.x, y: arc.label.y },
          preferred: [{ x: arc.label.x, y: arc.label.y, anchor: "middle" }],
          groupClass: "ml-reaction-moment",
        });
      }
    }
  }

  const origin = worldToScreen(view, 0, 0);
  const showResultant =
    !analysis.isZeroResultant && analysis.resultantDirectionDeg !== null;
  if (showResultant) {
    const tip = worldToScreen(
      view,
      analysis.rx / view.forceScale,
      analysis.ry / view.forceScale,
    );
    const arrow = arrowGeometry(origin, tip);
    const detail = arrow
      ? `${formatForceAuto(analysis.resultantMagnitude)} ∠ ${formatNumber(
          analysis.resultantDirectionDeg ?? 0,
          1,
        )}°`
      : formatForceAuto(analysis.resultantMagnitude);
    requests.push({
      id: "resultant",
      kind: "resultant",
      priority: labelPriority("resultant"),
      selected: false,
      name: "R",
      detail,
      nameClass: "ml-resultant-name",
      detailClass: "ml-resultant-detail",
      fontSize: 12.5,
      detailFontSize: 12,
      lineHeight: 15,
      anchor: tip,
      preferred: [resultantLabelPlacement(tip, arrow, size)],
      groupClass: "ml-vector-label",
    });
  }

  if (!analysis.isZeroMoment) {
    const positive = analysis.momentAboutOrigin > 0;
    const placement = momentArcLabelPlacement(
      origin.x,
      origin.y,
      MOMENT_ARC_RADIUS,
      positive,
    );
    const sense = positive ? input.senseCcw : input.senseCw;
    requests.push({
      id: "resultant:mz",
      kind: "resultant-moment",
      priority: labelPriority("resultant-moment"),
      selected: false,
      name: "Mz",
      detail: `${formatMomentAuto(analysis.momentAboutOrigin)} ${sense}`,
      nameClass: "ml-moment-label",
      detailClass: "ml-moment-detail",
      fontSize: 12,
      detailFontSize: 12,
      lineHeight: 14.5,
      anchor: { x: placement.x, y: placement.y },
      preferred: [placement],
    });
  }

  equilibrium.distributedLoads.forEach((load, index) => {
    const placements = distributedLabelPlacements(load, view);
    const selected = load.id === input.selectedDistributedId;
    const priority = labelPriority("distributed", selected);
    const cssVars = { "--dl-color": distributedColorAt(index) };
    requests.push({
      id: `distributed:${load.id}:name`,
      kind: "distributed",
      priority,
      selected,
      name: `D${index + 1}`,
      nameClass: "ml-dl-name",
      fontSize: 12,
      lineHeight: 14.5,
      anchor: placements.name.anchor,
      preferred: [placements.name.placement],
      cssVars,
    });
    if (placements.start) {
      requests.push({
        id: `distributed:${load.id}:start`,
        kind: "distributed",
        priority,
        selected,
        name: placements.start.text,
        nameClass: "ml-dl-endpoint-label",
        fontSize: 12,
        lineHeight: 14,
        anchor: placements.start.anchor,
        preferred: [placements.start.placement],
        cssVars,
      });
    }
    if (placements.end) {
      requests.push({
        id: `distributed:${load.id}:end`,
        kind: "distributed",
        priority,
        selected,
        name: placements.end.text,
        nameClass: "ml-dl-endpoint-label",
        fontSize: 12,
        lineHeight: 14,
        anchor: placements.end.anchor,
        preferred: [placements.end.placement],
        cssVars,
      });
    }
  });

  return requests;
}
