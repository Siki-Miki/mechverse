import { MAX_MOMENT_NM } from "../engine/equilibrium";
import { formatDraftNumber, parseDraftNumber } from "./forceDraft";

export type MomentUnit = "N·m" | "kN·m";

export const MOMENT_UNITS: MomentUnit[] = ["N·m", "kN·m"];

/** Text-based moment form state so partially typed input can be shown safely. */
export interface MomentDraft {
  magnitude: string;
  unit: MomentUnit;
}

export type MomentDraftError = "empty" | "nan" | "notPositive" | "range";

export type MomentDraftResult =
  | { magnitudeNm: number }
  | { error: MomentDraftError };

export function emptyMomentDraft(unit: MomentUnit = "N·m"): MomentDraft {
  return { magnitude: "", unit };
}

export function parseMomentDraft(draft: MomentDraft): MomentDraftResult {
  const parsed = parseDraftNumber(draft.magnitude);
  if (parsed === null) {
    return { error: draft.magnitude.trim() === "" ? "empty" : "nan" };
  }
  if (parsed <= 0) return { error: "notPositive" };
  const magnitudeNm = draft.unit === "kN·m" ? parsed * 1000 : parsed;
  if (magnitudeNm > MAX_MOMENT_NM) return { error: "range" };
  return { magnitudeNm };
}

/** Switches the draft unit while preserving the physical magnitude. */
export function convertMomentDraftUnit(draft: MomentDraft, nextUnit: MomentUnit): MomentDraft {
  if (draft.unit === nextUnit) return draft;
  const magnitude = parseDraftNumber(draft.magnitude);
  if (magnitude === null) return { ...draft, unit: nextUnit };
  const converted = nextUnit === "kN·m" ? magnitude / 1000 : magnitude * 1000;
  return { ...draft, unit: nextUnit, magnitude: formatDraftNumber(converted) };
}
