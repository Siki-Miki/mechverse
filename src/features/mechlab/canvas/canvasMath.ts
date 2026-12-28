import type { ResolvedForce } from "../engine/statics";

export interface Point {
  x: number;
  y: number;
}

export interface CanvasSize {
  width: number;
  height: number;
}

/**
 * Maps world metres to screen pixels.
 * - `originX` / `originY`: screen position of the world origin.
 * - `pxPerMeter`: position scale.
 * - `forceScale`: newtons represented by one grid division (one metre on the grid).
 */
export interface CanvasView {
  pxPerMeter: number;
  originX: number;
  originY: number;
  forceScale: number;
}

export const FIT_PADDING_PX = 58;
export const MIN_FIT_PX_PER_METER = 0.01;
export const MAX_FIT_PX_PER_METER = 260;
export const MIN_ZOOM_PX_PER_METER = 0.002;
export const MAX_ZOOM_PX_PER_METER = 2000;
export const DEFAULT_FORCE_SCALE_N = 1000;
/** Target number of grid divisions for the longest single force vector. */
export const TARGET_VECTOR_DIVISIONS = 3.25;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Smallest "nice" number (1, 2, 5 × 10ⁿ) that is >= value. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / 10 ** exponent;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return Number((nice * 10 ** exponent).toPrecision(12));
}

/** Nearest "nice" number (1, 2, 5 × 10ⁿ) to value. */
export function niceStep(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / 10 ** exponent;
  const nice = fraction < 1.5 ? 1 : fraction < 3.5 ? 2 : fraction < 7.5 ? 5 : 10;
  return Number((nice * 10 ** exponent).toPrecision(12));
}

/** Grid spacing in metres so grid lines sit roughly 40–100 px apart. */
export function gridStepFor(pxPerMeter: number): number {
  return niceStep(72 / pxPerMeter);
}

/** Picks a readable "nice" vector scale (N per division) for the current forces. */
export function chooseForceScale(
  forces: readonly ResolvedForce[],
  extraMagnitudes: readonly number[] = [],
): number {
  let maxMagnitude = 0;
  for (const force of forces) maxMagnitude = Math.max(maxMagnitude, force.magnitudeN);
  for (const magnitude of extraMagnitudes) {
    maxMagnitude = Math.max(maxMagnitude, Math.abs(magnitude));
  }
  if (maxMagnitude <= 0) return DEFAULT_FORCE_SCALE_N;
  return niceCeil(maxMagnitude / TARGET_VECTOR_DIVISIONS);
}

export function worldToScreen(view: CanvasView, x: number, y: number): Point {
  return {
    x: view.originX + x * view.pxPerMeter,
    y: view.originY - y * view.pxPerMeter,
  };
}

export function screenToWorld(view: CanvasView, screenX: number, screenY: number): Point {
  return {
    x: (screenX - view.originX) / view.pxPerMeter,
    y: (view.originY - screenY) / view.pxPerMeter,
  };
}

/** A distributed load's envelope as needed for fitting, in SI units. */
export interface FitDistributedLoad {
  x1: number;
  x2: number;
  w1NPerM: number;
  w2NPerM: number;
}

/** Extra geometry that should stay inside the fitted view (supports, reactions). */
export interface FitExtras {
  points?: readonly Point[];
  /** Vectors in newtons, drawn from (x, y) using the same force scale as loads. */
  vectors?: readonly { x: number; y: number; fx: number; fy: number }[];
  /** Additional force magnitudes that influence the chosen vector scale. */
  magnitudes?: readonly number[];
  /**
   * Distributed load envelopes drawn above the x-axis at height w / forceScale.
   * Their equivalent resultants and peak intensities also inform the chosen
   * vector scale so the segment and both envelope and resultant stay in frame.
   */
  distributed?: readonly FitDistributedLoad[];
}

/**
 * Computes a fitted view that contains the origin, every application point,
 * every force arrow tip and the resultant tip (drawn from the origin).
 * Optional extras include supports and calculated reaction vectors.
 */
