import { describe, expect, it } from "vitest";
import {
  formatAngle,
  formatForceAuto,
  formatMomentAuto,
  formatNumber,
  formatReactionForce,
  formatSigned,
  roundsToZero,
  trimTrailingZeros,
} from "./format";

describe("formatNumber", () => {
  it("groups thousands and pads decimals", () => {
    expect(formatNumber(0, 2)).toBe("0.00");
    expect(formatNumber(1234.5, 2)).toBe("1,234.50");
    expect(formatNumber(1234567.891, 2)).toBe("1,234,567.89");
    expect(formatNumber(3.14159, 3)).toBe("3.142");
    expect(formatNumber(12, 0)).toBe("12");
  });

  it("uses a true minus sign", () => {
    expect(formatNumber(-2598.076, 2)).toBe("−2,598.08");
    expect(formatNumber(-0.5, 1)).toBe("−0.5");
  });

  it("never shows negative zero for values that round to zero", () => {
    expect(formatNumber(-0.001, 2)).toBe("0.00");
    expect(formatNumber(-0.004, 2)).toBe("0.00");
    expect(formatNumber(-0, 2)).toBe("0.00");
    expect(formatNumber(-0.0004, 3)).toBe("0.000");
    expect(formatNumber(-0.006, 2)).toBe("−0.01");
  });

  it("falls back for non-finite values and switches to exponent for huge numbers", () => {
    expect(formatNumber(Number.NaN)).toBe("—");
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatNumber(1e16, 2)).toBe("1.00e+16");
  });
});

describe("formatSigned", () => {
  it("adds a plus sign to values that round to a non-zero positive number", () => {
    expect(formatSigned(2500, 2)).toBe("+2,500.00");
    expect(formatSigned(0.006, 2)).toBe("+0.01");
  });

  it("does not sign values that round to zero", () => {
    expect(formatSigned(0, 2)).toBe("0.00");
    expect(formatSigned(0.004, 2)).toBe("0.00");
    expect(formatSigned(-0.004, 2)).toBe("0.00");
    expect(formatSigned(0.0001, 2)).toBe("0.00");
  });

  it("keeps the minus sign for negative values", () => {
    expect(formatSigned(-4000, 2)).toBe("−4,000.00");
    expect(formatSigned(-0.006, 2)).toBe("−0.01");
  });
});

describe("formatAngle", () => {
  it("appends the degree symbol", () => {
    expect(formatAngle(46.15, 2)).toBe("46.15°");
    expect(formatAngle(0, 1)).toBe("0.0°");
    expect(formatAngle(359.96, 1)).toBe("360.0°");
  });
});

describe("formatForceAuto", () => {
  it("uses newtons below 1 kN and kilonewtons from 1 kN", () => {
    expect(formatForceAuto(0)).toBe("0.00 N");
    expect(formatForceAuto(250)).toBe("250.00 N");
    expect(formatForceAuto(999.99)).toBe("999.99 N");
    expect(formatForceAuto(1000)).toBe("1.00 kN");
    expect(formatForceAuto(3466.88)).toBe("3.47 kN");
    expect(formatForceAuto(-1500)).toBe("−1.50 kN");
  });
});

describe("formatReactionForce", () => {
  it("matches the equilibrium panel: signed kN with 3 decimals from 1 kN, N with 2 below", () => {
    expect(formatReactionForce(14000)).toBe("+14.000 kN");
    expect(formatReactionForce(5773.5)).toBe("+5.774 kN");
    expect(formatReactionForce(250)).toBe("+250.00 N");
    expect(formatReactionForce(999.99)).toBe("+999.99 N");
    expect(formatReactionForce(1000)).toBe("+1.000 kN");
    expect(formatReactionForce(-1500)).toBe("−1.500 kN");
    expect(formatReactionForce(-250)).toBe("−250.00 N");
    expect(formatReactionForce(0)).toBe("0.00 N");
  });
});

describe("formatMomentAuto", () => {
  it("uses N·m below 1 kN·m and kN·m from 1 kN·m, matching the panel style", () => {
    expect(formatMomentAuto(0)).toBe("0.00 N·m");
    expect(formatMomentAuto(250.5)).toBe("+250.50 N·m");
    expect(formatMomentAuto(999.99)).toBe("+999.99 N·m");
    expect(formatMomentAuto(1000)).toBe("+1.000 kN·m");
    expect(formatMomentAuto(52000)).toBe("+52.000 kN·m");
    expect(formatMomentAuto(-2400)).toBe("−2.400 kN·m");
  });
});

describe("trimTrailingZeros", () => {
  it("removes only decimals that are zero", () => {
    expect(trimTrailingZeros("2.00")).toBe("2");
    expect(trimTrailingZeros("2.50")).toBe("2.5");
    expect(trimTrailingZeros("2.05")).toBe("2.05");
    expect(trimTrailingZeros("10")).toBe("10");
    expect(trimTrailingZeros("100")).toBe("100");
    expect(trimTrailingZeros("−0.00")).toBe("−0");
  });
});

describe("roundsToZero", () => {
  it("matches the rounding used by the formatters", () => {
    expect(roundsToZero(0.004, 2)).toBe(true);
    expect(roundsToZero(-0.004, 2)).toBe(true);
    expect(roundsToZero(0.005, 2)).toBe(false);
    expect(roundsToZero(-0.005, 2)).toBe(false);
    expect(roundsToZero(0, 2)).toBe(true);
  });
});
