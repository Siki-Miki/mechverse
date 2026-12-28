import { describe, expect, it } from "vitest";
import { analyzeForceSystem, type ResolvedForce } from "../engine/statics";
import {
  DEFAULT_FORCE_SCALE_N,
  FIT_PADDING_PX,
  MAX_FIT_PX_PER_METER,
  MAX_ZOOM_PX_PER_METER,
  MIN_ZOOM_PX_PER_METER,
  WHEEL_LINE_DELTA_PX,
  WHEEL_PAGE_DELTA_PX,
  WHEEL_ZOOM_MAX_FACTOR,
  WHEEL_ZOOM_MIN_FACTOR,
  arrowGeometry,
  chooseForceScale,
  computeFitView,
  computeGrid,
  formatForceScale,
  formatTick,
  momentArcGeometry,
  normalizeWheelDelta,
  screenToWorld,
  wheelZoomFactor,
  worldToScreen,
  zoomViewAt,
  type CanvasSize,
  type CanvasView,
} from "./canvasMath";

function resolve(
  forces: ReadonlyArray<{ magnitude: number; angleDeg: number; x: number; y: number; unit?: "N" | "kN" }>,
): ResolvedForce[] {
  return analyzeForceSystem(
    forces.map((force, index) => ({
      id: `f${index + 1}`,
      unit: force.unit ?? "kN",
      magnitude: force.magnitude,
      angleDeg: force.angleDeg,
      x: force.x,
      y: force.y,
    })),
  ).forces;
}

describe("chooseForceScale", () => {
  it("falls back to the default scale when there is nothing to draw", () => {
    expect(chooseForceScale([])).toBe(DEFAULT_FORCE_SCALE_N);
    expect(chooseForceScale(resolve([{ magnitude: 0, angleDeg: 0, x: 0, y: 0 }]))).toBe(
      DEFAULT_FORCE_SCALE_N,
    );
  });

  it("picks a nice vector scale so the longest arrow spans about 3.25 divisions", () => {
    expect(chooseForceScale(resolve([{ magnitude: 2, angleDeg: 0, x: 0, y: 0 }]))).toBe(1000);
    expect(chooseForceScale(resolve([{ magnitude: 5, angleDeg: 0, x: 0, y: 0 }]))).toBe(2000);
    expect(chooseForceScale(resolve([{ magnitude: 350, unit: "N", angleDeg: 0, x: 0, y: 0 }]))).toBe(200);
  });

  it("uses the largest magnitude in the system", () => {
    const forces = resolve([
      { magnitude: 1, angleDeg: 0, x: 0, y: 0 },
      { magnitude: 12, unit: "kN", angleDeg: 270, x: 4, y: 0 },
      { magnitude: 3, angleDeg: 180, x: 4, y: 0 },
    ]);
    expect(chooseForceScale(forces)).toBe(5000);
  });
});

describe("world/screen mapping", () => {
  const view: CanvasView = { pxPerMeter: 80, originX: 300, originY: 200, forceScale: 1000 };

  it("maps world metres to screen pixels with y pointing up", () => {
    expect(worldToScreen(view, 0, 0)).toEqual({ x: 300, y: 200 });
    expect(worldToScreen(view, 2, 1)).toEqual({ x: 460, y: 120 });
    expect(worldToScreen(view, -1.5, -2)).toEqual({ x: 180, y: 360 });
  });

  it("round-trips screen and world coordinates", () => {
    for (const [x, y] of [
      [0, 0],
      [2.5, -1.25],
      [-4, 3],
    ]) {
      const screen = worldToScreen(view, x, y);
      const world = screenToWorld(view, screen.x, screen.y);
      expect(world.x).toBeCloseTo(x, 12);
      expect(world.y).toBeCloseTo(y, 12);
    }
  });
});

