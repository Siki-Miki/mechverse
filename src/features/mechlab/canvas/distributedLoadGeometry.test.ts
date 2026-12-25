import { describe, expect, it } from "vitest";
import {
  analyzeDistributedLoads,
  type DistributedLoadInput,
} from "../engine/distributedLoads";
import {
  ENDPOINT_LABEL_MIN_SEGMENT_PX,
  MAX_ARROW_COUNT,
  MAX_ARROW_LENGTH_PX,
  MIN_ARROW_COUNT,
  MIN_ARROW_LENGTH_PX,
  distributedArrowCount,
  distributedArrowLength,
  distributedLoadGeometry,
} from "./distributedLoadGeometry";
import type { CanvasView } from "./canvasMath";

function resolved(overrides: Partial<DistributedLoadInput> = {}) {
  return analyzeDistributedLoads([
    {
      id: "D1",
      x1: 0,
      x2: 6,
      w1: 4,
      w2: 4,
      unit: "kN/m",
      angleDeg: 270,
      ...overrides,
    },
  ]).loads[0];
}

function view(overrides: Partial<CanvasView> = {}): CanvasView {
  return { pxPerMeter: 50, originX: 100, originY: 300, forceScale: 1000, ...overrides };
}

describe("distributed arrow count and length", () => {
  it("clamps the arrow count between 2 and 9 based on segment pixel width", () => {
    expect(MIN_ARROW_COUNT).toBe(2);
    expect(MAX_ARROW_COUNT).toBe(9);
    expect(distributedArrowCount(0)).toBe(2);
    expect(distributedArrowCount(40)).toBe(2);
    expect(distributedArrowCount(80)).toBe(2);
    expect(distributedArrowCount(120)).toBe(3);
    expect(distributedArrowCount(200)).toBe(5);
    expect(distributedArrowCount(320)).toBe(8);
    expect(distributedArrowCount(1000)).toBe(9);
    expect(distributedArrowCount(Number.NaN)).toBe(2);
  });

  it("scales arrow length from 14 to 30 px with intensity", () => {
    expect(MIN_ARROW_LENGTH_PX).toBe(14);
    expect(MAX_ARROW_LENGTH_PX).toBe(30);
    expect(distributedArrowLength(0, 100)).toBe(14);
    expect(distributedArrowLength(50, 100)).toBe(22);
    expect(distributedArrowLength(100, 100)).toBe(30);
    expect(distributedArrowLength(200, 100)).toBe(30);
    expect(distributedArrowLength(Number.NaN, 100)).toBe(14);
    expect(distributedArrowLength(10, 0)).toBe(14);
  });
});

