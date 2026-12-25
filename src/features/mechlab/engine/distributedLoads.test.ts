import { describe, expect, it } from "vitest";
import {
  DISTRIBUTED_LOAD_UNITS,
  InvalidDistributedLoadError,
  MAX_DISTRIBUTED_LOADS,
  MAX_INTENSITY_N_PER_M,
  MAX_TOTAL_LOAD_N,
  UNIT_TO_N_PER_M,
  analyzeDistributedLoads,
  fromNPerM,
  resolveDistributedLoad,
  toNPerM,
  validateDistributedLoadInput,
  type DistributedLoadInput,
  type DistributedLoadSpec,
  type DistributedLoadUnit,
} from "./distributedLoads";

function spec(overrides: Partial<DistributedLoadSpec> = {}): DistributedLoadSpec {
  return { x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270, ...overrides };
}

function load(id: string, overrides: Partial<DistributedLoadSpec> = {}): DistributedLoadInput {
  return { id, ...spec(overrides) };
}

describe("distributed load units", () => {
  it("lists the supported intensity units and conversion factors", () => {
    expect(DISTRIBUTED_LOAD_UNITS).toEqual(["N/m", "kN/m"]);
    expect(UNIT_TO_N_PER_M["N/m"]).toBe(1);
    expect(UNIT_TO_N_PER_M["kN/m"]).toBe(1000);
    expect(toNPerM(2.5, "kN/m")).toBe(2500);
    expect(toNPerM(250, "N/m")).toBe(250);
    expect(fromNPerM(2500, "kN/m")).toBe(2.5);
    expect(fromNPerM(250, "N/m")).toBe(250);
  });
});

