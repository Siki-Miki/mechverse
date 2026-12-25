import type { ResolvedDistributedLoad } from "../engine/distributedLoads";
import { normalizeDegrees } from "../engine/statics";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import {
  arrowGeometry,
  clamp,
  worldToScreen,
  type CanvasView,
  type Point,
} from "./canvasMath";

/** Target horizontal spacing between distributed-load arrows, in pixels. */
export const ARROW_SPACING_PX = 40;
export const MIN_ARROW_COUNT = 2;
export const MAX_ARROW_COUNT = 9;
export const MIN_ARROW_LENGTH_PX = 14;
export const MAX_ARROW_LENGTH_PX = 30;
/** Endpoint intensity labels are only drawn when the segment is wide enough. */
export const ENDPOINT_LABEL_MIN_SEGMENT_PX = 84;

export interface DistributedArrowGeometry {
  /** World x where the arrow acts. */
  x: number;
  /** Linearly interpolated intensity at `x`, in N/m. */
  intensityNPerM: number;
  start: Point;
  end: Point;
  shaftEnd: Point;
  headPoints: string;
  lengthPx: number;
}

export interface DistributedEndpointLabel {
  text: string;
  x: number;
  y: number;
  anchor: "start" | "end";
}

export interface DistributedLoadGeometry {
  baselineStart: Point;
  baselineEnd: Point;
  topStart: Point;
  topEnd: Point;
  /** Midpoint of the envelope's top edge. */
  midTop: Point;
  /** Closed outline of the load diagram, filled at low opacity. */
  envelopePoints: string;
  arrows: DistributedArrowGeometry[];
  startLabel: DistributedEndpointLabel | null;
  endLabel: DistributedEndpointLabel | null;
  /** Screen-space rectangle that makes the whole load clickable. */
  hitBounds: { x: number; y: number; width: number; height: number };
  segmentPx: number;
  wmaxNPerM: number;
}

export function distributedArrowCount(segmentPx: number): number {
  if (!Number.isFinite(segmentPx)) return MIN_ARROW_COUNT;
  return clamp(
    Math.round(segmentPx / ARROW_SPACING_PX),
    MIN_ARROW_COUNT,
    MAX_ARROW_COUNT,
  );
}

export function distributedArrowLength(intensityNPerM: number, wmaxNPerM: number): number {
  if (!(wmaxNPerM > 0) || !Number.isFinite(intensityNPerM) || !Number.isFinite(wmaxNPerM)) {
    return MIN_ARROW_LENGTH_PX;
  }
  const ratio = clamp(intensityNPerM / wmaxNPerM, 0, 1);
  return clamp(
    MIN_ARROW_LENGTH_PX + 16 * ratio,
    MIN_ARROW_LENGTH_PX,
    MAX_ARROW_LENGTH_PX,
  );
}

/** Screen-space unit vector for a world direction given CCW from +x. */
function screenDirection(angleDeg: number): Point {
  const radians = (normalizeDegrees(angleDeg) * Math.PI) / 180;
  let x = Math.cos(radians);
  let y = -Math.sin(radians);
  const snap = 1e-12;
  if (Math.abs(x) < snap) x = 0;
  else if (Math.abs(Math.abs(x) - 1) < snap) x = Math.sign(x);
  if (Math.abs(y) < snap) y = 0;
  else if (Math.abs(Math.abs(y) - 1) < snap) y = Math.sign(y);
  return { x, y };
}

function endpointText(value: number, unit: string): string {
  return `${trimTrailingZeros(formatNumber(value, 2))} ${unit}`;
}

/**
 * Builds the screen-space diagram for a distributed load. The envelope always
 * rises from the baseline toward +y (up on screen); arrows start on the
 * envelope and point along the load direction.
 */