describe("distributedLoadGeometry", () => {
  it("draws a uniform downward load as an envelope above the baseline with evenly spaced arrows", () => {
    const geometry = distributedLoadGeometry(resolved(), view());
    expect(geometry.baselineStart).toEqual({ x: 100, y: 300 });
    expect(geometry.baselineEnd).toEqual({ x: 400, y: 300 });
    // 4 kN/m over a 1000 N force scale -> 4 m tall envelope above the axis.
    expect(geometry.topStart).toEqual({ x: 100, y: 100 });
    expect(geometry.topEnd).toEqual({ x: 400, y: 100 });
    expect(geometry.midTop).toEqual({ x: 250, y: 100 });
    expect(geometry.segmentPx).toBe(300);
    expect(geometry.wmaxNPerM).toBe(4000);
    expect(geometry.envelopePoints).toBe("100,100 400,100 400,300 100,300");

    expect(geometry.arrows).toHaveLength(8);
    geometry.arrows.forEach((arrow, index) => {
      expect(arrow.x).toBeCloseTo((6 * index) / 7, 9);
      expect(arrow.intensityNPerM).toBeCloseTo(4000, 6);
      expect(arrow.lengthPx).toBe(30);
      expect(arrow.start.x).toBeCloseTo(100 + (300 * index) / 7, 9);
      expect(arrow.start.y).toBe(100);
      // Downward (270°) in world space is +y on screen.
      expect(arrow.end.x).toBeCloseTo(arrow.start.x, 9);
      expect(arrow.end.y).toBeCloseTo(arrow.start.y + 30, 9);
    });
  });

  it("interpolates intensity and arrow length for a triangular load", () => {
    const geometry = distributedLoadGeometry(
      resolved({ x1: 0, x2: 2.4, w1: 0, w2: 12, angleDeg: 270 }),
      view(),
    );
    // 2.4 m at 50 px/m = 120 px -> 3 arrows at x = 0, 1.2, 2.4.
    expect(geometry.segmentPx).toBe(120);
    expect(geometry.arrows).toHaveLength(3);
    expect(geometry.arrows.map((arrow) => arrow.x)).toEqual([0, 1.2, 2.4]);
    expect(geometry.arrows[0].intensityNPerM).toBeCloseTo(0, 9);
    expect(geometry.arrows[1].intensityNPerM).toBeCloseTo(6000, 6);
    expect(geometry.arrows[2].intensityNPerM).toBeCloseTo(12000, 6);
    expect(geometry.arrows[0].lengthPx).toBe(14);
    expect(geometry.arrows[1].lengthPx).toBe(22);
    expect(geometry.arrows[2].lengthPx).toBe(30);
    // Envelope top follows the triangular profile: start on the baseline.
    expect(geometry.topStart).toEqual({ x: 100, y: 300 });
    expect(geometry.topEnd).toEqual({ x: 220, y: 300 - (12000 / 1000) * 50 });
  });

  it("keeps the envelope above the baseline and points arrows along a horizontal load", () => {
    const geometry = distributedLoadGeometry(
      resolved({ x1: 2, x2: 4, w1: 5, w2: 5, angleDeg: 0 }),
      view(),
    );
    expect(geometry.baselineStart.x).toBe(200);
    expect(geometry.baselineEnd.x).toBe(300);
    expect(geometry.topStart.y).toBeLessThan(geometry.baselineStart.y);
    expect(geometry.topEnd.y).toBeLessThan(geometry.baselineEnd.y);
    for (const arrow of geometry.arrows) {
      expect(arrow.end.x).toBeCloseTo(arrow.start.x + 30, 9);
      expect(arrow.end.y).toBeCloseTo(arrow.start.y, 9);
    }
  });

  it("points arrows upward on screen for a 90° load", () => {
    const geometry = distributedLoadGeometry(
      resolved({ angleDeg: 90 }),
      view(),
    );
    for (const arrow of geometry.arrows) {
      expect(arrow.end.x).toBeCloseTo(arrow.start.x, 9);
      expect(arrow.end.y).toBeCloseTo(arrow.start.y - 30, 9);
    }
  });

  it("shows endpoint labels only when the segment is at least 84 px wide", () => {
    expect(ENDPOINT_LABEL_MIN_SEGMENT_PX).toBe(84);

    const atThreshold = distributedLoadGeometry(
      resolved({ x1: 0, x2: 6, angleDeg: 270 }),
      view({ pxPerMeter: 14 }),
    );
    expect(atThreshold.segmentPx).toBe(84);
    expect(atThreshold.startLabel).toEqual({
      text: "4 kN/m",
      x: 100 + 2,
      y: atThreshold.topStart.y - 8,
      anchor: "start",
    });
    expect(atThreshold.endLabel).toEqual({
      text: "4 kN/m",
      x: 100 + 84 - 2,
      y: atThreshold.topEnd.y - 8,
      anchor: "end",
    });

    const belowThreshold = distributedLoadGeometry(
      resolved({ x1: 0, x2: 6, angleDeg: 270 }),
      view({ pxPerMeter: 13 }),
    );
    expect(belowThreshold.segmentPx).toBe(78);
    expect(belowThreshold.startLabel).toBeNull();
    expect(belowThreshold.endLabel).toBeNull();
  });

  it("formats distinct endpoint labels for a trapezoidal load and covers arrows in the hit area", () => {
    const geometry = distributedLoadGeometry(
      resolved({ x1: 2, x2: 6, w1: 2, w2: 6, angleDeg: 270 }),
      view(),
    );
    expect(geometry.startLabel?.text).toBe("2 kN/m");
    expect(geometry.endLabel?.text).toBe("6 kN/m");
    // Hit area starts at the envelope top and extends past the arrow tips.
    expect(geometry.hitBounds.y).toBeLessThanOrEqual(geometry.topStart.y);
    expect(geometry.hitBounds.y + geometry.hitBounds.height).toBeGreaterThanOrEqual(
      geometry.topEnd.y + 30,
    );
    expect(geometry.hitBounds.x).toBeLessThanOrEqual(geometry.baselineStart.x);
    expect(geometry.hitBounds.x + geometry.hitBounds.width).toBeGreaterThanOrEqual(
      geometry.baselineEnd.x,
    );
  });
});
