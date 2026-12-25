/**
 * MechLab — distributed loads on a straight beam segment.
 *
 * Pure, UI-independent functions for line loads acting on the x-axis from
 * x1 to x2 at y = 0. The intensity varies linearly from w1 at x1 to w2 at x2
 * and the direction stays constant over the segment.
 *
 * Conventions
 * -----------
 * - SI units internally: intensity in N/m, length in m, force in N,
 *   moment in N·m.
 * - Angles are counterclockwise (CCW) from the positive x-axis.
 * - Each load is represented in later calculations only by its equivalent
 *   resultant: magnitude W acting at the centroid x̄ along the load direction.
 */

import {
  MAX_COORDINATE_M,
  RELATIVE_TOLERANCE,
  normalizeDegrees,
} from "./statics";

export type DistributedLoadUnit = "N/m" | "kN/m";

export const DISTRIBUTED_LOAD_UNITS: readonly DistributedLoadUnit[] = ["N/m", "kN/m"];

/** Multipliers that convert an intensity in `DistributedLoadUnit` to N/m. */
export const UNIT_TO_N_PER_M: Record<DistributedLoadUnit, number> = {
  "N/m": 1,
  "kN/m": 1000,
};

export const MAX_DISTRIBUTED_LOADS = 24;
export const MAX_INTENSITY_N_PER_M = 1e12;
export const MAX_TOTAL_LOAD_N = 1e12;

export type DistributedLoadKind = "uniform" | "triangular" | "trapezoidal";

/** Numeric description of a distributed load, without an identifier. */
export interface DistributedLoadSpec {
  /** Segment start in metres. */
  x1: number;
  /** Segment end in metres (strictly greater than x1). */
  x2: number;
  /** Intensity at x1 expressed in `unit`. */
  w1: number;
  /** Intensity at x2 expressed in `unit`. */
  w2: number;
  unit: DistributedLoadUnit;
  /** Direction in degrees, CCW from +x. */
  angleDeg: number;
}

/** A distributed load as accepted by the calculation engine. */
export interface DistributedLoadInput extends DistributedLoadSpec {
  id: string;
}

/** A distributed load resolved to its equivalent resultant in SI units. */
export interface ResolvedDistributedLoad {
  id: string;
  kind: DistributedLoadKind;
  unit: DistributedLoadUnit;
  /** Segment and intensities as entered by the user. */
  x1: number;
  x2: number;
  w1: number;
  w2: number;
  /** Segment length in metres. */
  lengthM: number;
  /** Snapped intensities in N/m used for the resultant. */
  w1NPerM: number;
  w2NPerM: number;
  /** Load direction normalised to [0, 360), CCW from +x. */
  directionDeg: number;
  /** Direction of the equivalent resultant, normalised to [0, 360). */
  resultantDirectionDeg: number;
  /** Resultant magnitude in newtons: W = (W1 + W2) / 2 · L. */
  magnitudeN: number;
  /** Centroid of the load diagram in metres: x̄ = x1 + L(W1 + 2W2) / (3(W1 + W2)). */
  centroidX: number;
  /** Resultant horizontal component in newtons. */
  fx: number;
  /** Resultant vertical component in newtons. */
  fy: number;
  /** Moment of the resultant about the origin in N·m: x̄·Fy. */
  momentZ: number;
}

export interface DistributedLoadTotals {
  /** Sum of resultant magnitudes, ΣW, in newtons. */
  magnitudeN: number;
  /** Sum of horizontal resultants, ΣFx, in newtons. */
  fx: number;
  /** Sum of vertical resultants, ΣFy, in newtons. */
  fy: number;
  /** Sum of moments about the origin, ΣMz, in N·m. */
  momentZ: number;
}

export interface DistributedLoadAnalysis {
  loads: ResolvedDistributedLoad[];
  totals: DistributedLoadTotals;
}

export type DistributedLoadField = keyof DistributedLoadSpec | "id";
export type DistributedLoadFieldErrors = Partial<Record<DistributedLoadField, string>>;

/** Thrown when a distributed load is invalid or identifiers are duplicated. */
export class InvalidDistributedLoadError extends Error {
  readonly errors: DistributedLoadFieldErrors;
  readonly loadId?: string;

