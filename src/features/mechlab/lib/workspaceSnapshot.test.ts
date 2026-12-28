import { describe, expect, it } from "vitest";
import { MAX_SUPPORTS } from "../engine/equilibrium";
import { MAX_DISTRIBUTED_LOADS } from "../engine/distributedLoads";
import {
  MAX_APPLIED_MOMENTS,
  MAX_WORKSPACE_SNAPSHOT_BYTES,
  SNAPSHOT_VERSION,
  areWorkspaceSnapshotsEqual,
  restoreWorkspaceSnapshot,
  sanitizeWorkspaceSnapshot,
  serializeWorkspaceSnapshot,
  validateWorkspaceSnapshot,
  workspaceSnapshotBytes,
  type MechLabWorkspaceSnapshot,
  type WorkspaceSnapshotSource,
} from "./workspaceSnapshot";

function emptySource(overrides: Partial<WorkspaceSnapshotSource> = {}): WorkspaceSnapshotSource {
  return { forces: [], supports: [], moments: [], distributedLoads: [], ...overrides };
}

function makeForce(id: string, overrides: Record<string, unknown> = {}) {
  return { id, magnitude: 5, unit: "kN" as const, angleDeg: 90, x: 2, y: 0, ...overrides };
}

function makeSupport(id: string, overrides: Record<string, unknown> = {}) {
  return { id, type: "pin" as const, x: 0, y: 0, surfaceAngleDeg: 0, ...overrides };
}

function makeMoment(id: string, magnitudeNm = 1000) {
  return { id, magnitudeNm };
}

function makeLoad(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    x1: 0,
    x2: 6,
    w1: 4,
    w2: 4,
    unit: "kN/m" as const,
    angleDeg: 270,
    ...overrides,
  };
}

function validSnapshot(): MechLabWorkspaceSnapshot {
  return {
    version: 1,
    forces: [makeForce("f1")],
    supports: [makeSupport("s1")],
    moments: [makeMoment("m1")],
    distributedLoads: [makeLoad("d1")],
  };
}

describe("snapshot constants", () => {
  it("keeps the version, byte limit and moment cap stable", () => {
    expect(SNAPSHOT_VERSION).toBe(1);
    expect(MAX_WORKSPACE_SNAPSHOT_BYTES).toBe(65_536);
    expect(MAX_APPLIED_MOMENTS).toBe(24);
  });
});

