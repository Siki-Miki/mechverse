import { describe, expect, it } from "vitest";
import {
  analyzeForceSystem,
  degreesToRadians,
  fromNewtons,
  InvalidForceError,
  MAX_MAGNITUDE_N,
  normalizeDegrees,
  radiansToDegrees,
  resolveForce,
  toNewtons,
  UNIT_TO_NEWTONS,
  validateForceInput,
  type EquivalentForceContribution,
  type ForceInput,
  type ForceSpec,
  type ForceUnit,
} from "./statics";

function spec(overrides: Partial<ForceSpec> = {}): ForceSpec {
  return { magnitude: 1, unit: "kN", angleDeg: 0, x: 0, y: 0, ...overrides };
}

function force(id: string, overrides: Partial<ForceSpec> = {}): ForceInput {
  return { id, ...spec(overrides) };
}

describe("unit conversion", () => {
  it("converts N and kN to newtons", () => {
    expect(UNIT_TO_NEWTONS.N).toBe(1);
    expect(UNIT_TO_NEWTONS.kN).toBe(1000);
    expect(toNewtons(250, "N")).toBe(250);
    expect(toNewtons(2.5, "kN")).toBe(2500);
    expect(toNewtons(0, "kN")).toBe(0);
  });

  it("converts newtons back to the display unit", () => {
    expect(fromNewtons(2500, "kN")).toBe(2.5);
    expect(fromNewtons(2500, "N")).toBe(2500);
    expect(fromNewtons(-1500, "kN")).toBe(-1.5);
  });
});

describe("angle helpers", () => {
  it("converts degrees to radians using the exact π/180 factor", () => {
    expect(degreesToRadians(0)).toBe(0);
    expect(degreesToRadians(30)).toBeCloseTo(Math.PI / 6, 15);
    expect(degreesToRadians(45)).toBeCloseTo(Math.PI / 4, 15);
    expect(degreesToRadians(90)).toBeCloseTo(Math.PI / 2, 15);
    expect(degreesToRadians(180)).toBeCloseTo(Math.PI, 15);
    expect(degreesToRadians(360)).toBeCloseTo(2 * Math.PI, 14);
    expect(degreesToRadians(-90)).toBeCloseTo(-Math.PI / 2, 15);
  });

  it("converts radians to degrees", () => {
    expect(radiansToDegrees(Math.PI)).toBeCloseTo(180, 12);
    expect(radiansToDegrees(Math.PI / 2)).toBeCloseTo(90, 12);
    expect(radiansToDegrees(-Math.PI / 2)).toBeCloseTo(-90, 12);
    expect(radiansToDegrees(Math.atan2(1, 1))).toBeCloseTo(45, 12);
  });

  it("round-trips degrees through radians", () => {
    for (const deg of [-720, -123.456, -1, 0, 0.5, 37.25, 180, 359.999, 720.5]) {
      expect(radiansToDegrees(degreesToRadians(deg))).toBeCloseTo(deg, 10);
    }
  });

  it("normalises angles into [0, 360)", () => {
    expect(normalizeDegrees(0)).toBe(0);
    expect(normalizeDegrees(30)).toBe(30);
    expect(normalizeDegrees(360)).toBe(0);
    expect(normalizeDegrees(370)).toBe(10);
    expect(normalizeDegrees(750)).toBe(30);
    expect(normalizeDegrees(-90)).toBe(270);
    expect(normalizeDegrees(-450)).toBe(270);
    expect(normalizeDegrees(-360)).toBe(0);
    expect(normalizeDegrees(-720)).toBe(0);
    expect(normalizeDegrees(540)).toBe(180);
  });

  it("never returns negative zero", () => {
    expect(Object.is(normalizeDegrees(-360), 0)).toBe(true);
    expect(Object.is(normalizeDegrees(-0), 0)).toBe(true);
    expect(Object.is(normalizeDegrees(0), 0)).toBe(true);
  });
});

