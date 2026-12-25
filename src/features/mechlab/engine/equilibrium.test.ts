import { describe, expect, it } from "vitest";
import {
  EQUILIBRIUM_ABS_TOLERANCE_N,
  InvalidMomentError,
  InvalidSupportError,
  MAX_SUPPORTS,
  analyzeEquilibrium,
  supportLetter,
  validateSupportInput,
  type AppliedMoment,
  type SupportInput,
} from "./equilibrium";
import {
  InvalidDistributedLoadError,
  type DistributedLoadInput,
  type DistributedLoadUnit,
} from "./distributedLoads";
import type { ForceInput, ForceUnit } from "./statics";

function force(
  id: string,
  magnitude: number,
  angleDeg: number,
  x = 0,
  y = 0,
  unit: ForceUnit = "kN",
): ForceInput {
  return { id, magnitude, unit, angleDeg, x, y };
}

function support(
  id: string,
  type: SupportInput["type"],
  x: number,
  y = 0,
  surfaceAngleDeg = 0,
): SupportInput {
  return { id, type, x, y, surfaceAngleDeg };
}

function moment(id: string, magnitudeNm: number): AppliedMoment {
  return { id, magnitudeNm };
}

function distributed(
  id: string,
  x1: number,
  x2: number,
  w1: number,
  w2: number,
  angleDeg = 270,
  unit: DistributedLoadUnit = "kN/m",
): DistributedLoadInput {
  return { id, x1, x2, w1, w2, unit, angleDeg };
}

function analyze(
  supports: SupportInput[],
  forces: ForceInput[],
  moments: AppliedMoment[] = [],
) {
  return analyzeEquilibrium({ supports, forces, moments });
}

function reaction(result: ReturnType<typeof analyze>, supportId: string) {
  const found = result.reactions?.find((item) => item.supportId === supportId);
  if (!found) throw new Error(`Missing reaction for ${supportId}`);
  return found;
}

describe("pin support reactions", () => {
  it("reports a lone pin as unstable because it cannot resist rotation", () => {
    const result = analyze(
      [support("A", "pin", 0, 0)],
      [force("F1", 3, 0, 0, 0), force("F2", 4, 270, 0, 0)],
    );
    expect(result.classification).toBe("unstable");
    expect(result.stability).toBe("unstable");
    expect(result.status).toBe("unique");
    expect(result.rank).toBe(2);
    expect(result.unknowns).toHaveLength(2);
    expect(reaction(result, "A").rx).toBeCloseTo(-3000, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(4000, 6);
    expect(result.verification?.passes).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/unstable/i);
  });

  it("solves a pin and roller pair", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 6)],
      [force("F1", 3, 0, 3, 0), force("F2", 4, 270, 3, 0)],
    );
    expect(result.classification).toBe("determinate");
    expect(result.stability).toBe("stable");
    expect(result.status).toBe("unique");
    expect(result.reactions).not.toBeNull();
    const a = reaction(result, "A");
    const b = reaction(result, "B");
    expect(a.rx).toBeCloseTo(-3000, 6);
    expect(a.ry).toBeCloseTo(2000, 6);
    expect(b.normalN).toBeCloseTo(2000, 6);
    expect(b.rx).toBeCloseTo(0, 6);
    expect(b.ry).toBeCloseTo(2000, 6);
    expect(result.verification?.passes).toBe(true);
    expect(result.verification?.sumFx).toBeCloseTo(0, 6);
    expect(result.verification?.sumFy).toBeCloseTo(0, 6);
    expect(result.verification?.sumMz).toBeCloseTo(0, 6);
  });
});

describe("roller support reactions", () => {
  it("computes a simply supported beam with two vertical loads", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 6)],
      [force("F1", 12, 270, 2, 0), force("F2", 18, 270, 4, 0)],
    );
    const a = reaction(result, "A");
    const b = reaction(result, "B");
    expect(a.rx).toBeCloseTo(0, 8);
    expect(a.ry).toBeCloseTo(14000, 6);
    expect(b.normalN).toBeCloseTo(16000, 6);
    expect(b.rx).toBeCloseTo(0, 8);
    expect(b.ry).toBeCloseTo(16000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("reports a negative roller reaction when the load would lift the beam", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 4)],
      [force("F", 10, 90, 6, 0)],
    );
    const b = reaction(result, "B");
    expect(b.normalN).toBeCloseTo(-15000, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(5000, 6);
    expect(result.verification?.passes).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/pull/i);
  });
});

