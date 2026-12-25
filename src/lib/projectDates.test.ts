import { describe, expect, it } from "vitest";
import {
  translate,
  type Language,
  type Translate,
  type TranslationKey,
} from "../i18n/I18nContext";
import { formatProjectDate } from "./projectDates";

function translator(language: Language): Translate {
  return (key: TranslationKey, vars) => translate(language, key, vars);
}

const en = translator("en");
const ar = translator("ar");

describe("formatProjectDate", () => {
  it("formats a full ISO timestamp in the requested timezone", () => {
    expect(formatProjectDate("2026-12-18T12:00:00.000Z", "en", en, "UTC")).toBe("Dec 18, 2026");
  });

  it("formats offset timestamps relative to the requested timezone", () => {
    expect(formatProjectDate("2026-12-18T23:30:00+02:00", "en", en, "UTC")).toBe("Dec 18, 2026");
    expect(formatProjectDate("2026-12-18T23:30:00+0200", "en", en, "UTC")).toBe("Dec 18, 2026");
  });

  it("shows date-only values as the same calendar day in any timezone", () => {
    expect(formatProjectDate("2026-12-18", "en", en, "UTC")).toBe("Dec 18, 2026");
    expect(formatProjectDate("2026-12-18", "en", en, "Asia/Damascus")).toBe("Dec 18, 2026");
    expect(formatProjectDate("2026-12-18", "en", en, "America/Los_Angeles")).toBe("Dec 18, 2026");
    expect(formatProjectDate("2026-12-18", "en", en)).toBe("Dec 18, 2026");
  });

  it("converts UTC timestamps into a non-UTC timezone", () => {
    expect(formatProjectDate("2026-12-18T23:30:00Z", "en", en, "Asia/Damascus")).toBe("Dec 19, 2026");
    expect(formatProjectDate("2026-12-18T00:30:00Z", "en", en, "America/Los_Angeles")).toBe("Dec 17, 2026");
  });

  it("translates legacy relative labels in both languages", () => {
    expect(formatProjectDate("Today", "en", en)).toBe("Today");
    expect(formatProjectDate("Yesterday", "en", en)).toBe("Yesterday");
    expect(formatProjectDate("Just now", "en", en)).toBe("Just now");
    expect(formatProjectDate("Today", "ar", ar)).toBe("اليوم");
    expect(formatProjectDate("Yesterday", "ar", ar)).toBe("أمس");
    expect(formatProjectDate("Just now", "ar", ar)).toBe("الآن");
  });

  it("returns legacy display strings unchanged", () => {
    expect(formatProjectDate("Dec 18, 2026", "en", en)).toBe("Dec 18, 2026");
    expect(formatProjectDate("Dec 18, 2026", "ar", ar)).toBe("Dec 18, 2026");
  });

  it("returns unparseable and invalid dates unchanged", () => {
    const values = [
      "",
      "not a date",
      "2026-13-40",
      "2026-02-30",
      "2026-13-40T00:00:00Z",
      "2026-02-30T00:00:00Z",
      "2026-12-18T25:00:00Z",
    ];
    for (const value of values) {
      expect(formatProjectDate(value, "en", en, "UTC"), value).toBe(value);
      expect(formatProjectDate(value, "ar", ar, "UTC"), value).toBe(value);
    }
  });

  it("formats Arabic with Latin digits and a localized month", () => {
    const result = formatProjectDate("2026-12-18T12:00:00.000Z", "ar", ar, "UTC");
    expect(result).toContain("2026");
    expect(result).toContain("ديسمبر");
    expect(result).not.toContain("Invalid");
    expect(result).not.toMatch(/[٠-٩]/);
    expect(result).not.toBe(formatProjectDate("2026-12-18T12:00:00.000Z", "en", en, "UTC"));
  });

  it("accepts a leap day and rejects a non-leap Feb 29", () => {
    expect(formatProjectDate("2028-02-29", "en", en, "UTC")).toBe("Feb 29, 2028");
    expect(formatProjectDate("2028-02-29T00:00:00Z", "en", en, "UTC")).toBe("Feb 29, 2028");
    expect(formatProjectDate("2026-02-29", "en", en, "UTC")).toBe("2026-02-29");
    expect(formatProjectDate("2026-02-29T00:00:00Z", "en", en, "UTC")).toBe("2026-02-29T00:00:00Z");
  });

  it("uses the runtime local timezone when none is given", () => {
    const result = formatProjectDate("2026-12-18T12:00:00.000Z", "en", en);
    expect(result).toContain("2026");
    expect(result).not.toContain("Invalid");
  });
});