describe("resolveForce", () => {
  it("resolves cardinal directions exactly", () => {
    const right = resolveForce(force("f", { magnitude: 100, unit: "N", angleDeg: 0 }));
    expect(right.fx).toBeCloseTo(100, 10);
    expect(right.fy).toBeCloseTo(0, 10);
    expect(right.magnitudeN).toBe(100);
    expect(right.angleDeg).toBe(0);

    const up = resolveForce(force("f", { magnitude: 100, unit: "N", angleDeg: 90 }));
    expect(up.fx).toBeCloseTo(0, 10);
    expect(up.fy).toBeCloseTo(100, 10);

    const left = resolveForce(force("f", { magnitude: 100, unit: "N", angleDeg: 180 }));
    expect(left.fx).toBeCloseTo(-100, 10);
    expect(left.fy).toBeCloseTo(0, 10);

    const down = resolveForce(force("f", { magnitude: 100, unit: "N", angleDeg: 270 }));
    expect(down.fx).toBeCloseTo(0, 10);
    expect(down.fy).toBeCloseTo(-100, 10);
  });

  it("uses counterclockwise-positive angles measured from +x", () => {
    const at30 = resolveForce(force("f", { magnitude: 5, unit: "kN", angleDeg: 30 }));
    expect(at30.magnitudeN).toBe(5000);
    expect(at30.fx).toBeCloseTo(5000 * Math.cos(Math.PI / 6), 9);
    expect(at30.fy).toBeCloseTo(2500, 9);

    const at210 = resolveForce(force("f", { magnitude: 3, unit: "kN", angleDeg: 210 }));
    expect(at210.fx).toBeCloseTo(-3000 * Math.cos(Math.PI / 6), 9);
    expect(at210.fy).toBeCloseTo(-1500, 9);
  });

  it("normalises negative and >360° angles", () => {
    const negative = resolveForce(force("f", { magnitude: 10, unit: "N", angleDeg: -90 }));
    expect(negative.angleDeg).toBe(270);
    expect(negative.fy).toBeCloseTo(-10, 10);

    const fullTurn = resolveForce(force("f", { magnitude: 10, unit: "N", angleDeg: 390 }));
    expect(fullTurn.angleDeg).toBe(30);
    expect(fullTurn.fx).toBeCloseTo(10 * Math.cos(Math.PI / 6), 10);
  });

  it("computes the moment contribution with Mz = x·Fy − y·Fx (CCW positive)", () => {
    // +y force applied on the +x side rotates CCW -> positive moment.
    const ccw = resolveForce(force("f", { magnitude: 100, unit: "N", angleDeg: 90, x: 3, y: 0 }));
    expect(ccw.momentZ).toBeCloseTo(300, 10);

    // +x force applied above the origin rotates CW -> negative moment.
    const cw = resolveForce(force("f", { magnitude: 100, unit: "N", angleDeg: 0, x: 0, y: 2 }));
    expect(cw.momentZ).toBeCloseTo(-200, 10);

    const combined = resolveForce(
      force("f", { magnitude: 2, unit: "kN", angleDeg: 30, x: 1.5, y: -2 }),
    );
    const fx = 2000 * Math.cos(Math.PI / 6);
    const fy = 1000;
    expect(combined.momentZ).toBeCloseTo(1.5 * fy - -2 * fx, 9);
    expect(combined.momentZ).toBeCloseTo(4964.101615137754, 8);
  });

  it("has zero moment when the line of action passes through the origin", () => {
    const onAxis = resolveForce(force("f", { magnitude: 4, unit: "kN", angleDeg: 0, x: 0, y: 0 }));
    expect(onAxis.momentZ).toBe(0);

    const alongDirection = resolveForce(
      force("f", { magnitude: 50, unit: "N", angleDeg: 45, x: 2, y: 2 }),
    );
    expect(alongDirection.momentZ).toBeCloseTo(0, 10);
  });

  it("handles zero magnitude safely", () => {
    const zero = resolveForce(force("f", { magnitude: 0, unit: "kN", angleDeg: 123, x: 4, y: -1 }));
    expect(zero.magnitudeN).toBe(0);
    expect(zero.fx).toBe(0);
    expect(zero.fy).toBe(0);
    expect(zero.momentZ).toBe(0);
    expect(Number.isNaN(zero.fx)).toBe(false);
    expect(Number.isNaN(zero.fy)).toBe(false);
    expect(Number.isNaN(zero.momentZ)).toBe(false);
  });
});