describe("computeFitView", () => {
  it("centres the origin when there are no forces", () => {
    const size: CanvasSize = { width: 500, height: 400 };
    const view = computeFitView([], null, size);
    expect(view.originX).toBe(250);
    expect(view.originY).toBe(200);
    expect(view.forceScale).toBe(DEFAULT_FORCE_SCALE_N);
    expect(Number.isFinite(view.pxPerMeter)).toBe(true);
  });

  it("fits a single horizontal force with padding on the limiting axis", () => {
    const forces = resolve([{ magnitude: 2, angleDeg: 0, x: 0, y: 0 }]);
    const size: CanvasSize = { width: 600, height: 400 };
    const view = computeFitView(forces, null, size);
    // forceScale = 1 kN/div, so the 2 kN arrow spans 2 divisions.
    expect(view.forceScale).toBe(1000);
    const available = size.width - FIT_PADDING_PX * 2;
    expect(view.pxPerMeter).toBeCloseTo(available / 2, 10);
    const start = worldToScreen(view, 0, 0);
    const tip = worldToScreen(view, 2, 0);
    expect(start.x).toBeCloseTo(FIT_PADDING_PX, 10);
    expect(tip.x).toBeCloseTo(size.width - FIT_PADDING_PX, 10);
    expect(start.y).toBeCloseTo(size.height / 2, 10);
  });

  it("keeps every application point, arrow tip and the resultant inside the padded frame", () => {
    const forces = resolve([
      { magnitude: 5, angleDeg: 0, x: 0, y: 0 },
      { magnitude: 4, angleDeg: 90, x: 2, y: 0 },
      { magnitude: 3, angleDeg: 210, x: 1, y: 2 },
    ]);
    const size: CanvasSize = { width: 720, height: 480 };
    const analysis = analyzeForceSystem(
      forces.map((force) => ({
        id: force.id,
        magnitude: force.magnitudeN,
        unit: "N" as const,
        angleDeg: force.angleDeg,
        x: force.x,
        y: force.y,
      })),
    );
    const view = computeFitView(forces, { rx: analysis.rx, ry: analysis.ry }, size);
    const scale = view.forceScale;
    const points: Array<[number, number]> = [
      [0, 0],
      [analysis.rx / scale, analysis.ry / scale],
    ];
    for (const force of forces) {
      points.push([force.x, force.y]);
      points.push([force.x + force.fx / scale, force.y + force.fy / scale]);
    }

    const min = FIT_PADDING_PX - 0.01;
    const maxX = size.width - FIT_PADDING_PX + 0.01;
    const maxY = size.height - FIT_PADDING_PX + 0.01;
    for (const [x, y] of points) {
      const screen = worldToScreen(view, x, y);
      expect(screen.x).toBeGreaterThanOrEqual(min);
      expect(screen.x).toBeLessThanOrEqual(maxX);
      expect(screen.y).toBeGreaterThanOrEqual(min);
      expect(screen.y).toBeLessThanOrEqual(maxY);
    }
  });

  it("fits the pure couple symmetrically on the canvas centreline", () => {
    const forces = resolve([
      { magnitude: 2, angleDeg: 0, x: 0, y: 1 },
      { magnitude: 2, angleDeg: 180, x: 0, y: -1 },
    ]);
    const size: CanvasSize = { width: 493, height: 410 };
    const view = computeFitView(forces, null, size);
    expect(view.forceScale).toBe(1000);
    expect(view.pxPerMeter).toBeCloseTo((493 - 116) / 4, 10);
    expect(view.originX).toBeCloseTo(246.5, 10);
    expect(view.originY).toBeCloseTo(205, 10);
    // F1 tip at (2, 1) and F2 tip at (-2, -1) sit inside the padding.
    const tip1 = worldToScreen(view, 2, 1);
    const tip2 = worldToScreen(view, -2, -1);
    expect(tip1.x).toBeCloseTo(493 - FIT_PADDING_PX, 10);
    expect(tip2.x).toBeCloseTo(FIT_PADDING_PX, 10);
    expect(tip1.y).toBeCloseTo(205 - view.pxPerMeter, 10);
    expect(tip2.y).toBeCloseTo(205 + view.pxPerMeter, 10);
  });

  it("clamps the scale for extreme force magnitudes", () => {
    const tiny = resolve([{ magnitude: 0.001, unit: "N", angleDeg: 0, x: 0, y: 0 }]);
    const tinyView = computeFitView(tiny, null, { width: 600, height: 400 });
    expect(tinyView.pxPerMeter).toBeLessThanOrEqual(MAX_FIT_PX_PER_METER);

    const huge = resolve([
      { magnitude: 1e9, angleDeg: 0, x: 200, y: 200 },
      { magnitude: 1e9, angleDeg: 0, x: -200, y: -200 },
    ]);
    const hugeView = computeFitView(huge, null, { width: 600, height: 400 });
    expect(hugeView.pxPerMeter).toBeGreaterThan(0);
    expect(Number.isFinite(hugeView.originX)).toBe(true);
    expect(Number.isFinite(hugeView.originY)).toBe(true);
  });
});