describe("distributed load resolution", () => {
  it("resolves a uniform downward load (verification case 1)", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 }),
    );
    expect(resolved.kind).toBe("uniform");
    expect(resolved.magnitudeN).toBeCloseTo(24000, 6);
    expect(resolved.centroidX).toBeCloseTo(3, 9);
    expect(resolved.fx).toBe(0);
    expect(resolved.fy).toBeCloseTo(-24000, 6);
    expect(resolved.momentZ).toBeCloseTo(-72000, 6);
    expect(resolved.lengthM).toBe(6);
    expect(resolved.directionDeg).toBe(270);
    expect(resolved.resultantDirectionDeg).toBe(270);
  });

  it("resolves an increasing triangular load (verification case 2)", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 0, x2: 6, w1: 0, w2: 12, unit: "kN/m", angleDeg: 270 }),
    );
    expect(resolved.kind).toBe("triangular");
    expect(resolved.magnitudeN).toBeCloseTo(36000, 6);
    expect(resolved.centroidX).toBeCloseTo(4, 9);
    expect(resolved.fx).toBe(0);
    expect(resolved.fy).toBeCloseTo(-36000, 6);
    expect(resolved.momentZ).toBeCloseTo(-144000, 6);
  });

  it("resolves a decreasing triangular load (verification case 3)", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 0, x2: 6, w1: 12, w2: 0, unit: "kN/m", angleDeg: 270 }),
    );
    expect(resolved.kind).toBe("triangular");
    expect(resolved.magnitudeN).toBeCloseTo(36000, 6);
    expect(resolved.centroidX).toBeCloseTo(2, 9);
    expect(resolved.fy).toBeCloseTo(-36000, 6);
    expect(resolved.momentZ).toBeCloseTo(-72000, 6);
  });

  it("resolves a trapezoidal load (verification case 4)", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 2, x2: 6, w1: 2, w2: 6, unit: "kN/m", angleDeg: 270 }),
    );
    expect(resolved.kind).toBe("trapezoidal");
    expect(resolved.magnitudeN).toBeCloseTo(16000, 6);
    expect(resolved.centroidX).toBeCloseTo(13 / 3, 9);
    expect(resolved.fy).toBeCloseTo(-16000, 6);
    expect(resolved.momentZ).toBeCloseTo(-208000 / 3, 6);
  });

  it("resolves an inclined uniform load (verification case 5)", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 0, x2: 6, w1: 5, w2: 5, unit: "kN/m", angleDeg: 60 }),
    );
    expect(resolved.kind).toBe("uniform");
    expect(resolved.magnitudeN).toBeCloseTo(30000, 6);
    expect(resolved.centroidX).toBeCloseTo(3, 9);
    expect(resolved.fx).toBeCloseTo(15000, 6);
    expect(resolved.fy).toBeCloseTo(30000 * Math.sin(Math.PI / 3), 6);
    expect(resolved.fy).toBeCloseTo(25980.7621135, 5);
    expect(resolved.momentZ).toBeCloseTo(3 * resolved.fy, 6);
    expect(resolved.momentZ).toBeCloseTo(77942.2863405, 5);
  });

  it("gives an exact zero vertical component and moment for a horizontal load (verification case 6)", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 2, x2: 4, w1: 5, w2: 5, unit: "kN/m", angleDeg: 0 }),
    );
    expect(resolved.kind).toBe("uniform");
    expect(resolved.magnitudeN).toBeCloseTo(10000, 6);
    expect(resolved.centroidX).toBeCloseTo(3, 9);
    expect(resolved.fx).toBeCloseTo(10000, 6);
    expect(resolved.fy).toBe(0);
    expect(resolved.momentZ).toBe(0);
    expect(Object.is(resolved.fy, -0)).toBe(false);
    expect(Object.is(resolved.momentZ, -0)).toBe(false);
  });

  it("normalises the direction angle and keeps entered values in the result", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { x1: 1, x2: 3, w1: 10, w2: 10, unit: "N/m", angleDeg: -90 }),
    );
    expect(resolved.directionDeg).toBe(270);
    expect(resolved.resultantDirectionDeg).toBe(270);
    expect(resolved.unit).toBe("N/m");
    expect(resolved.w1).toBe(10);
    expect(resolved.w2).toBe(10);
    expect(resolved.w1NPerM).toBe(10);
    expect(resolved.w2NPerM).toBe(10);
    expect(resolved.fx).toBe(0);
    expect(resolved.fy).toBeCloseTo(-20, 9);
  });

  it("converts entered intensities to SI and treats equivalent kN/m and N/m inputs identically", () => {
    const inKilo = resolveDistributedLoad(
      load("a", { x1: 0, x2: 4, w1: 2, w2: 6, unit: "kN/m", angleDeg: 270 }),
    );
    const inNewtons = resolveDistributedLoad(
      load("b", { x1: 0, x2: 4, w1: 2000, w2: 6000, unit: "N/m", angleDeg: 270 }),
    );
    expect(inKilo.kind).toBe("trapezoidal");
    expect(inKilo.w1NPerM).toBe(2000);
    expect(inKilo.w2NPerM).toBe(6000);
    expect(inKilo.magnitudeN).toBeCloseTo(inNewtons.magnitudeN, 9);
    expect(inKilo.centroidX).toBeCloseTo(inNewtons.centroidX, 9);
    expect(inKilo.momentZ).toBeCloseTo(inNewtons.momentZ, 6);
  });

  it("classifies near-equal ends as uniform and a tiny end as zero (triangular)", () => {
    const nearEqual = resolveDistributedLoad(
      load("d1", { w1: 4, w2: 4 + 1e-13, angleDeg: 270 }),
    );
    expect(nearEqual.kind).toBe("uniform");
    expect(nearEqual.w1NPerM).toBeCloseTo(4000, 9);
    expect(nearEqual.w2NPerM).toBeCloseTo(4000, 9);

    const tinyEnd = resolveDistributedLoad(
      load("d1", { w1: 1e-13, w2: 8, angleDeg: 270 }),
    );
    expect(tinyEnd.kind).toBe("triangular");
    expect(tinyEnd.w1NPerM).toBe(0);
    expect(tinyEnd.centroidX).toBeCloseTo(4, 9);
  });

  it("classifies strictly different positive ends as trapezoidal", () => {
    const resolved = resolveDistributedLoad(
      load("d1", { w1: 1, w2: 2, angleDeg: 270 }),
    );
    expect(resolved.kind).toBe("trapezoidal");
    expect(resolved.w1NPerM).toBe(1000);
    expect(resolved.w2NPerM).toBe(2000);
  });
});