describe("analyzeForceSystem", () => {
  it("returns a zeroed, safe result for an empty system", () => {
    const result = analyzeForceSystem([]);
    expect(result.forces).toEqual([]);
    expect(result.rx).toBe(0);
    expect(result.ry).toBe(0);
    expect(result.resultantMagnitude).toBe(0);
    expect(result.resultantDirectionDeg).toBeNull();
    expect(result.momentAboutOrigin).toBe(0);
    expect(result.isZeroResultant).toBe(true);
    expect(result.isZeroMoment).toBe(true);
    expect(result.lineOfActionOffsetM).toBeNull();
    expect(result.lineOfActionDistanceM).toBeNull();
  });

  it("sums components of a 3-4-5 right-angle system", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 3, unit: "kN", angleDeg: 0 }),
      force("f2", { magnitude: 4, unit: "kN", angleDeg: 90 }),
    ]);
    expect(result.rx).toBeCloseTo(3000, 9);
    expect(result.ry).toBeCloseTo(4000, 9);
    expect(result.resultantMagnitude).toBeCloseTo(5000, 8);
    expect(result.resultantDirectionDeg).toBeCloseTo(53.13010235415598, 8);
    expect(result.momentAboutOrigin).toBeCloseTo(0, 8);
    expect(result.isZeroResultant).toBe(false);
    expect(result.isZeroMoment).toBe(true);
    expect(result.lineOfActionOffsetM).toBe(0);
    expect(result.lineOfActionDistanceM).toBe(0);
  });

  it("resolves a mixed three-force system in two different units", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 5, unit: "kN", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 4, unit: "kN", angleDeg: 90, x: 2, y: 0 }),
      force("f3", { magnitude: 3000, unit: "N", angleDeg: 210, x: 1, y: 2 }),
    ]);

    expect(result.rx).toBeCloseTo(2401.923788646684, 8);
    expect(result.ry).toBeCloseTo(2500, 8);
    expect(result.resultantMagnitude).toBeCloseTo(3466.8772528699137, 7);
    expect(result.resultantDirectionDeg).toBeCloseTo(46.14620373133539, 8);
    expect(result.momentAboutOrigin).toBeCloseTo(11696.152422706633, 7);

    expect(result.forces).toHaveLength(3);
    expect(result.forces[0].momentZ).toBeCloseTo(0, 8);
    expect(result.forces[1].momentZ).toBeCloseTo(8000, 8);
    expect(result.forces[2].momentZ).toBeCloseTo(3696.152422706632, 7);

    const sumOfForceMoments = result.forces.reduce((sum, f) => sum + f.momentZ, 0);
    expect(result.momentAboutOrigin).toBeCloseTo(sumOfForceMoments, 9);
  });

  it("gives identical results for equivalent magnitudes in N and kN", () => {
    const inKn = analyzeForceSystem([
      force("a", { magnitude: 2.5, unit: "kN", angleDeg: 35, x: 1.2, y: -0.4 }),
      force("b", { magnitude: 0.75, unit: "kN", angleDeg: 200, x: -0.5, y: 1.8 }),
    ]);
    const inN = analyzeForceSystem([
      force("a", { magnitude: 2500, unit: "N", angleDeg: 35, x: 1.2, y: -0.4 }),
      force("b", { magnitude: 750, unit: "N", angleDeg: 200, x: -0.5, y: 1.8 }),
    ]);

    expect(inN.rx).toBeCloseTo(inKn.rx, 9);
    expect(inN.ry).toBeCloseTo(inKn.ry, 9);
    expect(inN.resultantMagnitude).toBeCloseTo(inKn.resultantMagnitude, 9);
    expect(inN.resultantDirectionDeg).toBeCloseTo(inKn.resultantDirectionDeg!, 10);
    expect(inN.momentAboutOrigin).toBeCloseTo(inKn.momentAboutOrigin, 9);
  });

  it.each([
    { name: "first quadrant", fx: 3, fy: 4, expected: 53.13010235415598 },
    { name: "second quadrant", fx: -3, fy: 4, expected: 126.86989764584402 },
    { name: "third quadrant", fx: -3, fy: -4, expected: 233.13010235415598 },
    { name: "fourth quadrant", fx: 3, fy: -4, expected: 306.86989764584405 },
    { name: "positive x-axis", fx: 5, fy: 0, expected: 0 },
    { name: "positive y-axis", fx: 0, fy: 5, expected: 90 },
    { name: "negative x-axis", fx: -5, fy: 0, expected: 180 },
    { name: "negative y-axis", fx: 0, fy: -5, expected: 270 },
  ])("reports the resultant direction in the $name", ({ fx, fy, expected }) => {
    const magnitude = Math.hypot(fx, fy);
    const angleDeg = radiansToDegrees(Math.atan2(fy, fx));
    const result = analyzeForceSystem([
      force("f", { magnitude, unit: "N", angleDeg }),
    ]);
    expect(result.resultantDirectionDeg).toBeCloseTo(expected, 9);
    expect(result.resultantDirectionDeg).toBeGreaterThanOrEqual(0);
    expect(result.resultantDirectionDeg).toBeLessThan(360);
  });

  it("returns a null direction for a zero resultant", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 5, unit: "kN", angleDeg: 90 }),
      force("f2", { magnitude: 5, unit: "kN", angleDeg: 270 }),
    ]);
    expect(result.resultantMagnitude).toBeCloseTo(0, 9);
    expect(result.isZeroResultant).toBe(true);
    expect(result.resultantDirectionDeg).toBeNull();
  });

  it("detects a pure couple: zero resultant with a non-zero moment", () => {
    // 2 kN to the right at y = +1 m, 2 kN to the left at y = -1 m -> 4 kN·m CW.
    const clockwise = analyzeForceSystem([
      force("f1", { magnitude: 2, unit: "kN", angleDeg: 0, x: 0, y: 1 }),
      force("f2", { magnitude: 2, unit: "kN", angleDeg: 180, x: 0, y: -1 }),
    ]);
    expect(clockwise.isZeroResultant).toBe(true);
    expect(clockwise.resultantMagnitude).toBeCloseTo(0, 9);
    expect(clockwise.resultantDirectionDeg).toBeNull();
    expect(clockwise.momentAboutOrigin).toBeCloseTo(-4000, 8);
    expect(clockwise.isZeroMoment).toBe(false);
    // A pure couple has no resultant line of action.
    expect(clockwise.lineOfActionOffsetM).toBeNull();
    expect(clockwise.lineOfActionDistanceM).toBeNull();

    // Mirror the couple across the origin -> +4 kN·m CCW.
    const counterClockwise = analyzeForceSystem([
      force("f1", { magnitude: 2, unit: "kN", angleDeg: 0, x: 0, y: -1 }),
      force("f2", { magnitude: 2, unit: "kN", angleDeg: 180, x: 0, y: 1 }),
    ]);
    expect(counterClockwise.isZeroResultant).toBe(true);
    expect(counterClockwise.momentAboutOrigin).toBeCloseTo(4000, 8);
    expect(counterClockwise.isZeroMoment).toBe(false);
  });

  it("detects equilibrium when both resultant and moment vanish", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 10, unit: "kN", angleDeg: 60, x: 1, y: 1 }),
      force("f2", { magnitude: 10, unit: "kN", angleDeg: 240, x: 1, y: 1 }),
    ]);
    expect(result.isZeroResultant).toBe(true);
    expect(result.isZeroMoment).toBe(true);
    expect(result.resultantDirectionDeg).toBeNull();
    expect(result.resultantMagnitude).toBeCloseTo(0, 10);
    expect(result.momentAboutOrigin).toBeCloseTo(0, 8);
    expect(result.lineOfActionOffsetM).toBeNull();
    expect(result.lineOfActionDistanceM).toBeNull();
  });

  it("treats a balanced three-phase system as zero despite floating-point noise", () => {
    for (const magnitude of [1, 1e3, 1e8]) {
      const result = analyzeForceSystem([
        force("f1", { magnitude, unit: "N", angleDeg: 0 }),
        force("f2", { magnitude, unit: "N", angleDeg: 120 }),
        force("f3", { magnitude, unit: "N", angleDeg: 240 }),
      ]);
      expect(result.isZeroResultant).toBe(true);
      expect(result.resultantDirectionDeg).toBeNull();
      expect(result.isZeroMoment).toBe(true);
    }
  });

  it("still detects a small but real resultant", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 1000, unit: "N", angleDeg: 0 }),
      force("f2", { magnitude: 999.99, unit: "N", angleDeg: 180 }),
    ]);
    expect(result.isZeroResultant).toBe(false);
    expect(result.rx).toBeCloseTo(0.01, 10);
    expect(result.resultantMagnitude).toBeCloseTo(0.01, 10);
    expect(result.resultantDirectionDeg).toBeCloseTo(0, 6);
  });

  it("handles a system containing only zero-magnitude forces", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 0, unit: "kN", angleDeg: 45, x: 2, y: 3 }),
      force("f2", { magnitude: 0, unit: "N", angleDeg: -30, x: -1, y: 5 }),
    ]);
    expect(result.rx).toBe(0);
    expect(result.ry).toBe(0);
    expect(result.resultantMagnitude).toBe(0);
    expect(result.resultantDirectionDeg).toBeNull();
    expect(result.momentAboutOrigin).toBe(0);
    expect(result.isZeroResultant).toBe(true);
    expect(result.isZeroMoment).toBe(true);
    expect(result.lineOfActionOffsetM).toBeNull();
    expect(result.lineOfActionDistanceM).toBeNull();
  });

  it("does not mutate its input and is deterministic", () => {
    const input: ForceInput[] = [
      force("f1", { magnitude: 5, unit: "kN", angleDeg: 30, x: 1, y: 2 }),
      force("f2", { magnitude: 2, unit: "kN", angleDeg: 120, x: -1, y: 0.5 }),
    ];
    const snapshot = structuredClone(input);
    const first = analyzeForceSystem(input);
    const second = analyzeForceSystem(input);

    expect(input).toEqual(snapshot);
    expect(first).toEqual(second);
    expect(first.forces[0].id).toBe("f1");
    expect(first.forces[1].id).toBe("f2");
  });
});