describe("zoomViewAt", () => {
  const view: CanvasView = { pxPerMeter: 50, originX: 200, originY: 300, forceScale: 1000 };

  it("keeps the world point under the anchor fixed", () => {
    const anchorX = 350;
    const anchorY = 120;
    const before = screenToWorld(view, anchorX, anchorY);
    const zoomed = zoomViewAt(view, anchorX, anchorY, 1.5);
    expect(zoomed.pxPerMeter).toBeCloseTo(75, 10);
    expect(zoomed.forceScale).toBe(1000);
    const after = screenToWorld(zoomed, anchorX, anchorY);
    expect(after.x).toBeCloseTo(before.x, 10);
    expect(after.y).toBeCloseTo(before.y, 10);
  });

  it("clamps zoom to the supported range", () => {
    expect(zoomViewAt(view, 100, 100, 1e9).pxPerMeter).toBe(MAX_ZOOM_PX_PER_METER);
    expect(zoomViewAt(view, 100, 100, 1e-9).pxPerMeter).toBe(MIN_ZOOM_PX_PER_METER);
  });
});

describe("wheel zoom", () => {
  it("normalises pixel, line and page wheel deltas", () => {
    expect(normalizeWheelDelta(100, 0)).toBe(100);
    expect(normalizeWheelDelta(2, 1)).toBe(2 * WHEEL_LINE_DELTA_PX);
    expect(normalizeWheelDelta(1, 2)).toBe(WHEEL_PAGE_DELTA_PX);
    expect(normalizeWheelDelta(Number.NaN)).toBe(0);
    expect(normalizeWheelDelta(Number.POSITIVE_INFINITY, 1)).toBe(0);
  });

  it("zooms in on negative deltas, zooms out on positive deltas and clamps extremes", () => {
    expect(wheelZoomFactor(0)).toBe(1);
    expect(wheelZoomFactor(-100)).toBeGreaterThan(1);
    expect(wheelZoomFactor(100)).toBeLessThan(1);
    expect(wheelZoomFactor(-100, 0)).toBeCloseTo(
      wheelZoomFactor(-100 / WHEEL_LINE_DELTA_PX, 1),
      10,
    );
    expect(wheelZoomFactor(-1e9)).toBe(WHEEL_ZOOM_MAX_FACTOR);
    expect(wheelZoomFactor(1e9)).toBe(WHEEL_ZOOM_MIN_FACTOR);
  });
});

