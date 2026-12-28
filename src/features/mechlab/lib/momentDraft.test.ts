import { describe, expect, it } from "vitest";
import { MAX_MOMENT_NM } from "../engine/equilibrium";
import {
  convertMomentDraftUnit,
  emptyMomentDraft,
  MOMENT_UNITS,
  parseMomentDraft,
  type MomentDraft,
} from "./momentDraft";

function draft(overrides: Partial<MomentDraft> = {}): MomentDraft {
  return { magnitude: "4500", unit: "N·m", ...overrides };
}

describe("moment draft helpers", () => {
  it("offers both N·m and kN·m units and defaults to N·m", () => {
    expect(MOMENT_UNITS).toEqual(["N·m", "kN·m"]);
    expect(emptyMomentDraft()).toEqual({ magnitude: "", unit: "N·m" });
    expect(emptyMomentDraft("kN·m")).toEqual({ magnitude: "", unit: "kN·m" });
  });

  it("converts a valid magnitude between N·m and kN·m", () => {
    const asKilonewtonMetres = convertMomentDraftUnit(draft({ magnitude: "4500" }), "kN·m");
    expect(asKilonewtonMetres).toEqual({ magnitude: "4.5", unit: "kN·m" });

    const backToNewtonMetres = convertMomentDraftUnit(asKilonewtonMetres, "N·m");
    expect(backToNewtonMetres).toEqual({ magnitude: "4500", unit: "N·m" });
  });

  it("round-trips a fractional value without losing intent", () => {
    const original = draft({ magnitude: "1.25", unit: "kN·m" });
    const roundTripped = convertMomentDraftUnit(
      convertMomentDraftUnit(original, "N·m"),
      "kN·m",
    );
    expect(roundTripped).toEqual(original);
  });

  it("preserves empty or invalid text when switching units", () => {
    expect(convertMomentDraftUnit(draft({ magnitude: "" }), "kN·m")).toEqual({
      magnitude: "",
      unit: "kN·m",
    });
    expect(convertMomentDraftUnit(draft({ magnitude: "abc" }), "kN·m")).toEqual({
      magnitude: "abc",
      unit: "kN·m",
    });
  });

  it("returns the same draft when the unit does not change", () => {
    const original = draft();
    expect(convertMomentDraftUnit(original, "N·m")).toBe(original);
  });

  it("reports empty, non-numeric and non-positive magnitudes", () => {
    expect(parseMomentDraft({ magnitude: "", unit: "N·m" })).toEqual({ error: "empty" });
    expect(parseMomentDraft({ magnitude: "   ", unit: "kN·m" })).toEqual({ error: "empty" });
    expect(parseMomentDraft({ magnitude: "abc", unit: "N·m" })).toEqual({ error: "nan" });
    expect(parseMomentDraft({ magnitude: "0", unit: "N·m" })).toEqual({
      error: "notPositive",
    });
    expect(parseMomentDraft({ magnitude: "-5", unit: "kN·m" })).toEqual({
      error: "notPositive",
    });
  });

  it("parses 4.5 kN·m and 4500 N·m to the same base value", () => {
    const kilonewtonMetres = parseMomentDraft({ magnitude: "4.5", unit: "kN·m" });
    const newtonMetres = parseMomentDraft({ magnitude: "4500", unit: "N·m" });
    expect(kilonewtonMetres).toEqual({ magnitudeNm: 4500 });
    expect(newtonMetres).toEqual({ magnitudeNm: 4500 });
  });

  it("accepts the maximum moment and rejects values just above it", () => {
    const atLimit = parseMomentDraft({
      magnitude: String(MAX_MOMENT_NM),
      unit: "N·m",
    });
    expect(atLimit).toEqual({ magnitudeNm: MAX_MOMENT_NM });

    const aboveLimit = parseMomentDraft({
      magnitude: String(MAX_MOMENT_NM + 1),
      unit: "N·m",
    });
    expect(aboveLimit).toEqual({ error: "range" });

    const atLimitKn = parseMomentDraft({
      magnitude: String(MAX_MOMENT_NM / 1000),
      unit: "kN·m",
    });
    expect(atLimitKn).toEqual({ magnitudeNm: MAX_MOMENT_NM });

    const aboveLimitKn = parseMomentDraft({
      magnitude: String(MAX_MOMENT_NM / 1000 + 1),
      unit: "kN·m",
    });
    expect(aboveLimitKn).toEqual({ error: "range" });
  });
});
