/** Number and unit formatting helpers for MechLab. */

import { fromNewtons } from "../engine/statics";

/** Formats a finite number with fixed decimals, thousands separators and no "-0.00". */
export function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "—";

  const threshold = 0.5 * 10 ** -decimals;
  const safe = Math.abs(value) < threshold ? 0 : value;
  if (Math.abs(safe) >= 1e15) return safe.toExponential(decimals);

  let text = safe.toFixed(decimals);
  if (/^-0(\.0+)?$/.test(text)) text = text.slice(1);

  const [integerPart, fractionPart] = text.split(".");
  const negative = integerPart.startsWith("-");
  const digits = negative ? integerPart.slice(1) : integerPart;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "−" : ""}${grouped}${fractionPart !== undefined ? `.${fractionPart}` : ""}`;
}

/** Formats a number with an explicit "+" sign when it is positive after rounding. */
export function formatSigned(value: number, decimals = 2): string {
  const threshold = 0.5 * 10 ** -decimals;
  const formatted = formatNumber(value, decimals);
  return value >= threshold ? `+${formatted}` : formatted;
}

/** Formats an angle in degrees with the degree symbol. */
export function formatAngle(degrees: number, decimals = 1): string {
  return `${formatNumber(degrees, decimals)}°`;
}

/** Returns true when `value` rounds to zero at the given precision. */
export function roundsToZero(value: number, decimals = 2): boolean {
  return Math.abs(value) < 0.5 * 10 ** -decimals;
}

/** Formats a force magnitude in the most readable SI unit (N below 1 kN, otherwise kN). */
export function formatForceAuto(newtons: number): string {
  const useKilonewtons = Math.abs(newtons) >= 1000;
  const value = useKilonewtons ? fromNewtons(newtons, "kN") : newtons;
  return `${formatNumber(value, 2)} ${useKilonewtons ? "kN" : "N"}`;
}

/**
 * Formats a signed reaction force exactly like the equilibrium panel:
 * kN with 3 decimals from 1 kN, otherwise N with 2 decimals.
 */
export function formatReactionForce(newtons: number): string {
  const useKilonewtons = Math.abs(newtons) >= 1000;
  return useKilonewtons
    ? `${formatSigned(fromNewtons(newtons, "kN"), 3)} kN`
    : `${formatSigned(newtons, 2)} N`;
}

/** Formats a moment in the most readable SI unit (N·m below 1 kN·m, otherwise kN·m). */
export function formatMomentAuto(newtonMetres: number): string {
  const useKilonewtonMetres = Math.abs(newtonMetres) >= 1000;
  return useKilonewtonMetres
    ? `${formatSigned(newtonMetres / 1000, 3)} kN·m`
    : `${formatSigned(newtonMetres, 2)} N·m`;
}

/** Strips trailing zeros after a decimal point for compact canvas labels. */
export function trimTrailingZeros(text: string): string {
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}
