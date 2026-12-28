import { describe, expect, it } from "vitest";
import {
  convertDraftUnit,
  draftFromSpec,
  emptyDraft,
  formatDraftNumber,
  parseDraftNumber,
  validateDraft,
  type ForceDraft,
} from "./forceDraft";

function draft(overrides: Partial<ForceDraft> = {}): ForceDraft {
  return { magnitude: "5", unit: "kN", angleDeg: "30", x: "2", y: "-1.5", ...overrides };
}

describe("draft helpers", () => {
  it("creates an empty add draft with sensible defaults", () => {
    expect(emptyDraft()).toEqual({ magnitude: "", unit: "kN", angleDeg: "0", x: "0", y: "0" });
    expect(emptyDraft("N").unit).toBe("N");
  });

  it("builds a draft from a stored spec without trailing zeros", () => {
    expect(
      draftFromSpec({ magnitude: 4, unit: "kN", angleDeg: 90, x: 2, y: 0 }),
    ).toEqual({ magnitude: "4", unit: "kN", angleDeg: "90", x: "2", y: "0" });
    expect(
      draftFromSpec({ magnitude: 0.125, unit: "N", angleDeg: 45.5, x: -3.25, y: 1.5 }),
    ).toEqual({ magnitude: "0.125", unit: "N", angleDeg: "45.5", x: "-3.25", y: "1.5" });
  });

  it("parses typed numbers and rejects blanks and non-finite text", () => {
    expect(parseDraftNumber("12.5")).toBe(12.5);
    expect(parseDraftNumber("  -3 ")).toBe(-3);
    expect(parseDraftNumber("1e3")).toBe(1000);
    expect(parseDraftNumber("+0.5")).toBe(0.5);
    expect(parseDraftNumber("")).toBeNull();
    expect(parseDraftNumber("   ")).toBeNull();
    expect(parseDraftNumber("abc")).toBeNull();
    expect(parseDraftNumber("1,000")).toBeNull();
    expect(parseDraftNumber("Infinity")).toBeNull();
  });

  it("formats numbers compactly for form fields", () => {
    expect(formatDraftNumber(4)).toBe("4");
    expect(formatDraftNumber(2.5)).toBe("2.5");
    expect(formatDraftNumber(0.125)).toBe("0.125");
    expect(formatDraftNumber(-0.0001)).toBe("-0.0001");
    expect(formatDraftNumber(-0)).toBe("0");
    expect(formatDraftNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatDraftNumber(Number.NaN)).toBe("");
    expect(formatDraftNumber(Number.POSITIVE_INFINITY)).toBe("");
  });
});

describe("validateDraft", () => {
  it("accepts a complete draft and normalises the angle", () => {
    const result = validateDraft(draft());
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.values).toEqual({ magnitude: 5, unit: "kN", angleDeg: 30, x: 2, y: -1.5 });
    expect(result.errors).toEqual({});
  });

  it("normalises negative and oversized angles into [0, 360)", () => {
    const negative = validateDraft(draft({ angleDeg: "-30" }));
    expect(negative.valid && negative.values.angleDeg).toBe(330);
    const wrapped = validateDraft(draft({ angleDeg: "390" }));
    expect(wrapped.valid && wrapped.values.angleDeg).toBe(30);
    const straight = validateDraft(draft({ angleDeg: "360" }));
    expect(straight.valid && straight.values.angleDeg).toBe(0);
  });

  it("reports a message for every empty field", () => {
    const result = validateDraft({ magnitude: "", unit: "kN", angleDeg: "", x: "", y: "  " });
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({
      magnitude: "Enter a magnitude.",
      angleDeg: "Enter an angle.",
      x: "Enter an x coordinate.",
      y: "Enter a y coordinate.",
    });
  });

  it("reports non-numeric input per field", () => {
    const result = validateDraft(draft({ magnitude: "abc", angleDeg: "30deg", x: "1,5", y: "—" }));
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({
      magnitude: "Magnitude must be a number.",
      angleDeg: "Angle must be a number.",
      x: "x must be a number.",
      y: "y must be a number.",
    });
  });

  it("surfaces engine range and sign rules as field errors", () => {
    const negative = validateDraft(draft({ magnitude: "-5" }));
    expect(negative.valid).toBe(false);
    expect(negative.errors.magnitude).toBe("Magnitude must be greater than 0.");

    const tooLarge = validateDraft(draft({ magnitude: "2000000000", unit: "kN" }));
    expect(tooLarge.valid).toBe(false);
    expect(tooLarge.errors.magnitude).toMatch(/range/i);

    const farAway = validateDraft(draft({ x: "1e12" }));
    expect(farAway.valid).toBe(false);
    expect(farAway.errors.x).toMatch(/range/i);
  });

  it("rejects a zero magnitude with a field error", () => {
    const result = validateDraft(draft({ magnitude: "0" }));
    expect(result.valid).toBe(false);
    expect(result.errors.magnitude).toBe("Magnitude must be greater than 0.");
  });
});

describe("convertDraftUnit", () => {
  it("converts a valid magnitude between kN and N", () => {
    const asNewtons = convertDraftUnit(draft({ magnitude: "2" }), "N");
    expect(asNewtons.unit).toBe("N");
    expect(asNewtons.magnitude).toBe("2000");

    const backToKilonewtons = convertDraftUnit(asNewtons, "kN");
    expect(backToKilonewtons.unit).toBe("kN");
    expect(backToKilonewtons.magnitude).toBe("2");
  });

  it("keeps fractional values readable", () => {
    const converted = convertDraftUnit(draft({ magnitude: "2.5", unit: "kN" }), "N");
    expect(converted.magnitude).toBe("2500");
    const small = convertDraftUnit(draft({ magnitude: "250", unit: "N" }), "kN");
    expect(small.magnitude).toBe("0.25");
  });

  it("switches unit without touching an empty or invalid magnitude", () => {
    const blank = convertDraftUnit(draft({ magnitude: "" }), "N");
    expect(blank.magnitude).toBe("");
    expect(blank.unit).toBe("N");

    const invalid = convertDraftUnit(draft({ magnitude: "abc" }), "N");
    expect(invalid.magnitude).toBe("abc");
    expect(invalid.unit).toBe("N");
  });

  it("returns the same draft when the unit does not change", () => {
    const original = draft();
    expect(convertDraftUnit(original, "kN")).toBe(original);
  });
});