describe("computeGrid", () => {
  const size: CanvasSize = { width: 600, height: 400 };
  const view: CanvasView = { pxPerMeter: 100, originX: 300, originY: 200, forceScale: 1000 };

  it("produces a nice spacing and covers the visible world range", () => {
    const grid = computeGrid(view, size);
    expect(grid.step).toBe(0.5);
    expect(grid.vertical.some((line) => line.world === 0)).toBe(true);
    expect(grid.horizontal.some((line) => line.world === 0)).toBe(true);
    for (const line of grid.vertical) {
      expect(line.position).toBeGreaterThanOrEqual(-1e-9);
      expect(line.position).toBeLessThanOrEqual(size.width + 1e-9);
    }
    for (const line of grid.horizontal) {
      expect(line.position).toBeGreaterThanOrEqual(-1e-9);
      expect(line.position).toBeLessThanOrEqual(size.height + 1e-9);
    }
    expect(grid.vertical.length).toBeGreaterThan(5);
    expect(grid.horizontal.length).toBeGreaterThan(5);
  });

  it("marks every fifth line as major and skips duplicate zero lines", () => {
    const grid = computeGrid(view, size);
    const worlds = grid.vertical.map((line) => line.world);
    expect(new Set(worlds).size).toBe(worlds.length);
    const zero = grid.vertical.find((line) => line.world === 0);
    expect(zero).toMatchObject({ position: 300, major: true });
    const half = grid.vertical.find((line) => line.world === 0.5);
    expect(half).toMatchObject({ position: 350, major: false });
    const twoAndHalf = grid.vertical.find((line) => line.world === 2.5);
    expect(twoAndHalf).toMatchObject({ position: 550, major: true });
  });

  it("handles a view panned away from the origin", () => {
    const panned: CanvasView = { ...view, originX: 5000, originY: -4000 };
    const grid = computeGrid(panned, size);
    expect(grid.vertical.length).toBeGreaterThan(0);
    expect(grid.vertical.some((line) => line.world === 0)).toBe(false);
    // No floating point debris like 0.30000000000000004 in world coordinates.
    for (const line of grid.vertical) {
      expect(String(line.world).length).toBeLessThanOrEqual(8);
    }
  });
});

describe("arrowGeometry", () => {
  it("returns null for zero-length or sub-pixel arrows", () => {
    expect(arrowGeometry({ x: 10, y: 10 }, { x: 10, y: 10 })).toBeNull();
    expect(arrowGeometry({ x: 10, y: 10 }, { x: 10.4, y: 10 })).toBeNull();
  });

  it("builds a shaft end, unit direction and three-point arrowhead", () => {
    const arrow = arrowGeometry({ x: 10, y: 20 }, { x: 110, y: 20 });
    expect(arrow).not.toBeNull();
    if (!arrow) return;
    expect(arrow.length).toBeCloseTo(100, 10);
    expect(arrow.ux).toBeCloseTo(1, 10);
    expect(arrow.uy).toBeCloseTo(0, 10);
    // Arrowhead length caps at 15 px on long arrows.
    expect(arrow.shaftEnd.x).toBeCloseTo(110 - 15 * 0.9, 10);
    expect(arrow.shaftEnd.y).toBeCloseTo(20, 10);
    const vertices = arrow.headPoints.split(" ").map((pair) => pair.split(",").map(Number));
    expect(vertices).toHaveLength(3);
    expect(vertices[0][0]).toBeCloseTo(110, 6);
    expect(vertices[0][1]).toBeCloseTo(20, 6);
    // Both wings sit on the arrow axis behind the tip.
    expect(vertices[1][0]).toBeCloseTo(95, 6);
    expect(vertices[2][0]).toBeCloseTo(95, 6);
    expect(vertices[1][1] - vertices[2][1]).toBeCloseTo(15 * 0.42 * 2, 6);
  });

  it("scales the head down for short arrows", () => {
    const arrow = arrowGeometry({ x: 0, y: 0 }, { x: 12, y: 0 });
    expect(arrow).not.toBeNull();
    if (!arrow) return;
    // Head length has a 6 px floor, so the 12 px arrow keeps a short shaft.
    expect(arrow.shaftEnd.x).toBeCloseTo(12 - 6 * 0.9, 10);
  });
});

