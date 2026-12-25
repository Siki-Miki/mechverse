import {
  distributedLoadKind,
  validateDistributedLoadInput,
  type DistributedLoadKind,
  type DistributedLoadSpec,
  type DistributedLoadUnit,
} from "../engine/distributedLoads";
import { RELATIVE_TOLERANCE, normalizeDegrees } from "../engine/statics";
import { formatDraftNumber, parseDraftNumber } from "./forceDraft";

/** Text-based form state so partially typed or invalid input can be shown safely. */
export interface DistributedLoadDraft {
  kind: DistributedLoadKind;
  x1: string;
  x2: string;
  w1: string;
  w2: string;
  unit: DistributedLoadUnit;
  angleDeg: string;
}

export type DistributedLoadDraftField = "x1" | "x2" | "w1" | "w2" | "angleDeg";
export type DistributedLoadDraftErrors = Partial<
  Record<DistributedLoadDraftField, string>
>;

export type DistributedLoadDraftValidation =
  | { valid: true; values: DistributedLoadSpec; errors: Record<string, never> }
  | { valid: false; values: null; errors: DistributedLoadDraftErrors };

export function emptyDistributedDraft(
  unit: DistributedLoadUnit = "kN/m",
): DistributedLoadDraft {
  return {
    kind: "uniform",
    x1: "0",
    x2: "6",
    w1: "",
    w2: "",
    unit,
    angleDeg: "270",
  };
}

/**
 * Lossless decimal text for prefilling edit fields. `String` round-trips to
 * the exact stored value, including tiny intensities that a fixed-digit
 * formatter would round down to "0".
 */
function formatExactDraftNumber(value: number): string {
  return Number.isFinite(value) ? String(value) : "";
}

export function distributedLoadDraftFromSpec(
  spec: DistributedLoadSpec,
): DistributedLoadDraft {
  return {
    kind: distributedLoadKind(spec) ?? "uniform",
    x1: formatExactDraftNumber(spec.x1),
    x2: formatExactDraftNumber(spec.x2),
    w1: formatExactDraftNumber(spec.w1),
    w2: formatExactDraftNumber(spec.w2),
    unit: spec.unit,
    angleDeg: formatExactDraftNumber(spec.angleDeg),
  };
}