describe("moment about the origin and resultant line of action", () => {
  it("gives Mz = +F·x for an upward 100 kN force offset 2 m on +x", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 100, unit: "kN", angleDeg: 90, x: 2, y: 0 }),
    ]);

    // F1 passes through O; F2 at (2, 0) produces a counterclockwise moment.
    expect(result.forces[0].momentZ).toBeCloseTo(0, 6);
    expect(result.forces[1].momentZ).toBeCloseTo(200_000, 5);
    expect(result.forces[1].fx).toBeCloseTo(0, 6);
    expect(result.forces[1].fy).toBeCloseTo(100_000, 6);

    // The total is the sum of the rows and must not be zeroed by tolerance.
    const rowSum = result.forces.reduce((sum, row) => sum + row.momentZ, 0);
    expect(result.momentAboutOrigin).toBeCloseTo(rowSum, 9);
    expect(result.momentAboutOrigin).toBeCloseTo(200_000, 4); // +200 kN·m
    expect(result.isZeroMoment).toBe(false);

    expect(result.rx).toBeCloseTo(100_000, 6);
    expect(result.ry).toBeCloseTo(100_000, 6);
    expect(result.resultantMagnitude).toBeCloseTo(Math.SQRT2 * 100_000, 5);
    expect(result.resultantDirectionDeg).toBeCloseTo(45, 8);

    // d = Mz / R, with the closest point on the line of action at (1, −1) m.
    expect(result.lineOfActionOffsetM).toBeCloseTo(Math.SQRT2, 8);
    expect(result.lineOfActionDistanceM).toBeCloseTo(Math.SQRT2, 8);
    const d = result.lineOfActionOffsetM ?? 0;
    const ux = result.rx / result.resultantMagnitude;
    const uy = result.ry / result.resultantMagnitude;
    const px = d * uy;
    const py = -d * ux;
    expect(px).toBeCloseTo(1, 6);
    expect(py).toBeCloseTo(-1, 6);
    // The resultant acting at that point reproduces the total moment.
    expect(px * result.ry - py * result.rx).toBeCloseTo(200_000, 4);
  });

  it("flips the sign of Mz and d when the vertical force is offset on −x", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 100, unit: "kN", angleDeg: 90, x: -2, y: 0 }),
    ]);

    expect(result.forces[0].momentZ).toBeCloseTo(0, 6);
    expect(result.forces[1].momentZ).toBeCloseTo(-200_000, 5);
    expect(result.momentAboutOrigin).toBeCloseTo(-200_000, 4); // −200 kN·m, clockwise
    expect(result.isZeroMoment).toBe(false);
    expect(result.lineOfActionOffsetM).toBeCloseTo(-Math.SQRT2, 8);
    expect(result.lineOfActionDistanceM).toBeCloseTo(Math.SQRT2, 8);
  });

  it("gives Mz = −F·y for a rightward force offset on +y", () => {
    const result = analyzeForceSystem([
      force("f", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 2 }),
    ]);

    expect(result.forces[0].momentZ).toBeCloseTo(-200_000, 5);
    expect(result.momentAboutOrigin).toBeCloseTo(-200_000, 4);
    expect(result.isZeroMoment).toBe(false);
    expect(result.resultantMagnitude).toBeCloseTo(100_000, 6);
    expect(result.lineOfActionOffsetM).toBeCloseTo(-2, 8); // d = −200 kN·m / 100 kN
    expect(result.lineOfActionDistanceM).toBeCloseTo(2, 8);
  });

  it("keeps physical moments identical when magnitudes are entered in N or kN", () => {
    const inKn = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 100, unit: "kN", angleDeg: 90, x: 2, y: 0 }),
    ]);
    const inN = analyzeForceSystem([
      force("f1", { magnitude: 100_000, unit: "N", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 100_000, unit: "N", angleDeg: 90, x: 2, y: 0 }),
    ]);

    expect(inN.forces[1].momentZ).toBeCloseTo(inKn.forces[1].momentZ, 5);
    expect(inN.momentAboutOrigin).toBeCloseTo(inKn.momentAboutOrigin, 4);
    expect(inN.momentAboutOrigin).toBeCloseTo(200_000, 4);
    expect(inN.lineOfActionOffsetM).toBeCloseTo(inKn.lineOfActionOffsetM ?? 0, 8);
    expect(inN.isZeroMoment).toBe(false);
  });

  it("sums per-row Mz in N·m for mixed N and kN inputs", () => {
    const result = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 90, x: 2, y: 0 }), // +200 kN·m
      force("f2", { magnitude: 50_000, unit: "N", angleDeg: 180, x: 0, y: -1 }), // −50 kN·m
    ]);

    expect(result.forces[0].momentZ).toBeCloseTo(200_000, 5);
    expect(result.forces[1].momentZ).toBeCloseTo(-50_000, 5);
    const rowSum = result.forces.reduce((sum, row) => sum + row.momentZ, 0);
    expect(result.momentAboutOrigin).toBeCloseTo(rowSum, 9);
    expect(result.momentAboutOrigin).toBeCloseTo(150_000, 4);
    expect(result.isZeroMoment).toBe(false);
  });

  it("reports zero moment and zero offset when the line of action already passes through O", () => {
    // At (0, 2 m) an upward vertical force acts along the y-axis, so r × F = 0.
    const result = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 100, unit: "kN", angleDeg: 90, x: 0, y: 2 }),
    ]);

    expect(result.forces[0].momentZ).toBeCloseTo(0, 6);
    expect(result.forces[1].momentZ).toBeCloseTo(0, 6);
    expect(result.momentAboutOrigin).toBeCloseTo(0, 6);
    expect(result.isZeroMoment).toBe(true);
    expect(result.lineOfActionOffsetM).toBe(0);
    expect(result.lineOfActionDistanceM).toBe(0);
    expect(result.isZeroResultant).toBe(false);
  });

  it("gives a pure couple no line of action and full equilibrium no offset", () => {
    const couple = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 1 }),
      force("f2", { magnitude: 100, unit: "kN", angleDeg: 180, x: 0, y: -1 }),
    ]);
    expect(couple.isZeroResultant).toBe(true);
    expect(couple.isZeroMoment).toBe(false);
    expect(couple.momentAboutOrigin).toBeCloseTo(-200_000, 4);
    expect(couple.lineOfActionOffsetM).toBeNull();
    expect(couple.lineOfActionDistanceM).toBeNull();

    const equilibrium = analyzeForceSystem([
      force("f1", { magnitude: 100, unit: "kN", angleDeg: 0, x: 0, y: 0 }),
      force("f2", { magnitude: 100, unit: "kN", angleDeg: 180, x: 0, y: 0 }),
    ]);
    expect(equilibrium.isZeroResultant).toBe(true);
    expect(equilibrium.isZeroMoment).toBe(true);
    expect(equilibrium.momentAboutOrigin).toBeCloseTo(0, 8);
    expect(equilibrium.lineOfActionOffsetM).toBeNull();
    expect(equilibrium.lineOfActionDistanceM).toBeNull();
  });
});

