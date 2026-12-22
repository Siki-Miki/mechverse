import { describe, expect, it } from "vitest";
import {
  emptySupportDraft,
  supportDraftFromSpec,
  validateSupportDraft,
} from "./supportDraft";

describe("support drafts", () => {
  it("creates a valid default pin draft", () => {
    const draft = emptySupportDraft();
    expect(draft).toEqual({ type: "pin", x: "0", y: "0", surfaceAngleDeg: "0" });
    const result = validateSupportDraft(draft);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.values).toEqual({ type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 });
    }
  });

  it("round-trips a roller spec through draft strings", () => {
    const draft = supportDraftFromSpec({
      type: "roller",
      x: 6.5,
      y: -1.25,
      surfaceAngleDeg: 30,
    });
    expect(draft).toEqual({ type: "roller", x: "6.5", y: "-1.25", surfaceAngleDeg: "30" });
    const result = validateSupportDraft(draft);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.values).toEqual({
        type: "roller",
        x: 6.5,
        y: -1.25,
        surfaceAngleDeg: 30,
      });
    }
  });

  it("normalises roller surface angles into [0, 360)", () => {
    const negative = validateSupportDraft({
      type: "roller",
      x: "2",
      y: "0",
      surfaceAngleDeg: "-30",
    });
    expect(negative.valid).toBe(true);
    if (negative.valid) expect(negative.values.surfaceAngleDeg).toBe(330);

    const fullTurn = validateSupportDraft({
      type: "roller",
      x: "2",
      y: "0",
      surfaceAngleDeg: "390",
    });
    expect(fullTurn.valid).toBe(true);
    if (fullTurn.valid) expect(fullTurn.values.surfaceAngleDeg).toBe(30);
  });

  it("ignores the surface angle field for pins and fixed supports", () => {
    const result = validateSupportDraft({
      type: "fixed",
      x: "1",
      y: "2",
      surfaceAngleDeg: "not-a-number",
    });
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.values.surfaceAngleDeg).toBe(0);
  });

  it("reports missing and malformed fields", () => {
    const empty = validateSupportDraft({
      type: "roller",
      x: "",
      y: "abc",
      surfaceAngleDeg: "",
    });
    expect(empty.valid).toBe(false);
    if (!empty.valid) {
      expect(empty.errors.x).toMatch(/enter/i);
      expect(empty.errors.y).toMatch(/number/i);
      expect(empty.errors.surfaceAngleDeg).toMatch(/enter/i);
    }
  });

  it("maps engine range errors back to draft fields", () => {
    const result = validateSupportDraft({
      type: "pin",
      x: "1e10",
      y: "0",
      surfaceAngleDeg: "0",
    });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors.x).toMatch(/range/i);
  });
});
