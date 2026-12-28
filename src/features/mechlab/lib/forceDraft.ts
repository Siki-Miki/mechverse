import {
  normalizeDegrees,
  validateForceInput,
  type ForceSpec,
  type ForceUnit,
} from "../engine/statics";

/** Text-based form state so partially typed or invalid input can be shown safely. */
export interface ForceDraft {
  magnitude: string;
  unit: ForceUnit;
  angleDeg: string;
  x: string;
  y: string;
}

export type DraftField = "magnitude" | "angleDeg" | "x" | "y";
export type DraftErrors = Partial<Record<DraftField, string>>;

export type DraftValidation =
  | { valid: true; values: ForceSpec; errors: Record<string, never> }
  | { valid: false; values: null; errors: DraftErrors };

export function emptyDraft(unit: ForceUnit = "kN"): ForceDraft {
  return { magnitude: "", unit, angleDeg: "0", x: "0", y: "0" };
}

export function draftFromSpec(spec: ForceSpec): ForceDraft {
  return {
    magnitude: formatDraftNumber(spec.magnitude),
    unit: spec.unit,
    angleDeg: formatDraftNumber(spec.angleDeg),
    x: formatDraftNumber(spec.x),
    y: formatDraftNumber(spec.y),
  };
}

/** Parses a user-typed number. Empty strings, blanks and non-finite values return null. */
export function parseDraftNumber(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

/** Compact decimal string for prefilling form fields and unit conversions. */
export function formatDraftNumber(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Number(value.toPrecision(12));
  if (Number.isInteger(rounded)) return String(rounded);
  const fixed = rounded.toFixed(9).replace(/0+$/, "").replace(/\.$/, "");
  return fixed === "-0" || fixed === "" ? "0" : fixed;
}

/** Validates all fields of a draft, returning SI-normalised spec values when valid. */
export function validateDraft(draft: ForceDraft): DraftValidation {
  const magnitude = parseDraftNumber(draft.magnitude);
  const angleDeg = parseDraftNumber(draft.angleDeg);
  const x = parseDraftNumber(draft.x);
  const y = parseDraftNumber(draft.y);
  const errors: DraftErrors = {};

  if (magnitude === null) {
    errors.magnitude = draft.magnitude.trim() === "" ? "Enter a magnitude." : "Magnitude must be a number.";
  }
  if (angleDeg === null) {
    errors.angleDeg = draft.angleDeg.trim() === "" ? "Enter an angle." : "Angle must be a number.";
  }
  if (x === null) {
    errors.x = draft.x.trim() === "" ? "Enter an x coordinate." : "x must be a number.";
  }
  if (y === null) {
    errors.y = draft.y.trim() === "" ? "Enter a y coordinate." : "y must be a number.";
  }

  if (magnitude === null || angleDeg === null || x === null || y === null) {
    return { valid: false, values: null, errors };
  }

  if (magnitude <= 0) errors.magnitude = "Magnitude must be greater than 0.";

  const spec: ForceSpec = { magnitude, unit: draft.unit, angleDeg, x, y };
  const domainErrors = validateForceInput(spec);
  if (domainErrors.magnitude && !errors.magnitude) errors.magnitude = domainErrors.magnitude;
  if (domainErrors.angleDeg) errors.angleDeg = domainErrors.angleDeg;
  if (domainErrors.x) errors.x = domainErrors.x;
  if (domainErrors.y) errors.y = domainErrors.y;
  if (domainErrors.unit && !errors.magnitude) errors.magnitude = domainErrors.unit;

  if (Object.keys(errors).length > 0) {
    return { valid: false, values: null, errors };
  }

  return {
    valid: true,
    values: { ...spec, angleDeg: normalizeDegrees(spec.angleDeg) },
    errors: {},
  };
}

/** Switches the draft unit while preserving the physical magnitude. */
export function convertDraftUnit(draft: ForceDraft, nextUnit: ForceUnit): ForceDraft {
  if (draft.unit === nextUnit) return draft;
  const magnitude = parseDraftNumber(draft.magnitude);
  if (magnitude === null) return { ...draft, unit: nextUnit };
  const converted = nextUnit === "kN" ? magnitude / 1000 : magnitude * 1000;
  return { ...draft, unit: nextUnit, magnitude: formatDraftNumber(converted) };
}