describe("fixed support reactions", () => {
  it("solves cantilever reactions including the reaction moment", () => {
    const result = analyze(
      [support("A", "fixed", 0)],
      [force("F1", 12, 270, 4, 0), force("F2", 3, 180, 4, 0)],
      [moment("M1", -4000)],
    );
    expect(result.classification).toBe("determinate");
    expect(result.unknowns).toHaveLength(3);
    const a = reaction(result, "A");
    expect(a.rx).toBeCloseTo(3000, 6);
    expect(a.ry).toBeCloseTo(12000, 6);
    expect(a.momentZ).toBeCloseTo(52000, 6);
    expect(result.verification?.passes).toBe(true);
    expect(result.verification?.sumMz).toBeCloseTo(0, 6);
  });

  it("keeps reaction moments in N·m when loads are entered in N", () => {
    const result = analyze(
      [support("A", "fixed", 0)],
      [force("F", 500, 270, 2, 0, "N")],
    );
    expect(reaction(result, "A").momentZ).toBeCloseTo(1000, 6);
  });
});

describe("inclined roller surfaces", () => {
  it("solves a roller on a 30° surface using the normal direction", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 6, 0, 30)],
      [force("F", 20, 270, 3, 0)],
    );
    const a = reaction(result, "A");
    const b = reaction(result, "B");
    expect(b.normalAngleDeg).toBeCloseTo(120, 10);
    expect(b.normalN).toBeCloseTo(20 / Math.sqrt(3) * 1000, 6);
    expect(a.rx).toBeCloseTo(10 / Math.sqrt(3) * 1000, 6);
    expect(a.ry).toBeCloseTo(10000, 6);
    expect(b.rx).toBeCloseTo(-10 / Math.sqrt(3) * 1000, 6);
    expect(b.ry).toBeCloseTo(10000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("handles a roller on a vertical surface offset above the pin", () => {
    // Surface at 90° -> normal at 180° (horizontal, to the left).
    const result = analyze(
      [support("A", "pin", 0, 0), support("B", "roller", 6, 2, 90)],
      [force("F", 10, 270, 3, 2)],
    );
    const b = reaction(result, "B");
    expect(b.normalAngleDeg).toBeCloseTo(180, 10);
    expect(b.normalN).toBeCloseTo(15000, 6);
    expect(b.rx).toBeCloseTo(-15000, 6);
    expect(b.ry).toBeCloseTo(0, 6);
    expect(reaction(result, "A").rx).toBeCloseTo(15000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("normalises negative surface angles", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 6, 0, -30)],
      [force("F", 20, 270, 3, 0)],
    );
    expect(result.supports[1].surfaceAngleDeg).toBeCloseTo(330, 10);
    expect(result.supports[1].normalAngleDeg).toBeCloseTo(60, 10);
    expect(result.verification?.passes).toBe(true);
  });
});

describe("external moments and sign convention", () => {
  it("applies a CCW external moment to a simply supported beam", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 6)],
      [force("F", 10, 270, 2, 0)],
      [moment("M", 12000)],
    );
    expect(reaction(result, "B").normalN).toBeCloseTo(8000 / 6, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(10000 - 8000 / 6, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("uses CCW-positive moments for a fixed support", () => {
    const upward = analyze(
      [support("A", "fixed", 0)],
      [force("F", 10, 90, 2, 0)],
    );
    expect(reaction(upward, "A").momentZ).toBeCloseTo(-20000, 6);

    const downward = analyze(
      [support("A", "fixed", 0)],
      [force("F", 10, 270, 2, 0)],
    );
    expect(reaction(downward, "A").momentZ).toBeCloseTo(20000, 6);

    const withCouple = analyze(
      [support("A", "fixed", 0)],
      [force("F", 10, 90, 2, 0)],
      [moment("M", 5000)],
    );
    expect(reaction(withCouple, "A").momentZ).toBeCloseTo(-25000, 6);
  });
});