export function distributedLoadGeometry(
  load: ResolvedDistributedLoad,
  view: CanvasView,
): DistributedLoadGeometry {
  const wmaxNPerM = Math.max(load.w1NPerM, load.w2NPerM, 0);
  const forceScale = view.forceScale > 0 ? view.forceScale : 1;
  const h1 = load.w1NPerM / forceScale;
  const h2 = load.w2NPerM / forceScale;

  const baselineStart = worldToScreen(view, load.x1, 0);
  const baselineEnd = worldToScreen(view, load.x2, 0);
  const topStart = worldToScreen(view, load.x1, h1);
  const topEnd = worldToScreen(view, load.x2, h2);
  const midTop = { x: (topStart.x + topEnd.x) / 2, y: (topStart.y + topEnd.y) / 2 };

  const segmentPx = Math.abs(baselineEnd.x - baselineStart.x);
  const count = distributedArrowCount(segmentPx);
  const direction = screenDirection(load.directionDeg);
  const arrows: DistributedArrowGeometry[] = [];
  let minX = Math.min(baselineStart.x, baselineEnd.x, topStart.x, topEnd.x);
  let maxX = Math.max(baselineStart.x, baselineEnd.x, topStart.x, topEnd.x);
  let minY = Math.min(baselineStart.y, baselineEnd.y, topStart.y, topEnd.y);
  let maxY = Math.max(baselineStart.y, baselineEnd.y, topStart.y, topEnd.y);

  for (let index = 0; index < count; index += 1) {
    const t = index / (count - 1);
    const x = load.x1 + (load.x2 - load.x1) * t;
    const intensityNPerM = load.w1NPerM + (load.w2NPerM - load.w1NPerM) * t;
    const start = {
      x: topStart.x + (topEnd.x - topStart.x) * t,
      y: topStart.y + (topEnd.y - topStart.y) * t,
    };
    const lengthPx = distributedArrowLength(intensityNPerM, wmaxNPerM);
    const end = {
      x: start.x + direction.x * lengthPx,
      y: start.y + direction.y * lengthPx,
    };
    const arrow = arrowGeometry(start, end);
    if (!arrow) {
      arrows.push({
        x,
        intensityNPerM,
        start,
        end,
        shaftEnd: start,
        headPoints: "",
        lengthPx: 0,
      });
      continue;
    }
    arrows.push({
      x,
      intensityNPerM,
      start,
      end,
      shaftEnd: arrow.shaftEnd,
      headPoints: arrow.headPoints,
      lengthPx,
    });
    minX = Math.min(minX, end.x);
    maxX = Math.max(maxX, end.x);
    minY = Math.min(minY, end.y);
    maxY = Math.max(maxY, end.y);
  }

  const showEndpointLabels = segmentPx >= ENDPOINT_LABEL_MIN_SEGMENT_PX;
  const startLabel: DistributedEndpointLabel | null = showEndpointLabels
    ? {
        text: endpointText(load.w1, load.unit),
        x: topStart.x + 2,
        y: topStart.y - 8,
        anchor: "start",
      }
    : null;
  const endLabel: DistributedEndpointLabel | null = showEndpointLabels
    ? {
        text: endpointText(load.w2, load.unit),
        x: topEnd.x - 2,
        y: topEnd.y - 8,
        anchor: "end",
      }
    : null;

  const pad = 6;
  return {
    baselineStart,
    baselineEnd,
    topStart,
    topEnd,
    midTop,
    envelopePoints: [
      `${topStart.x},${topStart.y}`,
      `${topEnd.x},${topEnd.y}`,
      `${baselineEnd.x},${baselineEnd.y}`,
      `${baselineStart.x},${baselineStart.y}`,
    ].join(" "),
    arrows,
    startLabel,
    endLabel,
    hitBounds: {
      x: minX - pad,
      y: minY - pad,
      width: Math.max(maxX - minX, 0) + pad * 2,
      height: Math.max(maxY - minY, 0) + pad * 2,
    },
    segmentPx,
    wmaxNPerM,
  };
}