export function computeFitView(
  forces: readonly ResolvedForce[],
  resultant: { rx: number; ry: number } | null,
  size: CanvasSize,
  extras: FitExtras = {},
): CanvasView {
  const distributed = extras.distributed ?? [];
  // Envelope height is w / forceScale, so each equivalent resultant magnitude
  // and peak intensity must take part in the force-scale selection.
  const distributedMagnitudes = distributed.flatMap((load) => [
    ((load.w1NPerM + load.w2NPerM) / 2) * (load.x2 - load.x1),
    load.w1NPerM,
    load.w2NPerM,
  ]);
  const forceScale = chooseForceScale(forces, [
    ...(extras.magnitudes ?? []),
    ...distributedMagnitudes,
  ]);
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;

  const include = (x: number, y: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };

  for (const force of forces) {
    include(force.x, force.y);
    include(force.x + force.fx / forceScale, force.y + force.fy / forceScale);
  }
  if (resultant) {
    include(resultant.rx / forceScale, resultant.ry / forceScale);
  }
  for (const point of extras.points ?? []) {
    include(point.x, point.y);
  }
  for (const load of distributed) {
    include(load.x1, 0);
    include(load.x2, 0);
    include(load.x1, load.w1NPerM / forceScale);
    include(load.x2, load.w2NPerM / forceScale);
  }
  for (const vector of extras.vectors ?? []) {
    include(vector.x, vector.y);
    include(vector.x + vector.fx / forceScale, vector.y + vector.fy / forceScale);
  }

  const availableWidth = Math.max(size.width - FIT_PADDING_PX * 2, 60);
  const availableHeight = Math.max(size.height - FIT_PADDING_PX * 2, 60);
  const spanX = Math.max(maxX - minX, 1e-9);
  const spanY = Math.max(maxY - minY, 1e-9);
  const pxPerMeter = clamp(
    Math.min(availableWidth / spanX, availableHeight / spanY),
    MIN_FIT_PX_PER_METER,
    MAX_FIT_PX_PER_METER,
  );

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    pxPerMeter,
    originX: size.width / 2 - centerX * pxPerMeter,
    originY: size.height / 2 + centerY * pxPerMeter,
    forceScale,
  };
}

/** Zooms around a screen anchor point (wheel cursor or canvas centre). */
export function zoomViewAt(
  view: CanvasView,
  screenX: number,
  screenY: number,
  factor: number,
): CanvasView {
  const anchor = screenToWorld(view, screenX, screenY);
  const pxPerMeter = clamp(
    view.pxPerMeter * factor,
    MIN_ZOOM_PX_PER_METER,
    MAX_ZOOM_PX_PER_METER,
  );
  return {
    ...view,
    pxPerMeter,
    originX: screenX - anchor.x * pxPerMeter,
    originY: screenY + anchor.y * pxPerMeter,
  };
}

export const WHEEL_LINE_DELTA_PX = 16;
export const WHEEL_PAGE_DELTA_PX = 800;
export const WHEEL_ZOOM_MIN_FACTOR = 0.5;
export const WHEEL_ZOOM_MAX_FACTOR = 2;

/** Normalises a wheel delta into pixels for pixel, line or page delta modes. */
export function normalizeWheelDelta(delta: number, deltaMode = 0): number {
  if (!Number.isFinite(delta)) return 0;
  if (deltaMode === 1) return delta * WHEEL_LINE_DELTA_PX;
  if (deltaMode === 2) return delta * WHEEL_PAGE_DELTA_PX;
  return delta;
}

/** Converts a wheel event delta into a clamped zoom factor (negative delta zooms in). */
export function wheelZoomFactor(deltaY: number, deltaMode = 0): number {
  const delta = normalizeWheelDelta(deltaY, deltaMode);
  return clamp(Math.exp(-delta * 0.0012), WHEEL_ZOOM_MIN_FACTOR, WHEEL_ZOOM_MAX_FACTOR);
}

export interface GridLine {
  /** Screen position along the perpendicular axis (px). */
  position: number;
  /** World coordinate of the line (m). */
  world: number;
  major: boolean;
}

export interface GridModel {
  step: number;
  /** Lines of constant x (vertical on screen). */
  vertical: GridLine[];
  /** Lines of constant y (horizontal on screen). */
  horizontal: GridLine[];
}

export function computeGrid(view: CanvasView, size: CanvasSize): GridModel {
  const step = gridStepFor(view.pxPerMeter);
  const topLeft = screenToWorld(view, 0, 0);
  const bottomRight = screenToWorld(view, size.width, size.height);

  const build = (from: number, to: number, toScreen: (world: number) => number): GridLine[] => {
    const lines: GridLine[] = [];
    const first = Math.ceil(from / step - 1e-9);
    const last = Math.floor(to / step + 1e-9);
    for (let k = first; k <= last; k += 1) {
      const world = k === 0 ? 0 : Number((k * step).toPrecision(12));
      lines.push({ position: toScreen(world), world, major: k % 5 === 0 });
    }
    return lines;
  };

  return {
    step,
    vertical: build(topLeft.x, bottomRight.x, (world) => view.originX + world * view.pxPerMeter),
    horizontal: build(bottomRight.y, topLeft.y, (world) => view.originY - world * view.pxPerMeter),
  };
}