describe("structural classification", () => {
  it("marks two vertical rollers as unstable even though reactions are unique", () => {
    const result = analyze(
      [support("A", "roller", 0), support("B", "roller", 4)],
      [force("F", 10, 270, 2, 0)],
    );
    expect(result.rank).toBe(2);
    expect(result.stability).toBe("unstable");
    expect(result.classification).toBe("unstable");
    expect(result.status).toBe("unique");
    expect(result.freeDegrees).toBe(1);
    expect(result.reactions).not.toBeNull();
    expect(reaction(result, "A").normalN).toBeCloseTo(5000, 6);
    expect(reaction(result, "B").normalN).toBeCloseTo(5000, 6);
    expect(result.verification?.passes).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/unstable/i);
  });

  it("does not classify three supports as determinate when the equations are rank deficient", () => {
    const result = analyze(
      [support("A", "roller", 0), support("B", "roller", 2), support("C", "roller", 4)],
      [force("F", 10, 270, 1, 0)],
    );
    expect(result.unknowns).toHaveLength(3);
    expect(result.rank).toBe(2);
    expect(result.classification).toBe("unstable");
    expect(result.status).toBe("non-unique");
    expect(result.reactions).toBeNull();
  });

  it("classifies a pin plus two rollers as statically indeterminate", () => {
    const result = analyze(
      [
        support("A", "pin", 0),
        support("B", "roller", 3),
        support("C", "roller", 6),
      ],
      [force("F1", 12, 270, 2, 0), force("F2", 18, 270, 4, 0)],
    );
    expect(result.rank).toBe(3);
    expect(result.stability).toBe("stable");
    expect(result.classification).toBe("indeterminate");
    expect(result.status).toBe("non-unique");
    expect(result.redundancy).toBe(1);
    expect(result.reactions).toBeNull();
    expect(result.verification).toBeNull();
    expect(result.warnings.join(" ")).toMatch(/redundant/i);
  });

  it("detects a singular duplicate-pin configuration", () => {
    const consistent = analyze(
      [support("A", "pin", 0), support("B", "pin", 0)],
      [force("F", 10, 270, 0, 0)],
    );
    expect(consistent.rank).toBe(2);
    expect(consistent.classification).toBe("unstable");
    expect(consistent.status).toBe("non-unique");
    expect(consistent.reactions).toBeNull();

    const inconsistent = analyze(
      [support("A", "pin", 0), support("B", "pin", 0)],
      [force("F", 10, 270, 1, 0)],
    );
    expect(inconsistent.status).toBe("inconsistent");
    expect(inconsistent.classification).toBe("unsolvable");
    expect(inconsistent.reactions).toBeNull();
  });

  it("treats an unsupported but unloaded body as unstable, not determinate", () => {
    const result = analyze([], []);
    expect(result.rank).toBe(0);
    expect(result.stability).toBe("unstable");
    expect(result.classification).toBe("unstable");
    expect(result.status).toBe("unique");
    expect(result.reactions).toEqual([]);
    expect(result.verification?.passes).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/no supports/i);
    // No dangling "Solved reactions: ." step when the reaction set is empty.
    expect(result.solutionSteps.join(" ")).not.toMatch(/Solved reactions/i);
    expect(result.solutionSteps.join(" ")).toMatch(/unsupported \(unstable\)/i);
  });

  it("reports an unsupported loaded body as unsolvable", () => {
    const result = analyze([], [force("F", 10, 270, 0, 0)]);
    expect(result.rank).toBe(0);
    expect(result.augmentedRank).toBe(1);
    expect(result.status).toBe("inconsistent");
    expect(result.classification).toBe("unsolvable");
    expect(result.reactions).toBeNull();
    expect(result.verification).toBeNull();
  });

  it("reports an unstable and unsolvable two-roller system under horizontal load", () => {
    const result = analyze(
      [support("A", "roller", 0), support("B", "roller", 4)],
      [force("F1", 10, 270, 2, 0), force("F2", 5, 0, 2, 0)],
    );
    expect(result.rank).toBe(2);
    expect(result.augmentedRank).toBe(3);
    expect(result.classification).toBe("unsolvable");
    expect(result.status).toBe("inconsistent");
    expect(result.reactions).toBeNull();
  });
});