describe("momentArcGeometry", () => {
  it("draws a counterclockwise arc for positive moments and clockwise for negative", () => {
    const ccw = momentArcGeometry(100, 100, 40, true);
    const cw = momentArcGeometry(100, 100, 40, false);
    expect(ccw.path).toBe("M 122.94 132.77 A 40 40 0 1 0 62.41 113.68");
    expect(cw.path).toBe("M 122.94 67.23 A 40 40 0 1 1 62.41 86.32");
    expect(ccw.headPoints.split(" ")).toHaveLength(3);
    expect(cw.headPoints.split(" ")).toHaveLength(3);
    expect(cw.headPoints).not.toBe(ccw.headPoints);
    for (const geometry of [ccw, cw]) {
      expect(geometry.path).not.toContain("NaN");
      expect(geometry.headPoints).not.toContain("NaN");
      expect(Number.isFinite(geometry.label.x)).toBe(true);
      expect(Number.isFinite(geometry.label.y)).toBe(true);
      expect(Math.hypot(geometry.label.x - 100, geometry.label.y - 100)).toBeCloseTo(55, 10);
    }
  });
});

describe("formatters", () => {
  it("formats vector scales compactly", () => {
    expect(formatForceScale(2000)).toBe("2 kN");
    expect(formatForceScale(2500)).toBe("2.5 kN");
    expect(formatForceScale(500)).toBe("500 N");
    expect(formatForceScale(250)).toBe("250 N");
  });

  it("formats tick labels with true minus signs and no floating noise", () => {
    expect(formatTick(0.5)).toBe("0.5");
    expect(formatTick(-0.5)).toBe("−0.5");
    expect(formatTick(1)).toBe("1");
    expect(formatTick(0.1 + 0.2)).toBe("0.3");
    expect(formatTick(-2.0000000000000004)).toBe("−2");
    expect(formatTick(1e6)).toBe("1.0e+6");
  });
});

describe("fit view with supports and reactions", () => {
  it("includes extra magnitudes when choosing the vector scale", () => {
    const forces = resolve([{ magnitude: 2, angleDeg: 270, x: 2, y: 0 }]);
    expect(chooseForceScale(forces)).toBe(1000);
    expect(chooseForceScale(forces, [8000])).toBe(5000);
    expect(chooseForceScale(forces, [0])).toBe(1000);
  });

  it("keeps support points and reaction arrow tips inside the padded frame", () => {
    const forces = resolve([{ magnitude: 10, angleDeg: 270, x: 3, y: 0 }]);
    const size: CanvasSize = { width: 700, height: 500 };
    const view = computeFitView(forces, null, size, {
      points: [
        { x: 0, y: 0 },
        { x: 6, y: 0 },
      ],
      vectors: [
        { x: 0, y: 0, fx: 0, fy: 10000 },
        { x: 6, y: 0, fx: 0, fy: 10000 },
      ],
      magnitudes: [10000],
    });
    expect(view.forceScale).toBe(5000);

    const points: Array<[number, number]> = [
      [0, 0],
      [6, 0],
      [3, -2],
      [0, 2],
      [6, 2],
    ];
    const min = FIT_PADDING_PX - 0.01;
    for (const [x, y] of points) {
      const screen = worldToScreen(view, x, y);
      expect(screen.x).toBeGreaterThanOrEqual(min);
      expect(screen.x).toBeLessThanOrEqual(size.width - FIT_PADDING_PX + 0.01);
      expect(screen.y).toBeGreaterThanOrEqual(min);
      expect(screen.y).toBeLessThanOrEqual(size.height - FIT_PADDING_PX + 0.01);
    }
  });
});

