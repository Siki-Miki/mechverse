import { describe, expect, it } from "vitest";
import {
  convertDistributedDraftUnit,
  distributedLoadDraftFromSpec,
  emptyDistributedDraft,
  switchDistributedDraftKind,
  validateDistributedLoadDraft,
  type DistributedLoadDraft,
} from "./distributedLoadDraft";

function draft(
  overrides: Partial<DistributedLoadDraft> = {},
): DistributedLoadDraft {
  return {
    kind: "uniform",
    x1: "0",
    x2: "6",
    w1: "4",
    w2: "4",
    unit: "kN/m",
    angleDeg: "270",
    ...overrides,
  };
}

describe("distributed load drafts", () => {
  it("creates an empty add draft with sensible defaults", () => {
    expect(emptyDistributedDraft()).toEqual({
      kind: "uniform",
      x1: "0",
      x2: "6",
      w1: "",
      w2: "",
      unit: "kN/m",
      angleDeg: "270",
    });
    expect(emptyDistributedDraft("N/m").unit).toBe("N/m");
  });

  it("builds a draft from a spec and derives its kind", () => {
    expect(
      distributedLoadDraftFromSpec({
        x1: 0,
        x2: 6,
        w1: 4,
        w2: 4,
        unit: "kN/m",
        angleDeg: 270,
      }),
    ).toEqual({
      kind: "uniform",
      x1: "0",
      x2: "6",
      w1: "4",
      w2: "4",
      unit: "kN/m",
      angleDeg: "270",
    });

    expect(
      distributedLoadDraftFromSpec({
        x1: 0,
        x2: 6,
        w1: 0,
        w2: 12,
        unit: "kN/m",
        angleDeg: 270,
      }).kind,
    ).toBe("triangular");

    expect(
      distributedLoadDraftFromSpec({
        x1: 0,
        x2: 6,
        w1: 12,
        w2: 0,
        unit: "kN/m",
        angleDeg: 90,
      }).kind,
    ).toBe("triangular");

    expect(
      distributedLoadDraftFromSpec({
        x1: 2,
        x2: 6,
        w1: 2,
        w2: 6,
        unit: "N/m",
        angleDeg: -90,
      }),
    ).toEqual({
      kind: "trapezoidal",
      x1: "2",
      x2: "6",
      w1: "2",
      w2: "6",
      unit: "N/m",
      angleDeg: "-90",
    });
  });

  it("validates a uniform draft and mirrors the single intensity", () => {
    const result = validateDistributedLoadDraft(
      draft({ w1: "4", w2: "99" }),
    );
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.values).toEqual({
        x1: 0,
        x2: 6,
        w1: 4,
        w2: 4,
        unit: "kN/m",
        angleDeg: 270,
      });
    }
  });

  it("normalises the angle for valid drafts", () => {
    const result = validateDistributedLoadDraft(draft({ angleDeg: "450" }));
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.values.angleDeg).toBe(90);
  });

  it("accepts triangular drafts with exactly one zero end", () => {
    const increasing = validateDistributedLoadDraft(
      draft({ kind: "triangular", w1: "0", w2: "12" }),
    );
    expect(increasing.valid).toBe(true);
    if (increasing.valid) {
      expect(increasing.values.w1).toBe(0);
      expect(increasing.values.w2).toBe(12);
    }

    const decreasing = validateDistributedLoadDraft(
      draft({ kind: "triangular", w1: "12", w2: "0" }),
    );
    expect(decreasing.valid).toBe(true);
  });

  it("rejects a triangular draft with both ends positive", () => {
    const result = validateDistributedLoadDraft(
      draft({ kind: "triangular", w1: "4", w2: "6" }),
    );
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.w2).toBe(
        "Triangular load: set one end intensity to zero.",
      );
    }
  });

  it("accepts trapezoidal drafts with distinct positive ends", () => {
    const result = validateDistributedLoadDraft(
      draft({ kind: "trapezoidal", x1: "2", x2: "6", w1: "2", w2: "6" }),
    );
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.values).toEqual({
        x1: 2,
        x2: 6,
        w1: 2,
        w2: 6,
        unit: "kN/m",
        angleDeg: 270,
      });
    }
  });

  it("rejects trapezoidal drafts with a zero or equal end", () => {
    const zeroStart = validateDistributedLoadDraft(
      draft({ kind: "trapezoidal", w1: "0", w2: "6" }),
    );
    expect(zeroStart.valid).toBe(false);
    if (!zeroStart.valid) {
      expect(zeroStart.errors.w1).toBe(
        "Trapezoidal load: both end intensities must be greater than zero.",
      );
    }

    const zeroEnd = validateDistributedLoadDraft(
      draft({ kind: "trapezoidal", w1: "6", w2: "0" }),
    );
    expect(zeroEnd.valid).toBe(false);
    if (!zeroEnd.valid) {
      expect(zeroEnd.errors.w2).toBe(
        "Trapezoidal load: both end intensities must be greater than zero.",
      );
    }

    const equal = validateDistributedLoadDraft(
      draft({ kind: "trapezoidal", w1: "4", w2: "4" }),
    );
    expect(equal.valid).toBe(false);
    if (!equal.valid) {
      expect(equal.errors.w2).toBe("Trapezoidal load: w1 and w2 must differ.");
    }
  });

  it("reports missing and non-numeric field errors", () => {
    const empty = validateDistributedLoadDraft(
      draft({
        kind: "trapezoidal",
        x1: "",
        x2: "abc",
        w1: "",
        w2: "xyz",
        angleDeg: "",
      }),
    );
    expect(empty.valid).toBe(false);
    if (!empty.valid) {
      expect(empty.errors).toEqual({
        x1: "Enter x1.",
        x2: "x2 must be a number.",
        w1: "Enter the intensity at x1.",
        w2: "Intensity must be a number.",
        angleDeg: "Enter an angle.",
      });
    }

    const missingW2 = validateDistributedLoadDraft(
      draft({ kind: "trapezoidal", w2: "" }),
    );
    expect(missingW2.valid).toBe(false);
    if (!missingW2.valid) {
      expect(missingW2.errors.w2).toBe("Enter the intensity at x2.");
    }

    const badAngle = validateDistributedLoadDraft(draft({ angleDeg: "NaN" }));
    expect(badAngle.valid).toBe(false);
    if (!badAngle.valid) {
      expect(badAngle.errors.angleDeg).toBe("Angle must be a number.");
    }
  });

  it("maps domain errors from the engine onto draft fields", () => {
    const reversed = validateDistributedLoadDraft(draft({ x1: "6", x2: "3" }));
    expect(reversed.valid).toBe(false);
    if (!reversed.valid) expect(reversed.errors.x2).toBe("x2 must be greater than x1.");

    const negative = validateDistributedLoadDraft(draft({ w1: "-1", w2: "-1" }));
    expect(negative.valid).toBe(false);
    if (!negative.valid) {
      expect(negative.errors.w1).toBe("Intensity cannot be negative.");
      expect(negative.errors.w2).toBe("Intensity cannot be negative.");
    }

    const zero = validateDistributedLoadDraft(draft({ w1: "0", w2: "0" }));
    expect(zero.valid).toBe(false);
    if (!zero.valid) {
      expect(zero.errors.w1).toBe("Total distributed load must be greater than zero.");
    }

    const farX = validateDistributedLoadDraft(draft({ x1: "-1e10" }));
    expect(farX.valid).toBe(false);
    if (!farX.valid) {
      expect(farX.errors.x1).toBe("x is outside the supported range (±1e9 m).");
    }
  });

  it("preserves stored precision and tiny intensities when building an edit draft", () => {
    const spec = {
      x1: 0.1234567890123456,
      x2: 6.987654321098765,
      w1: 1.2345678901234567,
      w2: 4.321e-10,
      unit: "N/m" as const,
      angleDeg: 359.999999999999,
    };
    const initial = distributedLoadDraftFromSpec(spec);
    expect(initial.kind).toBe("trapezoidal");
    expect(initial.x1).toBe(String(spec.x1));
    expect(initial.w2).toBe(String(spec.w2));
    expect(initial.w2).not.toBe("0");

    const unchanged = validateDistributedLoadDraft(initial);
    expect(unchanged.valid).toBe(true);
    if (unchanged.valid) expect(unchanged.values).toEqual(spec);

    // Editing one field must leave every untouched stored value exact.
    const edited = validateDistributedLoadDraft({ ...initial, x2: "7" });
    expect(edited.valid).toBe(true);
    if (edited.valid) {
      expect(edited.values.x2).toBe(7);
      expect(edited.values.x1).toBe(spec.x1);
      expect(edited.values.w1).toBe(spec.w1);
      expect(edited.values.w2).toBe(spec.w2);
      expect(edited.values.angleDeg).toBe(spec.angleDeg);
    }
  });

  it("keeps tiny positive uniform intensities instead of rounding them to zero", () => {
    const tiny = 2e-10;
    const tinyDraft = distributedLoadDraftFromSpec({
      x1: 0,
      x2: 6,
      w1: tiny,
      w2: tiny,
      unit: "N/m",
      angleDeg: 270,
    });
    expect(tinyDraft.kind).toBe("uniform");
    expect(tinyDraft.w1).not.toBe("0");
    expect(tinyDraft.w2).not.toBe("0");
    expect(Number(tinyDraft.w1)).toBe(tiny);
    expect(Number(tinyDraft.w2)).toBe(tiny);
    const roundTrip = validateDistributedLoadDraft(tinyDraft);
    expect(roundTrip.valid).toBe(true);
    if (roundTrip.valid) {
      expect(roundTrip.values.w1).toBe(tiny);
      expect(roundTrip.values.w2).toBe(tiny);
    }
  });

  it("switches shapes while keeping intensities usable", () => {
    // Uniform with both ends positive -> triangular zeros one end.
    const toTriangular = switchDistributedDraftKind(
      draft({ kind: "uniform", w1: "4", w2: "4" }),
      "triangular",
    );
    expect(toTriangular).toMatchObject({
      kind: "triangular",
      w1: "4",
      w2: "0",
    });
    expect(validateDistributedLoadDraft(toTriangular).valid).toBe(true);

    // Valid triangular -> uniform copies the positive end into both fields.
    const toUniform = switchDistributedDraftKind(
      draft({ kind: "triangular", w1: "0", w2: "4" }),
      "uniform",
    );
    expect(toUniform).toMatchObject({ kind: "uniform", w1: "4", w2: "4" });
    expect(validateDistributedLoadDraft(toUniform).valid).toBe(true);

    const decreasing = switchDistributedDraftKind(
      draft({ kind: "triangular", w1: "4", w2: "0" }),
      "uniform",
    );
    expect(decreasing).toMatchObject({ w1: "4", w2: "4" });

    // A blank opposite end stays free to fill unless the shape requires "0".
    const positiveStart = switchDistributedDraftKind(
      draft({ kind: "trapezoidal", w1: "4", w2: "" }),
      "triangular",
    );
    expect(positiveStart).toMatchObject({
      kind: "triangular",
      w1: "4",
      w2: "",
    });
    const positiveEnd = switchDistributedDraftKind(
      draft({ kind: "trapezoidal", w1: "", w2: "6" }),
      "triangular",
    );
    expect(positiveEnd).toMatchObject({
      kind: "triangular",
      w1: "",
      w2: "6",
    });
    const mixed = switchDistributedDraftKind(
      draft({ kind: "trapezoidal", w1: "4", w2: "6" }),
      "triangular",
    );
    expect(mixed).toMatchObject({ kind: "triangular", w1: "4", w2: "0" });

    // Both blank -> one exact zero end.
    const fromBlank = switchDistributedDraftKind(
      draft({ kind: "uniform", w1: "", w2: "" }),
      "triangular",
    );
    expect(fromBlank).toMatchObject({
      kind: "triangular",
      w1: "",
      w2: "0",
    });

    // Blank triangular -> uniform stays blank; trapezoidal invents nothing.
    const blankUniform = switchDistributedDraftKind(
      draft({ kind: "triangular", w1: "0", w2: "" }),
      "uniform",
    );
    expect(blankUniform).toMatchObject({
      kind: "uniform",
      w1: "",
      w2: "",
    });
    const trapezoidal = switchDistributedDraftKind(
      draft({ kind: "uniform", w1: "4", w2: "4" }),
      "trapezoidal",
    );
    expect(trapezoidal).toMatchObject({
      kind: "trapezoidal",
      w1: "4",
      w2: "4",
    });
  });

  it("returns the same draft when the shape does not change", () => {
    const current = draft({ kind: "uniform", w1: "4", w2: "4" });
    expect(switchDistributedDraftKind(current, "uniform")).toBe(current);
  });

  it("converts units while preserving physical intensities", () => {
    const kN = draft({ w1: "4", w2: "2", unit: "kN/m" });
    const inN = convertDistributedDraftUnit(kN, "N/m");
    expect(inN.unit).toBe("N/m");
    expect(inN.w1).toBe("4000");
    expect(inN.w2).toBe("2000");
    expect(inN.x1).toBe("0");
    expect(inN.x2).toBe("6");

    const back = convertDistributedDraftUnit(inN, "kN/m");
    expect(back.w1).toBe("4");
    expect(back.w2).toBe("2");

    const same = convertDistributedDraftUnit(kN, "kN/m");
    expect(same).toBe(kN);

    const partial = convertDistributedDraftUnit(
      draft({ w1: "", w2: "2", unit: "kN/m" }),
      "N/m",
    );
    expect(partial.w1).toBe("");
    expect(partial.w2).toBe("2000");
  });
});
