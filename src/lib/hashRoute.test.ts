import { describe, expect, it } from "vitest";
import {
  DEFAULT_HASH,
  DEFAULT_PAGE,
  parseHash,
  toHash,
  type ModuleRoute,
} from "./hashRoute";

const modules: readonly ModuleRoute[] = [
  { key: "mechlab", name: "MechLab" },
  { key: "materiallab", name: "MaterialLab" },
  { key: "designlab", name: "DesignLab" },
  { key: "circuitlab", name: "CircuitLab" },
  { key: "mathlab", name: "MathLab" },
  { key: "simulationlab", name: "SimulationLab" },
];

const pages = [
  "Overview",
  "My Projects",
  "Settings",
  "MechLab",
  "MaterialLab",
  "DesignLab",
  "CircuitLab",
  "MathLab",
  "SimulationLab",
] as const;

describe("constants", () => {
  it("exposes the default page and hash", () => {
    expect(DEFAULT_PAGE).toBe("Overview");
    expect(DEFAULT_HASH).toBe("#/overview");
  });
});

describe("toHash", () => {
  it("maps every known page to its canonical route", () => {
    expect(toHash("Overview", modules)).toBe("#/overview");
    expect(toHash("My Projects", modules)).toBe("#/projects");
    expect(toHash("Settings", modules)).toBe("#/settings");
    expect(toHash("MechLab", modules)).toBe("#/labs/mechlab");
    expect(toHash("MaterialLab", modules)).toBe("#/labs/materiallab");
    expect(toHash("DesignLab", modules)).toBe("#/labs/designlab");
    expect(toHash("CircuitLab", modules)).toBe("#/labs/circuitlab");
    expect(toHash("MathLab", modules)).toBe("#/labs/mathlab");
    expect(toHash("SimulationLab", modules)).toBe("#/labs/simulationlab");
  });

  it("falls back to the default route for unknown or wrongly-cased pages", () => {
    expect(toHash("unknown", modules)).toBe("#/overview");
    expect(toHash("overview", modules)).toBe("#/overview");
    expect(toHash("mechlab", modules)).toBe("#/overview");
    expect(toHash("", modules)).toBe("#/overview");
  });

  it("falls back to the default route when no modules are known", () => {
    expect(toHash("MechLab", [])).toBe("#/overview");
    expect(toHash("Overview", [])).toBe("#/overview");
  });
});

describe("parseHash", () => {
  it("maps every canonical route to its page", () => {
    expect(parseHash("#/overview", modules)).toBe("Overview");
    expect(parseHash("#/projects", modules)).toBe("My Projects");
    expect(parseHash("#/settings", modules)).toBe("Settings");
    expect(parseHash("#/labs/mechlab", modules)).toBe("MechLab");
    expect(parseHash("#/labs/materiallab", modules)).toBe("MaterialLab");
    expect(parseHash("#/labs/designlab", modules)).toBe("DesignLab");
    expect(parseHash("#/labs/circuitlab", modules)).toBe("CircuitLab");
    expect(parseHash("#/labs/mathlab", modules)).toBe("MathLab");
    expect(parseHash("#/labs/simulationlab", modules)).toBe("SimulationLab");
  });

  it("round-trips every page through toHash and parseHash", () => {
    for (const page of pages) {
      expect(parseHash(toHash(page, modules), modules), page).toBe(page);
    }
  });

  it("normalizes case, extra slashes, missing hash and query strings", () => {
    expect(parseHash("#//overview", modules)).toBe("Overview");
    expect(parseHash("#/overview/", modules)).toBe("Overview");
    expect(parseHash("#/OVERVIEW", modules)).toBe("Overview");
    expect(parseHash("#/labs/DesignLab", modules)).toBe("DesignLab");
    expect(parseHash("#/labs/designlab/", modules)).toBe("DesignLab");
    expect(parseHash("#/Labs/designlab", modules)).toBe("DesignLab");
    expect(parseHash("#/labs/designlab?x=1", modules)).toBe("DesignLab");
    expect(parseHash("#/settings?tab=1", modules)).toBe("Settings");
    expect(parseHash("overview", modules)).toBe("Overview");
    expect(parseHash("/overview", modules)).toBe("Overview");
  });

  it("returns null for empty, invalid and unknown hashes", () => {
    const invalid = [
      "",
      "#",
      "#/",
      "#   ",
      "#/labs",
      "#/labs/",
      "#/labs/unknown",
      "#/unknown",
      "#/overview/extra",
      "#/labs/designlab/extra",
      "#/my projects",
      "#/labs/designlab%20",
      "#/constructor",
      "#/labs/toString",
    ];
    for (const hash of invalid) {
      expect(parseHash(hash, modules), hash).toBeNull();
    }
  });

  it("returns null for lab routes when no modules are known", () => {
    expect(parseHash("#/labs/mechlab", [])).toBeNull();
    expect(parseHash("#/overview", [])).toBe("Overview");
  });
});