describe("fit view with distributed loads", () => {
  it("fits a uniform envelope above the x-axis inside the padded frame", () => {
    const size: CanvasSize = { width: 800, height: 600 };
    const view = computeFitView([], null, size, {
      distributed: [{ x1: 0, x2: 6, w1NPerM: 4000, w2NPerM: 4000 }],
    });
    // W = 4 kN/m × 6 m = 24 kN drives the scale: 10 kN per division.
    expect(view.forceScale).toBe(10000);
    expect(view.pxPerMeter).toBeCloseTo(114, 6);
    const baseline = worldToScreen(view, 0, 0);
    const envelopeTop = worldToScreen(view, 6, 4000 / view.forceScale);
    expect(baseline.x).toBeCloseTo(58, 6);
    expect(baseline.y).toBeCloseTo(322.8, 6);
    expect(envelopeTop.x).toBeCloseTo(742, 6);
    expect(envelopeTop.y).toBeCloseTo(277.2, 6);
    // Envelope height in pixels follows w / forceScale.
    expect(baseline.y - envelopeTop.y).toBeCloseTo(
      (4000 / view.forceScale) * view.pxPerMeter,
      6,
    );
  });

  it("includes each end's own envelope height", () => {
    const size: CanvasSize = { width: 800, height: 600 };
    const view = computeFitView([], null, size, {
      distributed: [{ x1: 0, x2: 4, w1NPerM: 2000, w2NPerM: 6000 }],
    });
    // W = (2 + 6) / 2 kN/m × 4 m = 16 kN; peak intensity is 6 kN/m.
    expect(view.forceScale).toBe(5000);
    expect(view.pxPerMeter).toBeCloseTo(171, 6);
    for (const point of [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 2000 / view.forceScale },
      { x: 4, y: 6000 / view.forceScale },
    ]) {
      const screen = worldToScreen(view, point.x, point.y);
      expect(screen.x).toBeGreaterThanOrEqual(FIT_PADDING_PX - 0.01);
      expect(screen.x).toBeLessThanOrEqual(size.width - FIT_PADDING_PX + 0.01);
      expect(screen.y).toBeGreaterThanOrEqual(FIT_PADDING_PX - 0.01);
      expect(screen.y).toBeLessThanOrEqual(size.height - FIT_PADDING_PX + 0.01);
    }
    // Heights 0.4 m and 1.2 m at w / forceScale keep both ends distinct.
    expect(worldToScreen(view, 0, 0.4).y).toBeCloseTo(334.2, 6);
    expect(worldToScreen(view, 4, 1.2).y).toBeCloseTo(197.4, 6);
  });

  it("scales high-intensity distributed-only loads from their equivalent resultant", () => {
    const size: CanvasSize = { width: 800, height: 600 };
    const load = { x1: 0, x2: 6, w1NPerM: 100000, w2NPerM: 100000 };
    // 100 kN/m over 6 m → W = 600 kN acting downward at the midpoint.
    const view = computeFitView([], { rx: 0, ry: -600000 }, size, {
      distributed: [load],
    });
    // The 600 kN equivalent resultant drives the scale: 200 kN per division.
    expect(view.forceScale).toBe(200000);
    expect(view.pxPerMeter).toBeCloseTo(114, 6);
    const baselineStart = worldToScreen(view, 0, 0);
    const baselineEnd = worldToScreen(view, 6, 0);
    expect(baselineStart.x).toBeCloseTo(FIT_PADDING_PX, 6);
    expect(baselineEnd.x).toBeCloseTo(size.width - FIT_PADDING_PX, 6);
    // The 6 m beam keeps the full padded width instead of collapsing.
    expect(baselineEnd.x - baselineStart.x).toBeGreaterThan(600);
    // Envelope height follows the chosen force scale and stays inside the frame.
    const envelopeTop = worldToScreen(view, 0, load.w1NPerM / view.forceScale);
    expect(baselineStart.y - envelopeTop.y).toBeCloseTo(0.5 * view.pxPerMeter, 6);
    expect(envelopeTop.y).toBeGreaterThanOrEqual(FIT_PADDING_PX - 0.01);
    // The equivalent resultant tip also stays inside the padded frame.
    const resultantTip = worldToScreen(view, 0, -600000 / view.forceScale);
    expect(resultantTip.y).toBeGreaterThanOrEqual(FIT_PADDING_PX - 0.01);
    expect(resultantTip.y).toBeLessThanOrEqual(
      size.height - FIT_PADDING_PX + 0.01,
    );
  });

  it("leaves the view unchanged for an empty distributed list", () => {
    const size: CanvasSize = { width: 700, height: 500 };
    const forces = resolve([{ magnitude: 4, angleDeg: 270, x: 1, y: 0 }]);
    expect(
      computeFitView(forces, null, size, { distributed: [] }),
    ).toEqual(computeFitView(forces, null, size));
  });
});