describe("verification, tolerances and determinism", () => {
  it("verifies equilibrium to a tight residual for large loads", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 8)],
      [force("F1", 500000, 270, 3, 0, "N"), force("F2", 250000, 270, 6, 0, "N")],
    );
    expect(result.verification?.passes).toBe(true);
    expect(Math.abs(result.verification?.sumFx ?? 1)).toBeLessThan(
      result.verification?.forceToleranceN ?? 0,
    );
    expect(Math.abs(result.verification?.sumFy ?? 1)).toBeLessThan(
      result.verification?.forceToleranceN ?? 0,
    );
    expect(Math.abs(result.verification?.sumMz ?? 1)).toBeLessThan(
      result.verification?.momentToleranceNm ?? 0,
    );
  });

  it("exposes the equilibrium matrix, equations and readable steps", () => {
    const result = analyze(
      [support("A", "pin", 0), support("B", "roller", 6)],
      [force("F", 12, 270, 2, 0)],
    );
    expect(result.matrix.a).toHaveLength(3);
    expect(result.matrix.a[0]).toHaveLength(3);
    expect(result.equations.map((equation) => equation.id)).toEqual(["fx", "fy", "mz"]);
    expect(result.equations[0].text).toContain("ΣFx = 0");
    expect(result.solutionSteps.length).toBeGreaterThanOrEqual(6);
    expect(result.solutionSteps.join(" ")).toMatch(/rank\(A\)/);
    expect(result.solutionSteps.join(" ")).toMatch(/equilibrium verified/i);
  });

  it("does not mutate its inputs and is deterministic", () => {
    const supports = [support("A", "pin", 0), support("B", "roller", 6, 0, 15)];
    const forces = [force("F", 12, 270, 2, 0)];
    const moments = [moment("M", 1000)];
    const snapshot = structuredClone({ supports, forces, moments });
    const first = analyzeEquilibrium({ supports, forces, moments });
    const second = analyzeEquilibrium({ supports, forces, moments });
    expect({ supports, forces, moments }).toEqual(snapshot);
    expect(first).toEqual(second);
  });
});

describe("invalid input handling", () => {
  it("validates support fields", () => {
    expect(validateSupportInput(support("A", "pin", 0))).toEqual({});
    expect(validateSupportInput(support("A", "pin", Number.NaN)).x).toBeDefined();
    expect(validateSupportInput(support("A", "pin", 0, 1e10)).y).toBeDefined();
    expect(
      validateSupportInput(support("A", "roller", 0, 0, Number.NaN)).surfaceAngleDeg,
    ).toBeDefined();
    expect(
      validateSupportInput({ ...support("A", "pin", 0), type: "spring" as never }).type,
    ).toBeDefined();
  });

  it("throws for invalid or duplicate supports", () => {
    expect(() => analyze([support("A", "pin", Number.NaN)], [])).toThrow(InvalidSupportError);
    expect(() => analyze([support("A", "pin", 0), support("A", "roller", 1)], [])).toThrow(
      InvalidSupportError,
    );
    const tooMany = Array.from({ length: MAX_SUPPORTS + 1 }, (_, index) =>
      support(`S${index}`, "pin", index),
    );
    expect(() => analyze(tooMany, [])).toThrow(InvalidSupportError);
  });

  it("throws for invalid or duplicate applied moments", () => {
    expect(() => analyze([support("A", "fixed", 0)], [], [moment("M", Number.NaN)])).toThrow(
      InvalidMomentError,
    );
    expect(() => analyze([support("A", "fixed", 0)], [], [moment("M", 1e13)])).toThrow(
      InvalidMomentError,
    );
    expect(() =>
      analyze([support("A", "fixed", 0)], [], [moment("M", 1), moment("M", 2)]),
    ).toThrow(InvalidMomentError);
  });

  it("propagates invalid force errors from the statics engine", () => {
    expect(() => analyze([support("A", "pin", 0)], [force("F", Number.NaN, 0)])).toThrow();
  });

  it("produces support letters and tolerances", () => {
    expect(supportLetter(0)).toBe("A");
    expect(supportLetter(1)).toBe("B");
    expect(supportLetter(25)).toBe("Z");
    expect(supportLetter(26)).toBe("S27");
    expect(EQUILIBRIUM_ABS_TOLERANCE_N).toBeGreaterThan(0);
  });
});

