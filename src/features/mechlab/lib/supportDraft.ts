import {
  validateSupportInput,
  type SupportSpec,
  type SupportType,
} from "../engine/equilibrium";
import { normalizeDegrees } from "../engine/statics";
import { formatDraftNumber, parseDraftNumber } from "./forceDraft";

/** Text-based support form state so partially typed values can be shown safely. */
export interface SupportDraft {
  type: SupportType;
  x: string;
  y: string;
  surfaceAngleDeg: string;
}

export type SupportDraftField = "type" | "x" | "y" | "surfaceAngleDeg";
export type SupportDraftErrors = Partial<Record<SupportDraftField, string>>;

export type SupportDraftValidation =
  | { valid: true; values: SupportSpec; errors: Record<string, never> }
  | { valid: false; values: null; errors: SupportDraftErrors };

export function emptySupportDraft(type: SupportType = "pin"): SupportDraft {
  return { type, x: "0", y: "0", surfaceAngleDeg: "0" };
}

export function supportDraftFromSpec(spec: SupportSpec): SupportDraft {
  return {
    type: spec.type,
    x: formatDraftNumber(spec.x),
    y: formatDraftNumber(spec.y),
    surfaceAngleDeg: formatDraftNumber(spec.surfaceAngleDeg),
  };
}

/** Validates a support draft, normalising the roller surface angle into [0, 360). */
export function validateSupportDraft(draft: SupportDraft): SupportDraftValidation {
  const x = parseDraftNumber(draft.x);
  const y = parseDraftNumber(draft.y);
  const angle = parseDraftNumber(draft.surfaceAngleDeg);
  const errors: SupportDraftErrors = {};

  if (x === null) {
    errors.x = draft.x.trim() === "" ? "Enter an x coordinate." : "x must be a number.";
  }
  if (y === null) {
    errors.y = draft.y.trim() === "" ? "Enter a y coordinate." : "y must be a number.";
  }
  if (draft.type === "roller" && angle === null) {
    errors.surfaceAngleDeg =
      draft.surfaceAngleDeg.trim() === "" ? "Enter a surface angle." : "Surface angle must be a number.";
  }
  if (x === null || y === null || (draft.type === "roller" && angle === null)) {
    return { valid: false, values: null, errors };
  }

  const spec: SupportSpec = {
    type: draft.type,
    x,
    y,
    surfaceAngleDeg: draft.type === "roller" ? normalizeDegrees(angle ?? 0) : 0,
  };
  const domainErrors = validateSupportInput(spec);
  if (domainErrors.type) errors.type = domainErrors.type;
  if (domainErrors.x) errors.x = domainErrors.x;
  if (domainErrors.y) errors.y = domainErrors.y;
  if (domainErrors.surfaceAngleDeg) errors.surfaceAngleDeg = domainErrors.surfaceAngleDeg;

  if (Object.keys(errors).length > 0) {
    return { valid: false, values: null, errors };
  }
  return { valid: true, values: spec, errors: {} };
}