describe("distributed load validation", () => {
  it("accepts a valid specification", () => {
    expect(validateDistributedLoadInput(spec())).toEqual({});
  });

  it("requires x2 strictly greater than x1", () => {
    expect(validateDistributedLoadInput(spec({ x1: 3, x2: 3 })).x2).toBe(
      "x2 must be greater than x1.",
    );
    expect(validateDistributedLoadInput(spec({ x1: 4, x2: 2 })).x2).toBe(
      "x2 must be greater than x1.",
    );
  });

  it("rejects non-finite and out-of-range coordinates", () => {
    expect(validateDistributedLoadInput(spec({ x1: Number.NaN })).x1).toBe(
      "x must be a finite number.",
    );
    expect(validateDistributedLoadInput(spec({ x2: Number.POSITIVE_INFINITY })).x2).toBe(
      "x must be a finite number.",
    );
    expect(validateDistributedLoadInput(spec({ x1: -1e10 })).x1).toBe(
      "x is outside the supported range (±1e9 m).",
    );
    expect(validateDistributedLoadInput(spec({ x2: 1e10 })).x2).toBe(
      "x is outside the supported range (±1e9 m).",
    );
  });

  it("rejects invalid, negative and oversized intensities", () => {
    expect(validateDistributedLoadInput(spec({ w1: Number.NaN })).w1).toBe(
      "Intensity must be a finite number.",
    );
    expect(validateDistributedLoadInput(spec({ w2: -1 })).w2).toBe(
      "Intensity cannot be negative.",
    );
    const tooStrong = MAX_INTENSITY_N_PER_M + 1;
    expect(
      validateDistributedLoadInput(spec({ w1: tooStrong, unit: "N/m" })).w1,
    ).toBe("Intensity exceeds the supported range (max 1e12 N/m).");
    expect(
      validateDistributedLoadInput(spec({ w1: tooStrong / 1000, unit: "kN/m" })).w1,
    ).toBe("Intensity exceeds the supported range (max 1e12 N/m).");
  });

  it("rejects a zero total load", () => {
    expect(validateDistributedLoadInput(spec({ w1: 0, w2: 0 })).w1).toBe(
      "Total distributed load must be greater than zero.",
    );
  });

  it("rejects a total load above the supported range", () => {
    const errors = validateDistributedLoadInput(
      spec({ x1: 0, x2: 10, w1: MAX_TOTAL_LOAD_N, w2: MAX_TOTAL_LOAD_N, unit: "N/m" }),
    );
    expect(errors.w1).toBe(
      "Total distributed load exceeds the supported range (max 1e12 N).",
    );
  });

  it("rejects invalid units and non-finite angles", () => {
    const badUnit = validateDistributedLoadInput({
      ...spec(),
      unit: "lb/ft" as DistributedLoadUnit,
    });
    expect(badUnit.unit).toBe("Unit must be N/m or kN/m.");
    expect(badUnit.w1).toBeUndefined();
    expect(validateDistributedLoadInput(spec({ angleDeg: Number.NaN })).angleDeg).toBe(
      "Angle must be a finite number.",
    );
  });

  it("throws InvalidDistributedLoadError with the load id and field errors", () => {
    expect(() =>
      resolveDistributedLoad(load("bad", { x1: 2, x2: 2, w1: 1, w2: 1 })),
    ).toThrow(InvalidDistributedLoadError);
    try {
      resolveDistributedLoad(load("bad", { w1: -1 }));
      throw new Error("expected throw");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidDistributedLoadError);
      const invalid = error as InvalidDistributedLoadError;
      expect(invalid.loadId).toBe("bad");
      expect(invalid.errors.w1).toBe("Intensity cannot be negative.");
    }
  });
});

describe("analyzeDistributedLoads", () => {
  it("returns empty loads and zero totals for no input", () => {
    expect(analyzeDistributedLoads([])).toEqual({
      loads: [],
      totals: { magnitudeN: 0, fx: 0, fy: 0, momentZ: 0 },
    });
  });

  it("preserves order and totals the equivalent resultants", () => {
    const result = analyzeDistributedLoads([
      load("d1", { x1: 0, x2: 6, w1: 4, w2: 4, angleDeg: 270 }),
      load("d2", { x1: 0, x2: 6, w1: 5, w2: 5, angleDeg: 0 }),
    ]);
    expect(result.loads.map((item) => item.id)).toEqual(["d1", "d2"]);
    expect(result.totals.magnitudeN).toBeCloseTo(24000 + 30000, 6);
    expect(result.totals.fx).toBeCloseTo(30000, 6);
    expect(result.totals.fy).toBeCloseTo(-24000, 6);
    expect(result.totals.momentZ).toBeCloseTo(-72000, 6);
  });

  it("rejects missing and duplicate identifiers", () => {
    expect(() => analyzeDistributedLoads([load("")])).toThrow(InvalidDistributedLoadError);
    try {
      analyzeDistributedLoads([load("d1"), load("d1")]);
      throw new Error("expected throw");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidDistributedLoadError);
      expect((error as InvalidDistributedLoadError).loadId).toBe("d1");
      expect((error as InvalidDistributedLoadError).errors.id).toBe(
        "Distributed load ids must be unique.",
      );
    }
  });

  it("rejects more than the supported number of loads", () => {
    const loads = Array.from({ length: MAX_DISTRIBUTED_LOADS + 1 }, (_, index) =>
      load(`d${index + 1}`),
    );
    expect(MAX_DISTRIBUTED_LOADS).toBe(24);
    expect(() => analyzeDistributedLoads(loads)).toThrow(InvalidDistributedLoadError);
    expect(() => analyzeDistributedLoads(loads.slice(0, MAX_DISTRIBUTED_LOADS))).not.toThrow();
  });
});