describe("distributed loads in equilibrium", () => {
  it("solves a simply supported beam under a uniform load", () => {
    const result = analyzeEquilibrium({
      supports: [support("A", "pin", 0), support("B", "roller", 6)],
      forces: [],
      distributedLoads: [distributed("D1", 0, 6, 4, 4, 270)],
    });
    expect(result.distributedLoads).toHaveLength(1);
    expect(result.distributedLoads[0].kind).toBe("uniform");
    expect(result.loadSums.fx).toBeCloseTo(0, 6);
    expect(result.loadSums.fy).toBeCloseTo(-24000, 6);
    expect(result.loadSums.mz).toBeCloseTo(-72000, 6);
    expect(reaction(result, "A").rx).toBeCloseTo(0, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(12000, 6);
    expect(reaction(result, "B").normalN).toBeCloseTo(12000, 6);
    expect(result.verification?.passes).toBe(true);
    expect(result.classification).toBe("determinate");
  });

  it("solves a simply supported beam under an increasing triangular load", () => {
    const result = analyzeEquilibrium({
      supports: [support("A", "pin", 0), support("B", "roller", 6)],
      forces: [],
      distributedLoads: [distributed("D1", 0, 6, 0, 12, 270)],
    });
    expect(result.distributedLoads[0].kind).toBe("triangular");
    expect(result.distributedLoads[0].centroidX).toBeCloseTo(4, 9);
    expect(reaction(result, "A").ry).toBeCloseTo(12000, 6);
    expect(reaction(result, "B").normalN).toBeCloseTo(24000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("solves a fixed cantilever under a uniform load", () => {
    const result = analyzeEquilibrium({
      supports: [support("A", "fixed", 0)],
      forces: [],
      distributedLoads: [distributed("D1", 0, 6, 4, 4, 270)],
    });
    expect(result.classification).toBe("determinate");
    expect(reaction(result, "A").rx).toBeCloseTo(0, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(24000, 6);
    expect(reaction(result, "A").momentZ).toBeCloseTo(72000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("adds both components and the centroid moment for an inclined load", () => {
    const result = analyzeEquilibrium({
      supports: [support("A", "pin", 0), support("B", "roller", 6)],
      forces: [],
      distributedLoads: [distributed("D1", 0, 6, 5, 5, 60)],
    });
    const fy = 30000 * Math.sin(Math.PI / 3);
    const fx = 15000;
    const expectedNormal = -(3 * fy) / 6;
    expect(result.loadSums.fx).toBeCloseTo(fx, 6);
    expect(result.loadSums.fy).toBeCloseTo(fy, 6);
    expect(result.loadSums.mz).toBeCloseTo(3 * fy, 5);
    expect(reaction(result, "A").rx).toBeCloseTo(-fx, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(expectedNormal, 6);
    expect(reaction(result, "B").normalN).toBeCloseTo(expectedNormal, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("keeps reactions invariant when the reference point moves", () => {
    const supports = [support("A", "pin", 0), support("B", "roller", 6)];
    const distributedLoads = [distributed("D1", 0, 6, 5, 5, 60)];
    const base = analyzeEquilibrium({ supports, forces: [], distributedLoads });
    const shifted = analyzeEquilibrium({
      supports,
      forces: [],
      distributedLoads,
      referencePoint: { x: 2, y: 1 },
    });
    const fy = 30000 * Math.sin(Math.PI / 3);
    const fx = 15000;
    expect(shifted.loadSums.mz).toBeCloseTo((3 - 2) * fy + 1 * fx, 5);
    expect(reaction(shifted, "A").rx).toBeCloseTo(reaction(base, "A").rx ?? 0, 6);
    expect(reaction(shifted, "A").ry).toBeCloseTo(reaction(base, "A").ry ?? 0, 6);
    expect(reaction(shifted, "B").normalN).toBeCloseTo(
      reaction(base, "B").normalN ?? 0,
      6,
    );
    expect(shifted.verification?.passes).toBe(true);
  });

  it("handles distributed loads with no supports and no reactions", () => {
    const result = analyzeEquilibrium({
      supports: [],
      forces: [],
      distributedLoads: [distributed("D1", 0, 6, 4, 4, 270)],
    });
    expect(result.reactions).toBeNull();
    expect(result.distributedLoads).toHaveLength(1);
    expect(result.loadSums.fy).toBeCloseTo(-24000, 6);
    expect(result.loadSums.mz).toBeCloseTo(-72000, 6);
    expect(result.warnings.join(" ")).toMatch(/no supports/i);
    expect(result.solutionSteps.join(" ")).toContain(
      "Distributed loads: 1 load(s) are represented in the equations by their equivalent resultants at (x̄, 0).",
    );
  });

  it("reports a horizontal distributed load on rollers as inconsistent", () => {
    const result = analyzeEquilibrium({
      supports: [support("A", "roller", 0), support("B", "roller", 4)],
      forces: [],
      distributedLoads: [distributed("D1", 0, 4, 5, 5, 0)],
    });
    expect(result.status).toBe("inconsistent");
    expect(result.classification).toBe("unsolvable");
    expect(result.reactions).toBeNull();
    expect(result.verification).toBeNull();
  });

  it("combines point forces, free moments and distributed loads", () => {
    const result = analyzeEquilibrium({
      supports: [support("A", "pin", 0), support("B", "roller", 6)],
      forces: [force("F1", 6, 270, 2, 0)],
      moments: [moment("M1", 3000)],
      distributedLoads: [distributed("D1", 0, 6, 4, 4, 270)],
    });
    expect(result.loadSums.fy).toBeCloseTo(-30000, 6);
    expect(result.loadSums.mz).toBeCloseTo(-81000, 6);
    expect(reaction(result, "A").ry).toBeCloseTo(16500, 6);
    expect(reaction(result, "B").normalN).toBeCloseTo(13500, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("omitting distributedLoads is identical to passing an empty list", () => {
    const supports = [support("A", "pin", 0), support("B", "roller", 6)];
    const forces = [force("F", 12, 270, 2, 0)];
    const without = analyzeEquilibrium({ supports, forces });
    const empty = analyzeEquilibrium({ supports, forces, distributedLoads: [] });
    expect(without).toEqual(empty);
    expect(without.distributedLoads).toEqual([]);
    expect(without.solutionSteps.join(" ")).not.toContain("Distributed loads:");
  });

  it("adds the equivalent resultant step only when distributed loads exist", () => {
    const supports = [support("A", "pin", 0), support("B", "roller", 6)];
    const result = analyzeEquilibrium({
      supports,
      forces: [],
      distributedLoads: [
        distributed("D1", 0, 6, 4, 4, 270),
        distributed("D2", 0, 6, 2, 2, 0),
      ],
    });
    expect(result.solutionSteps).toContain(
      "Distributed loads: 2 load(s) are represented in the equations by their equivalent resultants at (x̄, 0).",
    );
    expect(result.verification?.passes).toBe(true);
  });

  it("propagates invalid distributed loads", () => {
    const supports = [support("A", "pin", 0), support("B", "roller", 6)];
    expect(() =>
      analyzeEquilibrium({
        supports,
        forces: [],
        distributedLoads: [distributed("D1", 2, 2, 4, 4)],
      }),
    ).toThrow(InvalidDistributedLoadError);
    expect(() =>
      analyzeEquilibrium({
        supports,
        forces: [],
        distributedLoads: [
          distributed("D1", 0, 6, 4, 4),
          distributed("D1", 0, 6, 2, 2),
        ],
      }),
    ).toThrow(InvalidDistributedLoadError);
  });
});
