import { describe, expect, it } from "vitest";
import { translate, type Translate } from "../../../i18n/I18nContext";
import type { EquilibriumResult } from "../engine/equilibrium";
import type { StaticsResult } from "../engine/statics";
import { buildSummary } from "../components/StaticsCanvas";
import { localizeWarnings } from "./mechlabI18n";

const t: Translate = (key, vars) => translate("en", key, vars);

function equilibriumWithRedundancy(redundancy: number): EquilibriumResult {
  return { rank: 3, redundancy } as unknown as EquilibriumResult;
}

function summaryAnalysis(overrides: Partial<StaticsResult> = {}): StaticsResult {
  return {
    isZeroResultant: true,
    momentAboutOrigin: 12.5,
    resultantMagnitude: 5,
    resultantDirectionDeg: 30,
    ...overrides,
  } as unknown as StaticsResult;
}

describe("localizeWarnings indeterminate pluralization", () => {
  it("selects the singular message for one redundant reaction", () => {
    const raw = [
      "1 redundant reaction: statics alone cannot determine a unique reaction distribution.",
    ];
    const [text] = localizeWarnings(raw, equilibriumWithRedundancy(1), t);
    expect(text).toContain("[[1]] redundant reaction:");
    expect(text).not.toContain("reactions");
  });

  it("selects the plural message for two redundant reactions", () => {
    const raw = [
      "2 redundant reactions: statics alone cannot determine a unique reaction distribution.",
    ];
    const [text] = localizeWarnings(raw, equilibriumWithRedundancy(2), t);
    expect(text).toContain("[[2]] redundant reactions:");
  });
});

describe("StaticsCanvas summary pluralization", () => {
  it("uses the One keys and singular phrasing for a single force", () => {
    const zero = buildSummary(
      summaryAnalysis({ isZeroResultant: true }),
      1,
      0,
      0,
      0,
      {} as EquilibriumResult,
      t,
    );
    expect(zero).toContain("[[1]] force.");
    expect(zero).not.toContain("forces");

    const general = buildSummary(
      summaryAnalysis({ isZeroResultant: false }),
      1,
      0,
      0,
      0,
      {} as EquilibriumResult,
      t,
    );
    expect(general).toContain("[[1]] force.");
    expect(general).not.toContain("forces");
  });

  it("uses the Other keys for two forces and the empty summary for none", () => {
    const zero = buildSummary(
      summaryAnalysis({ isZeroResultant: true }),
      2,
      0,
      0,
      0,
      {} as EquilibriumResult,
      t,
    );
    expect(zero).toContain("[[2]] forces.");
    expect(zero).not.toContain("[[1]] force.");

    const general = buildSummary(
      summaryAnalysis({ isZeroResultant: false }),
      2,
      0,
      0,
      0,
      {} as EquilibriumResult,
      t,
    );
    expect(general).toContain("[[2]] forces.");
    expect(general).not.toContain("[[1]] force.");

    const none = buildSummary(
      summaryAnalysis(),
      0,
      0,
      0,
      0,
      {} as EquilibriumResult,
      t,
    );
    expect(none).toBe(translate("en", "mechlab.canvas.summary.noForces"));
  });
});
