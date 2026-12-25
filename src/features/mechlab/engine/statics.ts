/**
 * MechLab — 2D statics calculation engine.
 *
 * Pure, UI-independent functions for planar force systems.
 *
 * Conventions
 * -----------
 * - SI units internally: force in newtons (N), position in metres (m),
 *   moment in newton-metres (N·m).
 * - Angles are measured counterclockwise (CCW) from the positive x-axis.
 * - The moment about the origin is Mz = Σ(x·Fy − y·Fx); a positive value
 *   acts counterclockwise when viewed from +z (right-hand rule).
 */

export type ForceUnit = "N" | "kN";

export const FORCE_UNITS: readonly ForceUnit[] = ["N", "kN"];

/** Multipliers that convert a magnitude in `ForceUnit` to newtons. */
export const UNIT_TO_NEWTONS: Record<ForceUnit, number> = {
  N: 1,
  kN: 1000,
};

/** Supported engineering range: up to 1 TN per force and ±1e9 m per coordinate. */
export const MAX_MAGNITUDE_N = 1e12;
export const MAX_COORDINATE_M = 1e9;

/**
 * Absolute floors for treating a resultant / moment as zero. The effective
 * tolerance grows with the size of the system (see RELATIVE_TOLERANCE) so
 * floating-point cancellation in large systems is not reported as a load.
 */
export const RESULTANT_TOLERANCE_N = 1e-9;
export const MOMENT_TOLERANCE_NM = 1e-9;
export const RELATIVE_TOLERANCE = 1e-12;

/** Numeric description of a force, without an identifier. */
export interface ForceSpec {
  /** Magnitude expressed in `unit`. */
  magnitude: number;
  unit: ForceUnit;
  /** Direction in degrees, CCW from +x. */
  angleDeg: number;
  /** Application point x-coordinate in metres. */
  x: number;
  /** Application point y-coordinate in metres. */
  y: number;
}

/** A force as accepted by the calculation engine. */
export interface ForceInput extends ForceSpec {
  id: string;
}

/** A force resolved into SI vector components. */
export interface ResolvedForce {
  id: string;
  /** Magnitude in newtons. */
  magnitudeN: number;
  /** Direction normalised to [0, 360), CCW from +x. */
  angleDeg: number;
  /** Application point in metres. */
  x: number;
  y: number;
  /** Horizontal component in newtons. */
  fx: number;
  /** Vertical component in newtons. */
  fy: number;
  /** Moment of this force about the origin in N·m: x·Fy − y·Fx. */
  momentZ: number;
}

/**
 * A pre-resolved force contribution (for example a distributed load's
 * equivalent resultant) folded into the system totals without being listed in
 * `StaticsResult.forces`.
 */
export interface EquivalentForceContribution {
  magnitudeN: number;
  fx: number;
  fy: number;
  momentZ: number;
}

/** Complete analysis of a planar force system. */
export interface StaticsResult {
  forces: ResolvedForce[];
  /** Sum of horizontal components, ΣFx, in newtons. */
  rx: number;
  /** Sum of vertical components, ΣFy, in newtons. */
  ry: number;
  /** Magnitude of the resultant force in newtons. */
  resultantMagnitude: number;
  /**
   * Direction of the resultant in degrees, CCW from +x, normalised to
   * [0, 360). `null` when the resultant vanishes (direction undefined).
   */
  resultantDirectionDeg: number | null;
  /** Resultant moment about the origin in N·m (CCW positive). */
  momentAboutOrigin: number;
  /** True when the resultant force is zero within tolerance. */
  isZeroResultant: boolean;
  /** True when the resultant moment is zero within tolerance. */
  isZeroMoment: boolean;
  /**
   * Signed perpendicular offset of the resultant's line of action from the
   * origin, d = Mz / R, in metres. The point on the line closest to the origin
   * is d·(Ry/R, −Rx/R). `null` when the resultant vanishes and `0` when the
   * moment is zero within tolerance.
   */
  lineOfActionOffsetM: number | null;
  /**
   * Unsigned perpendicular distance |d| = |Mz| / R from the origin to the
   * resultant's line of action in metres. `null` when the resultant vanishes.
   */
  lineOfActionDistanceM: number | null;
}

export type ForceField = keyof ForceSpec;
export type ForceFieldErrors = Partial<Record<ForceField, string>>;

/** Thrown when a force with non-finite, out-of-range or invalid fields is resolved. */
export class InvalidForceError extends Error {
  readonly errors: ForceFieldErrors;
  readonly forceId?: string;

  constructor(errors: ForceFieldErrors, forceId?: string) {
    const details = Object.values(errors).join(" ");
    super(`Invalid force${forceId ? ` "${forceId}"` : ""}: ${details}`);
    this.name = "InvalidForceError";
    this.errors = errors;
    this.forceId = forceId;
  }
}

/** Converts an angle from degrees to radians. */
export function degreesToRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/** Converts an angle from radians to degrees. */
export function radiansToDegrees(radians: number): number {
  return radians * (180 / Math.PI);
}

/** Wraps an angle in degrees into the half-open interval [0, 360). */
export function normalizeDegrees(degrees: number): number {
  const wrapped = degrees % 360;
  const positive = wrapped < 0 ? wrapped + 360 : wrapped;
  // `%` can return -0, and a tiny negative input can round up to exactly 360.
  if (positive === 0 || positive >= 360) return 0;
  return positive;
}