describe("serializeWorkspaceSnapshot", () => {
  it("emits only the four entity arrays and excludes UI state", () => {
    const state = {
      ...validSnapshot(),
      selectedId: "f1",
      selectedSupportId: "s1",
      selectedDistributedId: "d1",
      editingId: "f1",
      editingSupportId: "s1",
      editingDistributedId: "d1",
      toolsTab: "supports",
      fitSignal: 3,
      analysis: { rx: 0 },
      equipment: "ignored",
    };
    const snapshot = serializeWorkspaceSnapshot(state as unknown as WorkspaceSnapshotSource);
    expect(Object.keys(snapshot).sort()).toEqual([
      "distributedLoads",
      "forces",
      "moments",
      "supports",
      "version",
    ]);
    expect(snapshot).toEqual(validSnapshot());
  });

  it("preserves units and normalises angles", () => {
    const snapshot = serializeWorkspaceSnapshot(
      emptySource({
        forces: [
          makeForce("f1", { angleDeg: 450, unit: "N" }),
          makeForce("f2", { angleDeg: -90, unit: "kN" }),
        ],
        supports: [
          makeSupport("s1", { type: "roller", surfaceAngleDeg: 390 }),
          makeSupport("s2", { type: "pin", surfaceAngleDeg: 45 }),
          makeSupport("s3", { type: "fixed", surfaceAngleDeg: -30 }),
        ],
        distributedLoads: [
          makeLoad("d1", { unit: "N/m", angleDeg: -90 }),
          makeLoad("d2", { unit: "kN/m", angleDeg: 720 }),
        ],
      }),
    );
    expect(snapshot.forces).toEqual([
      makeForce("f1", { angleDeg: 90, unit: "N", x: 2, y: 0, magnitude: 5 }),
      makeForce("f2", { angleDeg: 270, unit: "kN", x: 2, y: 0, magnitude: 5 }),
    ]);
    expect(snapshot.supports).toEqual([
      makeSupport("s1", { type: "roller", x: 0, y: 0, surfaceAngleDeg: 30 }),
      makeSupport("s2", { type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 }),
      makeSupport("s3", { type: "fixed", x: 0, y: 0, surfaceAngleDeg: 0 }),
    ]);
    expect(snapshot.distributedLoads).toEqual([
      makeLoad("d1", { unit: "N/m", angleDeg: 270 }),
      makeLoad("d2", { unit: "kN/m", angleDeg: 0 }),
    ]);
  });

  it("strips negative zero from stored numbers", () => {
    const snapshot = serializeWorkspaceSnapshot(
      emptySource({
        forces: [makeForce("f1", { magnitude: -0, x: -0, y: -0 })],
        supports: [makeSupport("s1", { x: -0, y: -0 })],
        moments: [makeMoment("m1", -0)],
        distributedLoads: [makeLoad("d1", { x1: -0, w1: -0 })],
      }),
    );
    expect(Object.is(snapshot.forces[0].magnitude, -0)).toBe(false);
    expect(Object.is(snapshot.forces[0].x, -0)).toBe(false);
    expect(Object.is(snapshot.forces[0].y, -0)).toBe(false);
    expect(Object.is(snapshot.supports[0].x, -0)).toBe(false);
    expect(Object.is(snapshot.supports[0].y, -0)).toBe(false);
    expect(Object.is(snapshot.moments[0].magnitudeNm, -0)).toBe(false);
    expect(Object.is(snapshot.distributedLoads[0].x1, -0)).toBe(false);
    expect(Object.is(snapshot.distributedLoads[0].w1, -0)).toBe(false);
  });

  it("repairs missing and duplicate ids in the serialized output", () => {
    const snapshot = serializeWorkspaceSnapshot(
      emptySource({
        forces: [
          makeForce(""),
          makeForce("same"),
          makeForce("same"),
        ],
      }),
    );
    const ids = snapshot.forces.map((force) => force.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
    expect(ids[1]).toBe("same");
    expect(ids[2]).not.toBe("same");
  });
});

describe("workspaceSnapshotBytes", () => {
  it("matches the UTF-8 byte length of the canonical JSON", () => {
    const snapshot = validSnapshot();
    const expected = new TextEncoder().encode(JSON.stringify(snapshot)).length;
    expect(workspaceSnapshotBytes(snapshot)).toBe(expected);
    expect(workspaceSnapshotBytes({ ...snapshot, version: 1 })).toBe(expected);
  });

  it("ignores unknown fields and grows with content", () => {
    const snapshot = validSnapshot();
    const withExtra = { ...snapshot, extra: "x".repeat(1000) };
    expect(workspaceSnapshotBytes(withExtra)).toBe(workspaceSnapshotBytes(snapshot));
    const richer = {
      ...snapshot,
      forces: [...snapshot.forces, makeForce("f2", { x: 3 })],
    };
    expect(workspaceSnapshotBytes(richer)).toBeGreaterThan(workspaceSnapshotBytes(snapshot));
  });

  it("counts multi-byte UTF-8 characters by their encoded length", () => {
    const snapshot: MechLabWorkspaceSnapshot = {
      ...validSnapshot(),
      forces: [makeForce("قوة")],
    };
    const expected = new TextEncoder().encode(JSON.stringify(snapshot)).length;
    expect(workspaceSnapshotBytes(snapshot)).toBe(expected);
  });
});

describe("areWorkspaceSnapshotsEqual", () => {
  it("returns true for identical canonical snapshots", () => {
    expect(areWorkspaceSnapshotsEqual(validSnapshot(), validSnapshot())).toBe(true);
  });

  it("detects value, unit, order and id differences", () => {
    const base = validSnapshot();
    expect(
      areWorkspaceSnapshotsEqual(base, {
        ...base,
        forces: [makeForce("f1", { magnitude: 6 })],
      }),
    ).toBe(false);
    expect(
      areWorkspaceSnapshotsEqual(base, {
        ...base,
        forces: [makeForce("f1", { unit: "N" })],
      }),
    ).toBe(false);
    expect(
      areWorkspaceSnapshotsEqual(base, {
        ...base,
        forces: [makeForce("f1"), makeForce("f2")],
      }),
    ).toBe(false);
    expect(
      areWorkspaceSnapshotsEqual(base, {
        ...base,
        supports: [makeSupport("other")],
      }),
    ).toBe(false);
    expect(
      areWorkspaceSnapshotsEqual(base, {
        ...base,
        moments: [makeMoment("m1", 2000)],
      }),
    ).toBe(false);
    expect(
      areWorkspaceSnapshotsEqual(base, {
        ...base,
        distributedLoads: [makeLoad("d1", { x2: 8 })],
      }),
    ).toBe(false);
  });

  it("is order-sensitive for arrays", () => {
    const forward: MechLabWorkspaceSnapshot = {
      ...validSnapshot(),
      forces: [makeForce("a"), makeForce("b")],
    };
    const reversed: MechLabWorkspaceSnapshot = {
      ...validSnapshot(),
      forces: [makeForce("b"), makeForce("a")],
    };
    expect(areWorkspaceSnapshotsEqual(forward, reversed)).toBe(false);
  });
});

describe("sanitizeWorkspaceSnapshot (tolerant)", () => {
  it("keeps valid snapshots unchanged", () => {
    expect(sanitizeWorkspaceSnapshot(validSnapshot())).toEqual(validSnapshot());
  });

  it("accepts an empty snapshot", () => {
    const empty: MechLabWorkspaceSnapshot = {
      version: 1,
      forces: [],
      supports: [],
      moments: [],
      distributedLoads: [],
    };
    expect(sanitizeWorkspaceSnapshot(empty)).toEqual(empty);
  });

  it("returns null for non-objects and wrong versions", () => {
    for (const raw of [
      null,
      undefined,
      "snapshot",
      42,
      true,
      [],
      {},
      { version: 2, forces: [], supports: [], moments: [], distributedLoads: [] },
      { version: "1", forces: [], supports: [], moments: [], distributedLoads: [] },
      { forces: [], supports: [], moments: [], distributedLoads: [] },
    ]) {
      expect(sanitizeWorkspaceSnapshot(raw)).toBeNull();
    }
  });

  it("returns null when any of the four arrays is missing or not an array", () => {
    const base = validSnapshot();
    for (const key of ["forces", "supports", "moments", "distributedLoads"] as const) {
      const missing = { ...base } as Record<string, unknown>;
      delete missing[key];
      expect(sanitizeWorkspaceSnapshot(missing)).toBeNull();
      expect(sanitizeWorkspaceSnapshot({ ...base, [key]: "nope" })).toBeNull();
    }
  });

  it("repairs ids, normalises angles and drops invalid entries", () => {
    const raw = {
      version: 1,
      extra: true,
      forces: [
        null,
        "force",
        { id: "bad", magnitude: -1, unit: "kN", angleDeg: 0, x: 0, y: 0 },
        { id: "bad-unit", magnitude: 1, unit: "lbf", angleDeg: 0, x: 0, y: 0 },
        { magnitude: 2, unit: "kN", angleDeg: 450, x: 1, y: 2 },
        { id: "dup", magnitude: 3, unit: "kN", angleDeg: -90, x: 0, y: 0 },
        { id: "dup", magnitude: 4, unit: "kN", angleDeg: 90, x: 0, y: 0 },
      ],
      supports: [
        null,
        { id: "roller", type: "roller", x: 6, y: 0, surfaceAngleDeg: 390 },
        { id: "pin", type: "pin", x: 0, y: 0, surfaceAngleDeg: 45 },
        { id: "bad-type", type: "spring", x: 0, y: 0 },
      ],
      moments: [
        null,
        { id: "nan", magnitudeNm: Number.NaN },
        { id: "far", magnitudeNm: 1e13 },
        { magnitudeNm: -4000 },
      ],
      distributedLoads: [
        null,
        { id: "reversed", x1: 6, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 },
        { x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 450 },
      ],
    };
    const snapshot = sanitizeWorkspaceSnapshot(raw);
    expect(snapshot).not.toBeNull();
    if (!snapshot) return;
    expect(snapshot.version).toBe(1);
    expect(Object.keys(snapshot).sort()).toEqual([
      "distributedLoads",
      "forces",
      "moments",
      "supports",
      "version",
    ]);

    expect(snapshot.forces).toHaveLength(3);
    expect(snapshot.forces[0]).toMatchObject({ magnitude: 2, unit: "kN", angleDeg: 90, x: 1, y: 2 });
    expect(snapshot.forces[1].id).toBe("dup");
    expect(snapshot.forces[1].angleDeg).toBe(270);
    expect(snapshot.forces[2].id).not.toBe("dup");
    expect(typeof snapshot.forces[2].id).toBe("string");
    expect(snapshot.forces[2].id.length).toBeGreaterThan(0);

    expect(snapshot.supports).toEqual([
      makeSupport("roller", { type: "roller", x: 6, y: 0, surfaceAngleDeg: 30 }),
      makeSupport("pin", { type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 }),
    ]);

    expect(snapshot.moments).toHaveLength(1);
    expect(snapshot.moments[0].magnitudeNm).toBe(-4000);
    expect(typeof snapshot.moments[0].id).toBe("string");

    expect(snapshot.distributedLoads).toHaveLength(1);
    expect(snapshot.distributedLoads[0]).toMatchObject({
      x1: 0,
      x2: 6,
      w1: 4,
      w2: 4,
      unit: "kN/m",
      angleDeg: 90,
    });
  });

  it("enforces the existing count caps tolerantly", () => {
    const snapshot = sanitizeWorkspaceSnapshot({
      version: 1,
      forces: [],
      supports: Array.from({ length: MAX_SUPPORTS + 3 }, (_, index) => makeSupport(`s${index}`)),
      moments: Array.from({ length: MAX_APPLIED_MOMENTS + 3 }, (_, index) => makeMoment(`m${index}`)),
      distributedLoads: Array.from({ length: MAX_DISTRIBUTED_LOADS + 3 }, (_, index) =>
        makeLoad(`d${index}`),
      ),
    });
    expect(snapshot?.supports).toHaveLength(MAX_SUPPORTS);
    expect(snapshot?.moments).toHaveLength(MAX_APPLIED_MOMENTS);
    expect(snapshot?.distributedLoads).toHaveLength(MAX_DISTRIBUTED_LOADS);
  });
});

describe("validateWorkspaceSnapshot (strict)", () => {
  it("accepts a valid snapshot and drops unknown fields", () => {
    const raw = {
      ...validSnapshot(),
      extra: "drop",
      forces: [{ ...makeForce("f1"), extra: 1 }],
      supports: [{ ...makeSupport("s1"), extra: 1 }],
      moments: [{ ...makeMoment("m1"), extra: 1 }],
      distributedLoads: [{ ...makeLoad("d1"), extra: 1 }],
    };
    const result = validateWorkspaceSnapshot(raw);
    expect(result).toEqual({ ok: true, snapshot: validSnapshot() });
  });

  it("accepts an empty snapshot with empty arrays", () => {
    const empty = {
      version: 1,
      forces: [],
      supports: [],
      moments: [],
      distributedLoads: [],
    };
    expect(validateWorkspaceSnapshot(empty)).toEqual({ ok: true, snapshot: empty });
  });

  it("normalises angles and irrelevant support angles", () => {
    const result = validateWorkspaceSnapshot({
      version: 1,
      forces: [makeForce("f1", { angleDeg: 450 })],
      supports: [
        makeSupport("s1", { type: "roller", surfaceAngleDeg: 390 }),
        makeSupport("s2", { type: "pin", surfaceAngleDeg: 45 }),
      ],
      moments: [makeMoment("m1")],
      distributedLoads: [makeLoad("d1", { angleDeg: -90 })],
    });
    expect(result).toEqual({
      ok: true,
      snapshot: {
        version: 1,
        forces: [makeForce("f1", { angleDeg: 90 })],
        supports: [
          makeSupport("s1", { type: "roller", surfaceAngleDeg: 30 }),
          makeSupport("s2", { type: "pin", surfaceAngleDeg: 0 }),
        ],
        moments: [makeMoment("m1")],
        distributedLoads: [makeLoad("d1", { angleDeg: 270 })],
      },
    });
  });

  it("rejects non-objects, wrong versions and missing arrays", () => {
    for (const raw of [null, undefined, "x", 42, [], {}, { version: 2 }]) {
      expect(validateWorkspaceSnapshot(raw)).toEqual({ ok: false });
    }
    const base = validSnapshot();
    for (const key of ["forces", "supports", "moments", "distributedLoads"] as const) {
      const missing = { ...base } as Record<string, unknown>;
      delete missing[key];
      expect(validateWorkspaceSnapshot(missing)).toEqual({ ok: false });
      expect(validateWorkspaceSnapshot({ ...base, [key]: "nope" })).toEqual({ ok: false });
      expect(validateWorkspaceSnapshot({ ...base, [key]: null })).toEqual({ ok: false });
    }
  });

  it("rejects invalid entries of every kind", () => {
    const base = validSnapshot();
    const invalid: Array<[keyof MechLabWorkspaceSnapshot, unknown]> = [
      ["forces", [null]],
      ["forces", [{ ...makeForce("f1"), magnitude: -1 }]],
      ["forces", [{ ...makeForce("f1"), magnitude: "5" }]],
      ["forces", [{ ...makeForce("f1"), unit: "lbf" }]],
      ["forces", [{ ...makeForce("f1"), angleDeg: Number.NaN }]],
      ["forces", [{ ...makeForce("f1"), x: 1e12 }]],
      ["supports", [null]],
      ["supports", [{ ...makeSupport("s1"), type: "spring" }]],
      ["supports", [{ ...makeSupport("s1"), x: "0" }]],
      ["supports", [{ ...makeSupport("s1"), type: "roller", surfaceAngleDeg: Number.NaN }]],
      ["supports", [{ ...makeSupport("s1"), type: "roller", surfaceAngleDeg: undefined }]],
      ["moments", [null]],
      ["moments", [{ ...makeMoment("m1"), magnitudeNm: "500" }]],
      ["moments", [{ ...makeMoment("m1"), magnitudeNm: 1e13 }]],
      ["distributedLoads", [null]],
      ["distributedLoads", [{ ...makeLoad("d1"), unit: "lb/ft" }]],
      ["distributedLoads", [{ ...makeLoad("d1"), x2: 0 }]],
      ["distributedLoads", [{ ...makeLoad("d1"), w1: -1 }]],
      ["distributedLoads", [{ ...makeLoad("d1"), w1: 0, w2: 0 }]],
      ["distributedLoads", [{ ...makeLoad("d1"), angleDeg: "270" }]],
      ["distributedLoads", [{ ...makeLoad("d1"), w2: Number.POSITIVE_INFINITY }]],
    ];
    for (const [key, value] of invalid) {
      expect(validateWorkspaceSnapshot({ ...base, [key]: value }), key).toEqual({ ok: false });
    }
  });

  it("rejects missing, empty and duplicate ids", () => {
    const cases: Array<Record<string, unknown>> = [
      { forces: [makeForce("")] },
      { forces: [{ magnitude: 5, unit: "kN", angleDeg: 0, x: 0, y: 0 }] },
      { forces: [makeForce("f1"), makeForce("f1")] },
      { supports: [makeSupport("")] },
      { supports: [{ type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 }] },
      { supports: [makeSupport("s1"), makeSupport("s1")] },
      { moments: [makeMoment("")] },
      { moments: [{ magnitudeNm: 100 }] },
      { moments: [makeMoment("m1"), makeMoment("m1")] },
      { distributedLoads: [makeLoad("")] },
      { distributedLoads: [{ x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 }] },
      { distributedLoads: [makeLoad("d1"), makeLoad("d1")] },
    ];
    for (const overrides of cases) {
      expect(validateWorkspaceSnapshot({ ...validSnapshot(), ...overrides })).toEqual({
        ok: false,
      });
    }
  });

  it("rejects snapshots over the count caps", () => {
    const base = validSnapshot();
    expect(
      validateWorkspaceSnapshot({
        ...base,
        supports: Array.from({ length: MAX_SUPPORTS + 1 }, (_, i) => makeSupport(`s${i}`)),
      }),
    ).toEqual({ ok: false });
    expect(
      validateWorkspaceSnapshot({
        ...base,
        moments: Array.from({ length: MAX_APPLIED_MOMENTS + 1 }, (_, i) => makeMoment(`m${i}`)),
      }),
    ).toEqual({ ok: false });
    expect(
      validateWorkspaceSnapshot({
        ...base,
        distributedLoads: Array.from({ length: MAX_DISTRIBUTED_LOADS + 1 }, (_, i) =>
          makeLoad(`d${i}`),
        ),
      }),
    ).toEqual({ ok: false });
  });

  it("accepts snapshots right at the count caps", () => {
    const result = validateWorkspaceSnapshot({
      version: 1,
      forces: [makeForce("f1")],
      supports: Array.from({ length: MAX_SUPPORTS }, (_, i) => makeSupport(`s${i}`)),
      moments: Array.from({ length: MAX_APPLIED_MOMENTS }, (_, i) => makeMoment(`m${i}`)),
      distributedLoads: Array.from({ length: MAX_DISTRIBUTED_LOADS }, (_, i) =>
        makeLoad(`d${i}`),
      ),
    });
    expect(result.ok).toBe(true);
  });

  it("rejects snapshots whose JSON exceeds the 64 KiB limit", () => {
    const longId = "f".repeat(80);
    const forces = Array.from({ length: 600 }, (_, index) =>
      makeForce(`${longId}${String(index).padStart(4, "0")}`, { x: index }),
    );
    const raw = { version: 1, forces, supports: [], moments: [], distributedLoads: [] };
    expect(validateWorkspaceSnapshot(raw)).toEqual({ ok: false });
  });

  it("accepts a snapshot just under the 64 KiB limit", () => {
    const longId = "f".repeat(80);
    const forces = Array.from({ length: 300 }, (_, index) =>
      makeForce(`${longId}${String(index).padStart(4, "0")}`, { x: index }),
    );
    const raw = { version: 1, forces, supports: [], moments: [], distributedLoads: [] };
    const bytes = workspaceSnapshotBytes(raw as unknown as MechLabWorkspaceSnapshot);
    expect(bytes).toBeLessThanOrEqual(MAX_WORKSPACE_SNAPSHOT_BYTES);
    const result = validateWorkspaceSnapshot(raw);
    expect(result.ok).toBe(true);
  });

  it("accepts the output of serializeWorkspaceSnapshot", () => {
    const snapshot = serializeWorkspaceSnapshot(
      emptySource({
        forces: [makeForce("f1", { angleDeg: 450 })],
        supports: [makeSupport("s1", { type: "fixed", surfaceAngleDeg: 90 })],
        moments: [makeMoment("m1", -250)],
        distributedLoads: [makeLoad("d1", { unit: "N/m", angleDeg: -30 })],
      }),
    );
    expect(validateWorkspaceSnapshot(snapshot)).toEqual({ ok: true, snapshot });
  });
});

describe("restoreWorkspaceSnapshot", () => {
  it("returns a canonical copy of a captured snapshot", () => {
    const snapshot = validSnapshot();
    const restored = restoreWorkspaceSnapshot(snapshot);
    expect(restored).toEqual(snapshot);
    expect(restored).not.toBe(snapshot);
    expect(restored?.forces).not.toBe(snapshot.forces);
  });

  it("accepts an empty snapshot", () => {
    const empty: MechLabWorkspaceSnapshot = {
      version: 1,
      forces: [],
      supports: [],
      moments: [],
      distributedLoads: [],
    };
    expect(restoreWorkspaceSnapshot(empty)).toEqual(empty);
  });

  it("keeps ids and order while normalising angles and dropping unknown fields", () => {
    const raw = {
      version: 1,
      extra: "drop",
      forces: [
        { ...makeForce("f2"), extra: 1 },
        makeForce("f1", { angleDeg: -90, unit: "N" }),
      ],
      supports: [makeSupport("s1", { type: "roller", surfaceAngleDeg: 390, extra: 1 })],
      moments: [makeMoment("m1", -250)],
      distributedLoads: [makeLoad("d1", { angleDeg: 450, extra: 1 })],
    };
    const restored = restoreWorkspaceSnapshot(raw);
    expect(restored).toEqual({
      version: 1,
      forces: [
        makeForce("f2"),
        makeForce("f1", { angleDeg: 270, unit: "N" }),
      ],
      supports: [makeSupport("s1", { type: "roller", surfaceAngleDeg: 30 })],
      moments: [makeMoment("m1", -250)],
      distributedLoads: [makeLoad("d1", { angleDeg: 90 })],
    });
    expect(Object.keys(restored ?? {}).sort()).toEqual([
      "distributedLoads",
      "forces",
      "moments",
      "supports",
      "version",
    ]);
  });

  it("returns null for malformed snapshots", () => {
    for (const raw of [
      null,
      undefined,
      "snapshot",
      42,
      true,
      [],
      {},
      { version: 2, forces: [], supports: [], moments: [], distributedLoads: [] },
      { forces: [], supports: [], moments: [], distributedLoads: [] },
    ]) {
      expect(restoreWorkspaceSnapshot(raw)).toBeNull();
    }
    const base = validSnapshot();
    for (const key of ["forces", "supports", "moments", "distributedLoads"] as const) {
      const missing = { ...base } as Record<string, unknown>;
      delete missing[key];
      expect(restoreWorkspaceSnapshot(missing)).toBeNull();
      expect(restoreWorkspaceSnapshot({ ...base, [key]: "nope" })).toBeNull();
    }
  });

  it("rejects invalid entries, missing ids and duplicate ids", () => {
    const base = validSnapshot();
    const invalid: Array<Record<string, unknown>> = [
      { forces: [null] },
      { forces: [{ ...makeForce("f1"), magnitude: -1 }] },
      { forces: [makeForce("")] },
      { forces: [{ magnitude: 5, unit: "kN", angleDeg: 0, x: 0, y: 0 }] },
      { forces: [makeForce("f1"), makeForce("f1")] },
      { supports: [{ ...makeSupport("s1"), type: "spring" }] },
      { supports: [makeSupport("s1"), makeSupport("s1")] },
      { moments: [{ ...makeMoment("m1"), magnitudeNm: 1e13 }] },
      { moments: [makeMoment("m1"), makeMoment("m1")] },
      { distributedLoads: [{ ...makeLoad("d1"), w1: 0, w2: 0 }] },
      { distributedLoads: [makeLoad("d1"), makeLoad("d1")] },
    ];
    for (const overrides of invalid) {
      expect(restoreWorkspaceSnapshot({ ...base, ...overrides })).toBeNull();
    }
  });

  it("restores captured snapshots that exceed the 64 KiB save limit", () => {
    const longId = "f".repeat(80);
    const forces = Array.from({ length: 600 }, (_, index) =>
      makeForce(`${longId}${String(index).padStart(4, "0")}`, { x: index }),
    );
    const raw = { version: 1, forces, supports: [], moments: [], distributedLoads: [] };
    expect(
      workspaceSnapshotBytes(raw as unknown as MechLabWorkspaceSnapshot),
    ).toBeGreaterThan(MAX_WORKSPACE_SNAPSHOT_BYTES);
    expect(validateWorkspaceSnapshot(raw)).toEqual({ ok: false });
    const restored = restoreWorkspaceSnapshot(raw);
    expect(restored).not.toBeNull();
    expect(restored?.forces).toHaveLength(600);
    expect(restored?.forces[0].id).toBe(`${longId}0000`);
  });
});