  constructor(errors: DistributedLoadFieldErrors, loadId?: string) {
    const details = Object.values(errors).join(" ");
    super(
      `Invalid distributed load${loadId ? ` "${loadId}"` : ""}: ${details}`,
    );
    this.name = "InvalidDistributedLoadError";
    this.errors = errors;
    this.loadId = loadId;
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isUnit(value: unknown): value is DistributedLoadUnit {
  return value === "N/m" || value === "kN/m";
}

/** Converts an intensity in the given unit to N/m. */
export function toNPerM(intensity: number, unit: DistributedLoadUnit): number {
  return intensity * UNIT_TO_N_PER_M[unit];
}

/** Converts an intensity in N/m to the requested display unit. */
export function fromNPerM(intensity: number, unit: DistributedLoadUnit): number {
  return intensity / UNIT_TO_N_PER_M[unit];
}

/**
 * Validates the numeric fields of a distributed load. Returns an object keyed
 * by the offending field; an empty object means the load is safe to resolve.
 */
export function validateDistributedLoadInput(
  spec: DistributedLoadSpec,
): DistributedLoadFieldErrors {
  const errors: DistributedLoadFieldErrors = {};

  if (!isUnit(spec.unit)) {
    errors.unit = "Unit must be N/m or kN/m.";
  }

  if (!isFiniteNumber(spec.x1)) {
    errors.x1 = "x must be a finite number.";
  } else if (Math.abs(spec.x1) > MAX_COORDINATE_M) {
    errors.x1 = "x is outside the supported range (±1e9 m).";
  }

  if (!isFiniteNumber(spec.x2)) {
    errors.x2 = "x must be a finite number.";
  } else if (Math.abs(spec.x2) > MAX_COORDINATE_M) {
    errors.x2 = "x is outside the supported range (±1e9 m).";
  }

  if (
    isFiniteNumber(spec.x1) &&
    isFiniteNumber(spec.x2) &&
    Math.abs(spec.x1) <= MAX_COORDINATE_M &&
    Math.abs(spec.x2) <= MAX_COORDINATE_M &&
    spec.x2 <= spec.x1
  ) {
    errors.x2 = "x2 must be greater than x1.";
  }

  const checkIntensity = (
    value: number,
    setError: (message: string) => void,
  ): void => {
    if (!isFiniteNumber(value)) {
      setError("Intensity must be a finite number.");
    } else if (value < 0) {
      setError("Intensity cannot be negative.");
    } else if (
      isUnit(spec.unit) &&
      toNPerM(value, spec.unit) > MAX_INTENSITY_N_PER_M
    ) {
      setError("Intensity exceeds the supported range (max 1e12 N/m).");
    }
  };
  checkIntensity(spec.w1, (message) => {
    errors.w1 = message;
  });
  checkIntensity(spec.w2, (message) => {
    errors.w2 = message;
  });

  if (!isFiniteNumber(spec.angleDeg)) {
    errors.angleDeg = "Angle must be a finite number.";
  }

  const intensitiesValid =
    errors.w1 === undefined && errors.w2 === undefined && isUnit(spec.unit);
  if (intensitiesValid) {
    const w1NPerM = toNPerM(spec.w1, spec.unit as DistributedLoadUnit);
    const w2NPerM = toNPerM(spec.w2, spec.unit as DistributedLoadUnit);
    if (w1NPerM === 0 && w2NPerM === 0) {
      errors.w1 = "Total distributed load must be greater than zero.";
    } else if (
      spec.x2 > spec.x1 &&
      isFiniteNumber(spec.x1) &&
      isFiniteNumber(spec.x2) &&
      ((w1NPerM + w2NPerM) / 2) * (spec.x2 - spec.x1) > MAX_TOTAL_LOAD_N
    ) {
      errors.w1 = "Total distributed load exceeds the supported range (max 1e12 N).";
    }
  }

  return errors;
}

const DIRECTION_SNAP = 1e-12;

/**
 * Unit direction with cardinal angles snapped to exact 0/±1 so round-off such
 * as cos(270°) cannot produce a fictitious horizontal component.
 */
function unitDirection(angleDeg: number): { x: number; y: number } {
  const radians = (normalizeDegrees(angleDeg) * Math.PI) / 180;
  let x = Math.cos(radians);
  let y = Math.sin(radians);
  if (Math.abs(x) < DIRECTION_SNAP) x = 0;
  else if (Math.abs(Math.abs(x) - 1) < DIRECTION_SNAP) x = Math.sign(x);
  if (Math.abs(y) < DIRECTION_SNAP) y = 0;
  else if (Math.abs(Math.abs(y) - 1) < DIRECTION_SNAP) y = Math.sign(y);
  return { x, y };
}

/**
 * Derives the diagram kind from the intensities (in N/m). Values within the
 * relative tolerance of zero are snapped to zero and equal ends become uniform
 * so float noise never changes the reported kind.
 */
function classifyIntensities(
  w1: number,
  w2: number,
): { kind: DistributedLoadKind; w1: number; w2: number } {
  const max = Math.max(w1, w2);
  const tol = RELATIVE_TOLERANCE * max;
  let a = w1;
  let b = w2;
  if (a <= tol) a = 0;
  if (b <= tol) b = 0;
  if (Math.abs(a - b) <= tol) {
    const average = (a + b) / 2;
    return { kind: "uniform", w1: average, w2: average };
  }
  if (a === 0 || b === 0) {
    return { kind: "triangular", w1: a, w2: b };
  }
  return { kind: "trapezoidal", w1: a, w2: b };
}

/**
 * Derives the diagram kind from a specification's intensities, or `null` when
 * the intensities cannot describe a load (invalid unit, negative or zero).
 */
export function distributedLoadKind(
  spec: Pick<DistributedLoadSpec, "w1" | "w2" | "unit">,
): DistributedLoadKind | null {
  if (!isUnit(spec.unit)) return null;
  if (
    !isFiniteNumber(spec.w1) ||
    !isFiniteNumber(spec.w2) ||
    spec.w1 < 0 ||
    spec.w2 < 0
  ) {
    return null;
  }
  const w1 = toNPerM(spec.w1, spec.unit);
  const w2 = toNPerM(spec.w2, spec.unit);
  if (w1 === 0 && w2 === 0) return null;
  return classifyIntensities(w1, w2).kind;
}

/**
 * Resolves a single distributed load into its equivalent resultant and
 * moment contribution. Throws InvalidDistributedLoadError when invalid.
 */
export function resolveDistributedLoad(
  input: DistributedLoadInput,
): ResolvedDistributedLoad {
  const errors = validateDistributedLoadInput(input);
  if (Object.keys(errors).length > 0) {
    throw new InvalidDistributedLoadError(errors, input.id);
  }

  const w1EnteredNPerM = toNPerM(input.w1, input.unit);
  const w2EnteredNPerM = toNPerM(input.w2, input.unit);
  const snapped = classifyIntensities(w1EnteredNPerM, w2EnteredNPerM);
  const lengthM = input.x2 - input.x1 + 0;
  const intensitySum = snapped.w1 + snapped.w2;
  const magnitudeN = ((intensitySum / 2) * lengthM) + 0;
  const centroidX =
    input.x1 +
    (lengthM * (snapped.w1 + 2 * snapped.w2)) / (3 * intensitySum) +
    0;
  const directionDeg = normalizeDegrees(input.angleDeg);
  const direction = unitDirection(directionDeg);
  const fx = magnitudeN * direction.x + 0;
  const fy = magnitudeN * direction.y + 0;
  const momentZ = centroidX * fy + 0;

  return {
    id: input.id,
    kind: snapped.kind,
    unit: input.unit,
    x1: input.x1,
    x2: input.x2,
    w1: input.w1,
    w2: input.w2,
    lengthM,
    w1NPerM: snapped.w1,
    w2NPerM: snapped.w2,
    directionDeg,
    resultantDirectionDeg: directionDeg,
    magnitudeN,
    centroidX,
    fx,
    fy,
    momentZ,
  };
}

/**
 * Resolves and totals a set of distributed loads. Order of `inputs` is
 * preserved in `result.loads`.
 *
 * Throws InvalidDistributedLoadError on invalid fields, missing or duplicate
 * ids, or too many loads, so corrupted data never produces NaN results.
 */
export function analyzeDistributedLoads(
  inputs: readonly DistributedLoadInput[],
): DistributedLoadAnalysis {
  if (inputs.length > MAX_DISTRIBUTED_LOADS) {
    throw new InvalidDistributedLoadError({
      id: `A maximum of ${MAX_DISTRIBUTED_LOADS} distributed loads is supported.`,
    });
  }

  const seen = new Set<string>();
  const loads = inputs.map((input) => {
    if (typeof input.id !== "string" || input.id.length === 0) {
      throw new InvalidDistributedLoadError({
        id: "Distributed load id must be a non-empty string.",
      });
    }
    if (seen.has(input.id)) {
      throw new InvalidDistributedLoadError(
        { id: "Distributed load ids must be unique." },
        input.id,
      );
    }
    seen.add(input.id);
    return resolveDistributedLoad(input);
  });

  let magnitudeN = 0;
  let fx = 0;
  let fy = 0;
  let momentZ = 0;
  for (const load of loads) {
    magnitudeN += load.magnitudeN;
    fx += load.fx;
    fy += load.fy;
    momentZ += load.momentZ;
  }

  return {
    loads,
    totals: {
      magnitudeN: magnitudeN + 0,
      fx: fx + 0,
      fy: fy + 0,
      momentZ: momentZ + 0,
    },
  };
}
