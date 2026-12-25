import { describe, expect, it } from "vitest";
import { MAX_DISTRIBUTED_LOADS } from "../engine/distributedLoads";
import { MAX_SUPPORTS } from "../engine/equilibrium";
import {
  DISTRIBUTED_STORAGE_KEY,
  MAX_APPLIED_MOMENTS,
  MOMENTS_STORAGE_KEY,
  SUPPORTS_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY,
  sanitizeStoredDistributedLoads,
  sanitizeStoredForces,
  sanitizeStoredMoments,
  sanitizeStoredSupports,
  type ForcePatch,
  type SupportPatch,
} from "./useMechLabWorkspace";

describe("workspace storage contract", () => {
  it("uses versioned storage keys", () => {
    expect(WORKSPACE_STORAGE_KEY).toBe("mechverse.mechlab.forces.v1");
    expect(SUPPORTS_STORAGE_KEY).toBe("mechverse.mechlab.supports.v1");
    expect(MOMENTS_STORAGE_KEY).toBe("mechverse.mechlab.moments.v1");
    expect(DISTRIBUTED_STORAGE_KEY).toBe(
      "mechverse.mechlab.distributedLoads.v1",
    );
  });

  it("allows partial drag patches limited to the numeric force fields", () => {
    const patch: ForcePatch = { magnitude: 4.5, angleDeg: 60 };
    expect(patch).toEqual({ magnitude: 4.5, angleDeg: 60 });
  });

  it("allows support drag patches limited to position", () => {
    const patch: SupportPatch = { x: 1.5, y: -0.5 };
    expect(patch).toEqual({ x: 1.5, y: -0.5 });
  });
});

