import { describe, expect, it } from "vitest";
import { analyzeEquilibrium } from "../engine/equilibrium";
import {
  DEFAULT_EQUILIBRIUM_PRESET_ID,
  EQUILIBRIUM_PRESETS,
  getEquilibriumPreset,
} from "./equilibriumPresets";

function solvePreset(id: string) {
  const preset = getEquilibriumPreset(id);
  if (!preset) throw new Error(`Unknown preset ${id}`);
  return analyzeEquilibrium({
    supports: preset.supports.map((support, index) => ({ id: `s${index + 1}`, ...support })),
    forces: preset.forces.map((force, index) => ({ id: `f${index + 1}`, ...force })),
    moments: preset.moments.map((moment, index) => ({ id: `m${index + 1}`, ...moment })),
  });
}

describe("equilibrium presets", () => {
  it("has a unique id and a non-empty description for every preset", () => {
    const ids = EQUILIBRIUM_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of EQUILIBRIUM_PRESETS) {
      expect(preset.name.length).toBeGreaterThan(0);
      expect(preset.description.length).toBeGreaterThan(20);
    }
    expect(getEquilibriumPreset(DEFAULT_EQUILIBRIUM_PRESET_ID)).toBeDefined();
  });

  it("simply supported beam: A·Ry = 14 kN, B·Rn = 16 kN", () => {
    const result = solvePreset("simply-supported");
    expect(result.classification).toBe("determinate");
    expect(result.status).toBe("unique");
    expect(result.reactions).not.toBeNull();
    const [a, b] = result.reactions ?? [];
    expect(a.rx).toBeCloseTo(0, 8);
    expect(a.ry).toBeCloseTo(14000, 6);
    expect(b.normalN).toBeCloseTo(16000, 6);
    expect(b.ry).toBeCloseTo(16000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("cantilever: Rx = 3 kN, Ry = 12 kN, Mz = 52 kN·m", () => {
    const result = solvePreset("cantilever-fixed");
    expect(result.classification).toBe("determinate");
    const [a] = result.reactions ?? [];
    expect(a.rx).toBeCloseTo(3000, 6);
    expect(a.ry).toBeCloseTo(12000, 6);
    expect(a.momentZ).toBeCloseTo(52000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("unstable rollers: reactions exist for this load but the structure is unstable", () => {
    const result = solvePreset("unstable-rollers");
    expect(result.classification).toBe("unstable");
    expect(result.stability).toBe("unstable");
    expect(result.status).toBe("unique");
    expect(result.rank).toBe(2);
    const [a, b] = result.reactions ?? [];
    expect(a.normalN).toBeCloseTo(5000, 6);
    expect(b.normalN).toBeCloseTo(5000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("indeterminate beam: rank 3, four unknowns, reactions not unique", () => {
    const result = solvePreset("indeterminate-beam");
    expect(result.classification).toBe("indeterminate");
    expect(result.status).toBe("non-unique");
    expect(result.rank).toBe(3);
    expect(result.unknowns).toHaveLength(4);
    expect(result.redundancy).toBe(1);
    expect(result.reactions).toBeNull();
    expect(result.verification).toBeNull();
  });

  it("inclined roller: B·Rn = 20/√3 kN, A·Rx = 10/√3 kN, A·Ry = 10 kN", () => {
    const result = solvePreset("inclined-roller");
    expect(result.classification).toBe("determinate");
    const [a, b] = result.reactions ?? [];
    expect(b.normalAngleDeg).toBeCloseTo(120, 10);
    expect(b.normalN).toBeCloseTo((20000 / Math.sqrt(3)), 6);
    expect(a.rx).toBeCloseTo(10000 / Math.sqrt(3), 6);
    expect(a.ry).toBeCloseTo(10000, 6);
    expect(b.rx).toBeCloseTo(-10000 / Math.sqrt(3), 6);
    expect(b.ry).toBeCloseTo(10000, 6);
    expect(result.verification?.passes).toBe(true);
  });

  it("unstable and unsolvable: inconsistent equations under horizontal load", () => {
    const result = solvePreset("unstable-unsolvable");
    expect(result.classification).toBe("unsolvable");
    expect(result.status).toBe("inconsistent");
    expect(result.augmentedRank).toBeGreaterThan(result.rank);
    expect(result.reactions).toBeNull();
  });
});
