import { describe, expect, it } from "vitest";
import ar from "./ar.json";
import en from "./en.json";
import {
  LANGUAGE_DIRECTIONS,
  isLanguage,
  selectCountKey,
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

function markerCount(text: string) {
  return {
    open: (text.match(/\[\[/g) ?? []).length,
    close: (text.match(/\]\]/g) ?? []).length,
  };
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

  it("keeps [[...]] isolation markers balanced in both languages", () => {
    for (const key of Object.keys(enEntries)) {
      const english = markerCount(enEntries[key]);
      const arabic = markerCount(arEntries[key]);
      expect(english.open, `${key} en open`).toBe(english.close);
      expect(arabic.open, `${key} ar open`).toBe(arabic.close);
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

describe("selectCountKey", () => {
  it("uses the singular key only for one", () => {
    expect(selectCountKey(0, "one", "other")).toBe("other");
    expect(selectCountKey(1, "one", "other")).toBe("one");
    expect(selectCountKey(2, "one", "other")).toBe("other");
  });
});

describe("count pluralization", () => {
  it("uses singular English for one redundant reaction", () => {
    const text = translate("en", "mechlab.equilibrium.warning.indeterminateOne");
    expect(text).toContain("redundant reaction");
    expect(text).not.toContain("reactions");
  });

  it("uses plural English for zero and multiple redundant reactions", () => {
    expect(
      translate("en", "mechlab.equilibrium.warning.indeterminateOther", { redundancy: 0 }),
    ).toContain("0]] redundant reactions");
    expect(
      translate("en", "mechlab.equilibrium.warning.indeterminateOther", { redundancy: 2 }),
    ).toContain("2]] redundant reactions");
  });

  it("uses natural Arabic singular and plural forms", () => {
    expect(translate("ar", "mechlab.equilibrium.warning.indeterminateOne")).toContain(
      "رد فعل زائد واحد",
    );
    expect(
      translate("ar", "mechlab.equilibrium.warning.indeterminateOther", { redundancy: 0 }),
    ).toContain("عدد ردود الفعل الزائدة");
    expect(
      translate("ar", "mechlab.equilibrium.warning.indeterminateOther", { redundancy: 2 }),
    ).toContain("عدد ردود الفعل الزائدة");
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