/** Converts a magnitude in newtons to the requested display unit. */
export function fromNewtons(newtons: number, unit: ForceUnit): number {
  return newtons / UNIT_TO_NEWTONS[unit];
}

/** Converts a magnitude in the given unit to newtons. */
export function toNewtons(magnitude: number, unit: ForceUnit): number {
  return magnitude * UNIT_TO_NEWTONS[unit];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Validates the numeric fields of a force. Returns an object keyed by the
 * offending field; an empty object means the force is safe to resolve.
 */
export function validateForceInput(force: ForceSpec): ForceFieldErrors {
  const errors: ForceFieldErrors = {};

  if (force.unit !== "N" && force.unit !== "kN") {
    errors.unit = "Unit must be N or kN.";
  }

  if (!isFiniteNumber(force.magnitude)) {
    errors.magnitude = "Magnitude must be a finite number.";
  } else if (force.magnitude < 0) {
    errors.magnitude = "Magnitude cannot be negative.";
  } else if (
    (force.unit === "N" || force.unit === "kN") &&
    toNewtons(force.magnitude, force.unit) > MAX_MAGNITUDE_N
  ) {
    errors.magnitude = "Magnitude exceeds the supported range (max 1 TN).";
  }

  if (!isFiniteNumber(force.angleDeg)) {
    errors.angleDeg = "Angle must be a finite number.";
  }

  if (!isFiniteNumber(force.x)) {
    errors.x = "x must be a finite number.";
  } else if (Math.abs(force.x) > MAX_COORDINATE_M) {
    errors.x = "x is outside the supported range (±1e9 m).";
  }

  if (!isFiniteNumber(force.y)) {
    errors.y = "y must be a finite number.";
  } else if (Math.abs(force.y) > MAX_COORDINATE_M) {
    errors.y = "y is outside the supported range (±1e9 m).";
  }

  return errors;
}

/**
 * Resolves a single force into SI components and its moment contribution.
 * Throws InvalidForceError when the input is not valid.
 */
export function resolveForce(input: ForceInput): ResolvedForce {
  const errors = validateForceInput(input);
  if (Object.keys(errors).length > 0) {
    throw new InvalidForceError(errors, input.id);
  }

  const magnitudeN = toNewtons(input.magnitude, input.unit);
  const angleRad = degreesToRadians(input.angleDeg);
  // `+ 0` turns a possible -0 into +0 without changing any other value.
  const fx = magnitudeN * Math.cos(angleRad) + 0;
  const fy = magnitudeN * Math.sin(angleRad) + 0;
  const momentZ = input.x * fy - input.y * fx + 0;

  return {
    id: input.id,
    magnitudeN,
    angleDeg: normalizeDegrees(input.angleDeg),
    x: input.x,
    y: input.y,
    fx,
    fy,
    momentZ,
  };
}

/**
 * Analyses a planar force system: components, resultant and moment about
 * the origin. Order of `inputs` is preserved in `result.forces`. Pre-resolved
 * `equivalents` are folded into the totals and resultant but are not listed
 * in `result.forces`.
 *
 * Throws InvalidForceError if any force is invalid, so corrupted data can
 * never silently produce NaN or partial results.
 */
export function analyzeForceSystem(
  inputs: readonly ForceInput[],
  equivalents: readonly EquivalentForceContribution[] = [],
): StaticsResult {
  const forces = inputs.map(resolveForce);

  let rx = 0;
  let ry = 0;
  let momentAboutOrigin = 0;
  let totalMagnitude = 0;
  let totalAbsMoment = 0;

  for (const force of forces) {
    rx += force.fx;
    ry += force.fy;
    momentAboutOrigin += force.momentZ;
    totalMagnitude += force.magnitudeN;
    totalAbsMoment += Math.abs(force.momentZ);
  }

  for (const contribution of equivalents) {
    rx += contribution.fx;
    ry += contribution.fy;
    momentAboutOrigin += contribution.momentZ;
    totalMagnitude += contribution.magnitudeN;
    totalAbsMoment += Math.abs(contribution.momentZ);
  }

  rx += 0;
  ry += 0;
  momentAboutOrigin += 0;

  const resultantMagnitude = Math.hypot(rx, ry);
  const forceTolerance = Math.max(
    RESULTANT_TOLERANCE_N,
    totalMagnitude * RELATIVE_TOLERANCE,
  );
  const momentTolerance = Math.max(
    MOMENT_TOLERANCE_NM,
    totalAbsMoment * RELATIVE_TOLERANCE,
  );

  const isZeroResultant = resultantMagnitude <= forceTolerance;
  const isZeroMoment = Math.abs(momentAboutOrigin) <= momentTolerance;
  const resultantDirectionDeg = isZeroResultant
    ? null
    : normalizeDegrees(radiansToDegrees(Math.atan2(ry, rx)));

  // Line-of-action geometry of the resultant about the origin.
  // R = 0 (pure couple / equilibrium) has no line of action. A moment inside
  // tolerance passes through the origin, so clamp it to an exact zero offset.
  const lineOfActionOffsetM = isZeroResultant
    ? null
    : isZeroMoment
      ? 0
      : momentAboutOrigin / resultantMagnitude + 0;
  const lineOfActionDistanceM =
    lineOfActionOffsetM === null ? null : Math.abs(lineOfActionOffsetM);

  return {
    forces,
    rx,
    ry,
    resultantMagnitude,
    resultantDirectionDeg,
    momentAboutOrigin,
    isZeroResultant,
    isZeroMoment,
    lineOfActionOffsetM,
    lineOfActionDistanceM,
  };
}