export interface ArrowGeometry {
  start: Point;
  end: Point;
  /** Shaft end, tucked slightly inside the arrowhead so the join looks clean. */
  shaftEnd: Point;
  /** Polygon points for the arrowhead: tip, wing, wing. */
  headPoints: string;
  length: number;
  /** Unit direction from start to end (screen coordinates). */
  ux: number;
  uy: number;
}

export function arrowGeometry(start: Point, end: Point): ArrowGeometry | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length < 0.75) return null;

  const ux = dx / length;
  const uy = dy / length;
  const nx = -uy;
  const ny = ux;

  const headLength = Math.min(Math.max(length * 0.24, 6), Math.max(length * 0.7, 0.5), 15);
  const headHalfWidth = headLength * 0.42;
  const baseX = end.x - ux * headLength;
  const baseY = end.y - uy * headLength;
  const wingA = { x: baseX + nx * headHalfWidth, y: baseY + ny * headHalfWidth };
  const wingB = { x: baseX - nx * headHalfWidth, y: baseY - ny * headHalfWidth };
  const shaftEnd = {
    x: end.x - ux * headLength * 0.9,
    y: end.y - uy * headLength * 0.9,
  };

  return {
    start,
    end,
    shaftEnd,
    headPoints: `${end.x},${end.y} ${wingA.x},${wingA.y} ${wingB.x},${wingB.y}`,
    length,
    ux,
    uy,
  };
}

export interface MomentArcGeometry {
  /** SVG path for the circular arc. */
  path: string;
  /** SVG polygon points for the arrowhead at the end of the arc. */
  headPoints: string;
  /** Suggested label position, just outside the arc. */
  label: Point;
}

/**
 * Curved arrow around the origin indicating the sense of Mz.
 * Positive values are drawn counterclockwise (mathematical positive).
 */
export function momentArcGeometry(
  originX: number,
  originY: number,
  radius: number,
  positive: boolean,
): MomentArcGeometry {
  const startMathDeg = positive ? -55 : 55;
  const endMathDeg = positive ? 200 : -200;
  const toScreen = (angleDeg: number, r: number): Point => {
    const rad = (angleDeg * Math.PI) / 180;
    return { x: originX + r * Math.cos(rad), y: originY - r * Math.sin(rad) };
  };

  const start = toScreen(startMathDeg, radius);
  const end = toScreen(endMathDeg, radius);
  const sweepFlag = positive ? 0 : 1;
  const path = [
    `M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${radius} ${radius} 0 1 ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
  ].join(" ");

  // Tangent in screen space at the arc end (direction of travel).
  const endRad = (endMathDeg * Math.PI) / 180;
  const direction = positive ? 1 : -1;
  const tx = -Math.sin(endRad) * direction;
  const ty = -Math.cos(endRad) * direction;

  const tip = { x: end.x + tx * 9, y: end.y + ty * 9 };
  const base = { x: end.x - tx * 2.5, y: end.y - ty * 2.5 };
  const px = -ty;
  const py = tx;
  const wingA = { x: base.x + px * 4.2, y: base.y + py * 4.2 };
  const wingB = { x: base.x - px * 4.2, y: base.y - py * 4.2 };

  const midMathDeg = (startMathDeg + endMathDeg) / 2;
  const label = toScreen(midMathDeg, radius + 15);

  return {
    path,
    headPoints: `${tip.x},${tip.y} ${wingA.x},${wingA.y} ${wingB.x},${wingB.y}`,
    label,
  };
}

/** Compact text for the vector scale legend, e.g. "2 kN" or "500 N". */
export function formatForceScale(forceScale: number): string {
  const compact = (value: number) => String(Number(value.toPrecision(4)));
  if (forceScale >= 1000) return `${compact(forceScale / 1000)} kN`;
  return `${compact(forceScale)} N`;
}

/** Compact axis tick label using true minus signs and trimmed decimals. */
export function formatTick(world: number): string {
  const rounded = Number(world.toPrecision(6));
  const text = Math.abs(rounded) >= 1e6 ? rounded.toExponential(1) : String(rounded);
  return text.replace("-", "−");
}
