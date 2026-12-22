import { describe, expect, it } from "vitest";
import ar from "./ar.json";
import en from "./en.json";
import {
  LANGUAGE_DIRECTIONS,
  isLanguage,
  translate,
  type Language,
  type TranslationKey,
} from "./I18nContext";

function flatten(value: unknown, prefix = ""): Record<string, string> {
  const entries: Record<string, string> = {};
  if (value === null || typeof value !== "object") return entries;
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") entries[path] = child;
    else Object.assign(entries, flatten(child, path));
  }
  return entries;
}

const enEntries = flatten(en);
const arEntries = flatten(ar);

function placeholders(text: string) {
  return (text.match(/\{\{\w+\}\}/g) ?? []).sort();
}

describe("i18n dictionaries", () => {
  it("keeps the same keys in English and Arabic", () => {
    expect(Object.keys(arEntries).sort()).toEqual(Object.keys(enEntries).sort());
  });

  it("has no empty translations", () => {
    for (const [key, value] of [...Object.entries(enEntries), ...Object.entries(arEntries)]) {
      expect(value.trim(), key).not.toBe("");
    }
  });

  it("keeps interpolation placeholders identical across languages", () => {
    for (const key of Object.keys(enEntries)) {
      expect(placeholders(arEntries[key]), key).toEqual(placeholders(enEntries[key]));
    }
  });
});

describe("translate", () => {
  it("resolves nested keys per language", () => {
    expect(translate("en", "topbar.workspace")).toBe("Workspace");
    expect(translate("ar", "topbar.workspace")).toBe("مساحة العمل");
    expect(translate("ar", "projects.columns.updated")).toBe("آخر تحديث");
  });

  it("interpolates named variables", () => {
    expect(translate("en", "laboratories.modulePlanned", { name: "MaterialLab" })).toBe(
      "MaterialLab is planned for a future release.",
    );
    expect(translate("ar", "projects.selectedNotice", { name: "MV-001" })).toBe(
      "تم اختيار «MV-001» — مساحة عمل المشروع قادمة قريبًا.",
    );
  });

  it("returns the key when no translation exists", () => {
    expect(translate("en", "missing.key" as TranslationKey)).toBe("missing.key");
  });
});

describe("language metadata", () => {
  it("recognises only supported languages", () => {
    expect(isLanguage("en")).toBe(true);
    expect(isLanguage("ar")).toBe(true);
    expect(isLanguage("fr")).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });

  it("maps languages to document directions", () => {
    const directions: Record<Language, string> = LANGUAGE_DIRECTIONS;
    expect(directions).toEqual({ en: "ltr", ar: "rtl" });
  });
});