/** Validates all fields of a draft, returning normalised spec values when valid. */
export function validateDistributedLoadDraft(
  draft: DistributedLoadDraft,
): DistributedLoadDraftValidation {
  const errors: DistributedLoadDraftErrors = {};
  const x1 = parseDraftNumber(draft.x1);
  const x2 = parseDraftNumber(draft.x2);
  const w1 = parseDraftNumber(draft.w1);
  // A uniform load has a single intensity; the second field mirrors the first.
  const w2 = draft.kind === "uniform" ? w1 : parseDraftNumber(draft.w2);
  const angleDeg = parseDraftNumber(draft.angleDeg);

  if (x1 === null) {
    errors.x1 = draft.x1.trim() === "" ? "Enter x1." : "x1 must be a number.";
  }
  if (x2 === null) {
    errors.x2 = draft.x2.trim() === "" ? "Enter x2." : "x2 must be a number.";
  }
  if (w1 === null) {
    errors.w1 =
      draft.w1.trim() === ""
        ? "Enter the intensity at x1."
        : "Intensity must be a number.";
  }
  if (w2 === null) {
    errors.w2 =
      draft.w2.trim() === ""
        ? "Enter the intensity at x2."
        : "Intensity must be a number.";
  }
  if (angleDeg === null) {
    errors.angleDeg =
      draft.angleDeg.trim() === "" ? "Enter an angle." : "Angle must be a number.";
  }

  if (
    x1 === null ||
    x2 === null ||
    w1 === null ||
    w2 === null ||
    angleDeg === null
  ) {
    return { valid: false, values: null, errors };
  }

  const spec: DistributedLoadSpec = {
    x1,
    x2,
    w1,
    w2,
    unit: draft.unit,
    angleDeg,
  };
  const domainErrors = validateDistributedLoadInput(spec);
  if (domainErrors.x1) errors.x1 = domainErrors.x1;
  if (domainErrors.x2) errors.x2 = domainErrors.x2;
  if (domainErrors.w1) errors.w1 = domainErrors.w1;
  if (domainErrors.w2) errors.w2 = domainErrors.w2;
  if (domainErrors.angleDeg) errors.angleDeg = domainErrors.angleDeg;
  if (domainErrors.unit) errors.w1 = domainErrors.unit;

  if (Object.keys(errors).length === 0) {
    const scale = draft.unit === "kN/m" ? 1000 : 1;
    const w1NPerM = w1 * scale;
    const w2NPerM = w2 * scale;
    if (draft.kind === "triangular") {
      if (w1 > 0 && w2 > 0) {
        errors.w2 = "Triangular load: set one end intensity to zero.";
      }
    } else if (draft.kind === "trapezoidal") {
      const nearEqual =
        Math.abs(w1NPerM - w2NPerM) <=
        RELATIVE_TOLERANCE * Math.max(w1NPerM, w2NPerM);
      if (w1 === 0) {
        errors.w1 = "Trapezoidal load: both end intensities must be greater than zero.";
      } else if (w2 === 0) {
        errors.w2 = "Trapezoidal load: both end intensities must be greater than zero.";
      } else if (nearEqual) {
        errors.w2 = "Trapezoidal load: w1 and w2 must differ.";
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, values: null, errors };
  }

  return {
    valid: true,
    values: { ...spec, angleDeg: normalizeDegrees(spec.angleDeg) },
    errors: {},
  };
}

/** Switches the draft unit while preserving the physical intensities. */
export function convertDistributedDraftUnit(
  draft: DistributedLoadDraft,
  nextUnit: DistributedLoadUnit,
): DistributedLoadDraft {
  if (draft.unit === nextUnit) return draft;
  const convert = (text: string): string => {
    const value = parseDraftNumber(text);
    if (value === null) return text;
    const converted = nextUnit === "kN/m" ? value / 1000 : value * 1000;
    return formatDraftNumber(converted);
  };
  return {
    ...draft,
    unit: nextUnit,
    w1: convert(draft.w1),
    w2: convert(draft.w2),
  };
}

function isBlankOrZeroText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed === "" || trimmed === "0";
}

/**
 * Switches the diagram shape while keeping intensities usable for the target:
 * uniform copies one non-zero end into both fields, triangular keeps at most
 * one positive end (zeroing the other), and trapezoidal leaves them untouched.
 */
export function switchDistributedDraftKind(
  draft: DistributedLoadDraft,
  kind: DistributedLoadKind,
): DistributedLoadDraft {
  if (draft.kind === kind) return draft;

  if (kind === "uniform") {
    const w1 = parseDraftNumber(draft.w1);
    const w2 = parseDraftNumber(draft.w2);
    let intensity = "";
    if (w1 !== null && w1 > 0) intensity = draft.w1;
    else if (w2 !== null && w2 > 0) intensity = draft.w2;
    else if (w1 !== null && w1 !== 0) intensity = draft.w1;
    else if (w2 !== null && w2 !== 0) intensity = draft.w2;
    return { ...draft, kind, w1: intensity, w2: intensity };
  }

  if (kind === "triangular") {
    const w1 = parseDraftNumber(draft.w1);
    const w2 = parseDraftNumber(draft.w2);
    const w1Positive = w1 !== null && w1 > 0;
    const w2Positive = w2 !== null && w2 > 0;
    if (w1Positive && w2Positive) {
      return { ...draft, kind, w2: "0" };
    }
    if (w1Positive) {
      return isBlankOrZeroText(draft.w2)
        ? { ...draft, kind }
        : { ...draft, kind, w2: "0" };
    }
    if (w2Positive) {
      return isBlankOrZeroText(draft.w1)
        ? { ...draft, kind }
        : { ...draft, kind, w1: "0" };
    }
    return draft.w1.trim() === "0" || draft.w2.trim() === "0"
      ? { ...draft, kind }
      : { ...draft, kind, w2: "0" };
  }

  return { ...draft, kind };
}