describe("sanitizeStoredForces", () => {
  it("returns null for payloads that are not arrays so the caller can fall back", () => {
    expect(sanitizeStoredForces(null)).toBeNull();
    expect(sanitizeStoredForces(undefined)).toBeNull();
    expect(sanitizeStoredForces("not json")).toBeNull();
    expect(sanitizeStoredForces({ forces: [] })).toBeNull();
    expect(sanitizeStoredForces(42)).toBeNull();
  });

  it("returns an empty array for an empty list (the user cleared the workspace)", () => {
    expect(sanitizeStoredForces([])).toEqual([]);
  });

  it("keeps valid entries and normalises their angles", () => {
    const stored = [
      { id: "a", magnitude: 5, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "b", magnitude: 3, unit: "N", angleDeg: 450, x: -2, y: 4 },
      { id: "c", magnitude: 2, unit: "kN", angleDeg: -90, x: 1, y: -1 },
    ];
    expect(sanitizeStoredForces(stored)).toEqual([
      { id: "a", magnitude: 5, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "b", magnitude: 3, unit: "N", angleDeg: 90, x: -2, y: 4 },
      { id: "c", magnitude: 2, unit: "kN", angleDeg: 270, x: 1, y: -1 },
    ]);
  });

  it("drops corrupted entries instead of letting them reach the engine", () => {
    const stored = [
      null,
      "force",
      { id: "bad-angle", magnitude: 5, unit: "kN", angleDeg: null, x: 0, y: 0 },
      { id: "neg", magnitude: -1, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "nan", magnitude: "5", unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "unit", magnitude: 5, unit: "lbf", angleDeg: 0, x: 0, y: 0 },
      { id: "far", magnitude: 5, unit: "kN", angleDeg: 0, x: 1e12, y: 0 },
      { id: "inf", magnitude: 5, unit: "kN", angleDeg: Infinity, x: 0, y: 0 },
      { id: "ok", magnitude: 2, unit: "kN", angleDeg: 30, x: 1, y: 2 },
    ];
    const result = sanitizeStoredForces(stored);
    expect(result).not.toBeNull();
    expect(result?.map((force) => force.id)).toEqual(["ok"]);
  });

  it("repairs missing and duplicate ids", () => {
    const stored = [
      { magnitude: 1, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "same", magnitude: 2, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "same", magnitude: 3, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { id: "", magnitude: 4, unit: "kN", angleDeg: 0, x: 0, y: 0 },
    ];
    const result = sanitizeStoredForces(stored);
    expect(result).not.toBeNull();
    const ids = result?.map((force) => force.id) ?? [];
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(ids[1]).toBe("same");
    expect(ids[2]).not.toBe("same");
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
  });
});

describe("sanitizeStoredSupports", () => {
  it("returns null for non-array payloads and keeps an empty list", () => {
    expect(sanitizeStoredSupports(null)).toBeNull();
    expect(sanitizeStoredSupports({ supports: [] })).toBeNull();
    expect(sanitizeStoredSupports([])).toEqual([]);
  });

  it("keeps valid supports and normalises roller angles", () => {
    const stored = [
      { id: "a", type: "pin", x: 0, y: 0, surfaceAngleDeg: 45 },
      { id: "b", type: "roller", x: 6, y: 0, surfaceAngleDeg: 390 },
      { id: "c", type: "fixed", x: -1, y: 2, surfaceAngleDeg: 12 },
      { id: "d", type: "roller", x: 2, y: 0, surfaceAngleDeg: -30 },
    ];
    expect(sanitizeStoredSupports(stored)).toEqual([
      { id: "a", type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
      { id: "b", type: "roller", x: 6, y: 0, surfaceAngleDeg: 30 },
      { id: "c", type: "fixed", x: -1, y: 2, surfaceAngleDeg: 0 },
      { id: "d", type: "roller", x: 2, y: 0, surfaceAngleDeg: 330 },
    ]);
  });

  it("drops corrupted supports instead of letting them reach the engine", () => {
    const stored = [
      null,
      "pin",
      { id: "type", type: "spring", x: 0, y: 0 },
      { id: "nan", type: "pin", x: "0", y: 0 },
      { id: "far", type: "pin", x: 1e12, y: 0 },
      { id: "roller-missing-angle", type: "roller", x: 1, y: 0 },
      { id: "roller-bad-angle", type: "roller", x: 1, y: 0, surfaceAngleDeg: null },
      { id: "ok", type: "roller", x: 3, y: 0, surfaceAngleDeg: 15 },
    ];
    const result = sanitizeStoredSupports(stored);
    expect(result?.map((support) => support.id)).toEqual(["ok"]);
  });

  it("repairs missing and duplicate ids and caps the support count", () => {
    const stored = [
      { type: "pin", x: 0, y: 0 },
      { id: "same", type: "roller", x: 1, y: 0, surfaceAngleDeg: 0 },
      { id: "same", type: "fixed", x: 2, y: 0 },
    ];
    const result = sanitizeStoredSupports(stored) ?? [];
    expect(result).toHaveLength(3);
    expect(new Set(result.map((support) => support.id)).size).toBe(3);
    expect(result[1].id).toBe("same");

    const many = Array.from({ length: MAX_SUPPORTS + 4 }, (_, index) => ({
      id: `s${index}`,
      type: "pin",
      x: index,
      y: 0,
    }));
    expect(sanitizeStoredSupports(many)).toHaveLength(MAX_SUPPORTS);
  });
});

describe("sanitizeStoredMoments", () => {
  it("returns null for non-array payloads and keeps an empty list", () => {
    expect(sanitizeStoredMoments(null)).toBeNull();
    expect(sanitizeStoredMoments("[]")).toBeNull();
    expect(sanitizeStoredMoments([])).toEqual([]);
  });

  it("keeps signed moments and drops invalid entries", () => {
    const stored = [
      { id: "a", magnitudeNm: -4000 },
      { id: "b", magnitudeNm: 0 },
      { id: "nan", magnitudeNm: Number.NaN },
      { id: "far", magnitudeNm: 1e13 },
      { id: "text", magnitudeNm: "500" },
      { magnitudeNm: 12000 },
    ];
    const result = sanitizeStoredMoments(stored);
    expect(result).not.toBeNull();
    expect(result).toHaveLength(3);
    expect(result?.[0]).toEqual({ id: "a", magnitudeNm: -4000 });
    expect(result?.[1]).toEqual({ id: "b", magnitudeNm: 0 });
    expect(result?.[2].magnitudeNm).toBe(12000);
    expect(typeof result?.[2].id).toBe("string");
  });

  it("repairs duplicate ids and caps the number of applied moments", () => {
    const duplicates = sanitizeStoredMoments([
      { id: "same", magnitudeNm: 1 },
      { id: "same", magnitudeNm: 2 },
    ]);
    expect(duplicates).toHaveLength(2);
    expect(duplicates?.[0].id).toBe("same");
    expect(duplicates?.[1].id).not.toBe("same");

    const many = Array.from({ length: MAX_APPLIED_MOMENTS + 5 }, (_, index) => ({
      id: `m${index}`,
      magnitudeNm: index * 100,
    }));
    expect(sanitizeStoredMoments(many)).toHaveLength(MAX_APPLIED_MOMENTS);
  });
});

describe("sanitizeStoredDistributedLoads", () => {
  it("returns null for non-array payloads and keeps an empty list", () => {
    expect(sanitizeStoredDistributedLoads(null)).toBeNull();
    expect(sanitizeStoredDistributedLoads(undefined)).toBeNull();
    expect(sanitizeStoredDistributedLoads({ loads: [] })).toBeNull();
    expect(sanitizeStoredDistributedLoads("[]")).toBeNull();
    expect(sanitizeStoredDistributedLoads([])).toEqual([]);
  });

  it("keeps valid loads, preserves their unit, normalises angles and strips negative zero", () => {
    const stored = [
      { id: "a", x1: -0, x2: 6, w1: -0, w2: 4, unit: "kN/m", angleDeg: 450 },
      { id: "b", x1: 2, x2: 4, w1: 500, w2: 0, unit: "N/m", angleDeg: -90 },
    ];
    const result = sanitizeStoredDistributedLoads(stored);
    expect(result).toEqual([
      { id: "a", x1: 0, x2: 6, w1: 0, w2: 4, unit: "kN/m", angleDeg: 90 },
      { id: "b", x1: 2, x2: 4, w1: 500, w2: 0, unit: "N/m", angleDeg: 270 },
    ]);
    expect(Object.is(result?.[0].x1, -0)).toBe(false);
    expect(Object.is(result?.[0].w1, -0)).toBe(false);
    expect(Object.is(result?.[1].angleDeg, -0)).toBe(false);
  });

  it("drops corrupted loads instead of letting them reach the engine", () => {
    const stored = [
      null,
      "distributed",
      { id: "unit", x1: 0, x2: 6, w1: 4, w2: 4, unit: "lb/ft", angleDeg: 270 },
      { id: "reversed", x1: 6, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 },
      { id: "negative", x1: 0, x2: 6, w1: -1, w2: 4, unit: "kN/m", angleDeg: 270 },
      { id: "zero", x1: 0, x2: 6, w1: 0, w2: 0, unit: "kN/m", angleDeg: 270 },
      { id: "nan", x1: "0", x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 },
      { id: "no-angle", x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m" },
      { id: "far", x1: 0, x2: 1e10, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 },
      { id: "ok", x1: 2, x2: 6, w1: 2, w2: 6, unit: "kN/m", angleDeg: 270 },
    ];
    const result = sanitizeStoredDistributedLoads(stored);
    expect(result?.map((load) => load.id)).toEqual(["ok"]);
    expect(result?.[0]).toEqual({
      id: "ok",
      x1: 2,
      x2: 6,
      w1: 2,
      w2: 6,
      unit: "kN/m",
      angleDeg: 270,
    });
  });

  it("repairs missing and duplicate ids and caps the load count", () => {
    const stored = [
      { x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 },
      { id: "same", x1: 0, x2: 6, w1: 2, w2: 2, unit: "kN/m", angleDeg: 270 },
      { id: "same", x1: 0, x2: 6, w1: 3, w2: 3, unit: "kN/m", angleDeg: 270 },
      { id: "", x1: 0, x2: 6, w1: 1, w2: 1, unit: "kN/m", angleDeg: 270 },
    ];
    const result = sanitizeStoredDistributedLoads(stored) ?? [];
    expect(result).toHaveLength(4);
    const ids = result.map((load) => load.id);
    expect(new Set(ids).size).toBe(4);
    expect(ids[1]).toBe("same");
    expect(ids[2]).not.toBe("same");
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);

    const many = Array.from({ length: MAX_DISTRIBUTED_LOADS + 5 }, (_, index) => ({
      id: `d${index}`,
      x1: 0,
      x2: 6,
      w1: 4,
      w2: 4,
      unit: "kN/m",
      angleDeg: 270,
    }));
    expect(sanitizeStoredDistributedLoads(many)).toHaveLength(MAX_DISTRIBUTED_LOADS);
  });
});