describe("invalid input handling", () => {
  it("accepts a valid force specification", () => {
    expect(validateForceInput(spec())).toEqual({});
  });

  it("reports structural field errors without throwing", () => {
    const errors = validateForceInput(
      spec({ magnitude: Number.NaN, angleDeg: Number.POSITIVE_INFINITY, x: Number.NaN, y: -Number.POSITIVE_INFINITY }),
    );
    expect(Object.keys(errors).sort()).toEqual(["angleDeg", "magnitude", "x", "y"]);
  });

  it("rejects negative and overly large magnitudes", () => {
    expect(validateForceInput(spec({ magnitude: -1 })).magnitude).toMatch(/negative/i);
    expect(
      validateForceInput(spec({ magnitude: MAX_MAGNITUDE_N + 1, unit: "N" })).magnitude,
    ).toMatch(/range/i);
    expect(
      validateForceInput(spec({ magnitude: MAX_MAGNITUDE_N / 1000, unit: "kN" })).magnitude,
    ).toBeUndefined();
    expect(
      validateForceInput(spec({ magnitude: MAX_MAGNITUDE_N / 1000 + 1, unit: "kN" })).magnitude,
    ).toMatch(/range/i);
  });

  it("rejects unknown units and out-of-range coordinates", () => {
    expect(validateForceInput(spec({ unit: "MN" as ForceUnit })).unit).toMatch(/N or kN/);
    expect(validateForceInput(spec({ x: 1e10 })).x).toMatch(/range/i);
    expect(validateForceInput(spec({ y: -1e10 })).y).toMatch(/range/i);
  });

  it("throws InvalidForceError from resolveForce and analyzeForceSystem", () => {
    const bad = force("bad", { magnitude: Number.NaN });

    expect(() => resolveForce(bad)).toThrow(InvalidForceError);
    try {
      resolveForce(bad);
      expect.unreachable("resolveForce should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidForceError);
      const invalid = error as InvalidForceError;
      expect(invalid.forceId).toBe("bad");
      expect(invalid.errors.magnitude).toBeDefined();
    }

    expect(() =>
      analyzeForceSystem([force("ok", { magnitude: 1 }), bad]),
    ).toThrow(InvalidForceError);
  });
});

describe("equivalent force contributions", () => {
  it("folds equivalents into totals and resultant but keeps forces point-only", () => {
    const equivalent: EquivalentForceContribution = {
      magnitudeN: 24000,
      fx: 0,
      fy: -24000,
      momentZ: -72000,
    };
    const result = analyzeForceSystem(
      [force("f1", { magnitude: 10, unit: "kN", angleDeg: 0, x: 0, y: 0 })],
      [equivalent],
    );

    expect(result.forces).toHaveLength(1);
    expect(result.forces[0].id).toBe("f1");
    expect(result.rx).toBeCloseTo(10000, 9);
    expect(result.ry).toBeCloseTo(-24000, 9);
    expect(result.momentAboutOrigin).toBeCloseTo(-72000, 9);
    expect(result.resultantMagnitude).toBeCloseTo(Math.hypot(10000, -24000), 9);
  });

  it("is identical to omitting the parameter when given an empty list", () => {
    const inputs = [force("f1", { magnitude: 12, angleDeg: 30, x: 2, y: 1 })];
    expect(analyzeForceSystem(inputs, [])).toEqual(analyzeForceSystem(inputs));
  });

  it("can produce a resultant from equivalents alone", () => {
    const result = analyzeForceSystem(
      [],
      [{ magnitudeN: 36000, fx: 0, fy: -36000, momentZ: -144000 }],
    );
    expect(result.forces).toEqual([]);
    expect(result.isZeroResultant).toBe(false);
    expect(result.ry).toBeCloseTo(-36000, 9);
    expect(result.momentAboutOrigin).toBeCloseTo(-144000, 9);
    expect(result.momentAboutOrigin).toBeLessThan(0);
    expect(result.resultantDirectionDeg).toBeCloseTo(270, 9);
    expect(result.lineOfActionOffsetM).toBeCloseTo(-4, 9);
  });

  it("cancels point forces and equivalents into a pure couple when forces balance", () => {
    const result = analyzeForceSystem(
      [force("f1", { magnitude: 10, angleDeg: 90, x: 0, y: 0 })],
      [{ magnitudeN: 10000, fx: 0, fy: -10000, momentZ: -20000 }],
    );
    expect(result.isZeroResultant).toBe(true);
    expect(result.isZeroMoment).toBe(false);
    expect(result.momentAboutOrigin).toBeCloseTo(-20000, 9);
    expect(result.lineOfActionOffsetM).toBeNull();
  });
});
