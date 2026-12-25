/**
 * MechLab — 2D rigid-body equilibrium engine.
 *
 * Pure, UI-independent calculation of support reactions from
 *   ΣFx = 0,  ΣFy = 0,  ΣMz = 0.
 *
 * Conventions
 * -----------
 * - SI units internally: force in N, position in m, moment in N·m.
 * - Angles are counterclockwise (CCW) from the +x axis.
 * - Moments are taken about the origin O unless a reference point is passed.
 *   A positive moment acts CCW (right-hand rule about +z).
 * - A roller reaction acts along the outward surface normal, rotated +90°
 *   CCW from the surface direction. The solved scalar may be negative, which
 *   simply means the reaction acts opposite to that normal.
 *
 * The solver reports rank, consistency, uniqueness and structural stability
 * separately. A solvable set of equilibrium equations does not by itself
 * prove that a structure is stable; stability requires rank(A) = 3.
 */

import {
  MAX_COORDINATE_M,
  analyzeForceSystem,
  normalizeDegrees,
  resolveForce,
  type ForceInput,
  type ResolvedForce,
} from "./statics";
import {
  analyzeDistributedLoads,
  type DistributedLoadInput,
  type ResolvedDistributedLoad,
} from "./distributedLoads";
import { analyzeLinearSystem, type LinearSystemStatus } from "./linearSystem";

export type SupportType = "pin" | "roller" | "fixed";

export const SUPPORT_TYPES: readonly SupportType[] = ["pin", "roller", "fixed"];

export const SUPPORT_TYPE_LABELS: Record<SupportType, string> = {
  pin: "Pin",
  roller: "Roller",
  fixed: "Fixed",
};

export const MAX_SUPPORTS = 12;
export const MAX_MOMENT_NM = 1e12;
export const EQUILIBRIUM_ABS_TOLERANCE_N = 1e-6;
export const EQUILIBRIUM_ABS_TOLERANCE_NM = 1e-6;
export const EQUILIBRIUM_RELATIVE_TOLERANCE = 1e-9;

export interface Point {
  x: number;
  y: number;
}

/** Numeric description of a support, without an identifier. */
export interface SupportSpec {
  type: SupportType;
  x: number;
  y: number;
  /** Roller only: surface direction in degrees CCW from +x. */
  surfaceAngleDeg: number;
}

export interface SupportInput extends SupportSpec {
  id: string;
}

/** A free applied couple; positive is CCW. */
export interface AppliedMomentSpec {
  magnitudeNm: number;
}

export interface AppliedMoment extends AppliedMomentSpec {
  id: string;
}

export type SupportField = keyof SupportSpec;
export type SupportFieldErrors = Partial<Record<SupportField, string>>;

export class InvalidSupportError extends Error {
  readonly errors: SupportFieldErrors;
  readonly supportId?: string;

  constructor(errors: SupportFieldErrors, supportId?: string) {
    super(`Invalid support${supportId ? ` "${supportId}"` : ""}: ${Object.values(errors).join(" ")}`);
    this.name = "InvalidSupportError";
    this.errors = errors;
    this.supportId = supportId;
  }
}

export class InvalidMomentError extends Error {
  constructor(message: string, momentId?: string) {
    super(`Invalid applied moment${momentId ? ` "${momentId}"` : ""}: ${message}`);
    this.name = "InvalidMomentError";
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateSupportInput(support: SupportSpec): SupportFieldErrors {
  const errors: SupportFieldErrors = {};
  if (!SUPPORT_TYPES.includes(support.type)) {
    errors.type = "Support type must be pin, roller or fixed.";
  }
  if (!isFiniteNumber(support.x)) {
    errors.x = "x must be a finite number.";
  } else if (Math.abs(support.x) > MAX_COORDINATE_M) {
    errors.x = "x is outside the supported range (±1e9 m).";
  }
  if (!isFiniteNumber(support.y)) {
    errors.y = "y must be a finite number.";
  } else if (Math.abs(support.y) > MAX_COORDINATE_M) {
    errors.y = "y is outside the supported range (±1e9 m).";
  }
  if (!isFiniteNumber(support.surfaceAngleDeg)) {
    errors.surfaceAngleDeg = "Surface angle must be a finite number.";
  }
  return errors;
}

export function validateMomentInput(moment: AppliedMomentSpec): string | null {
  if (!isFiniteNumber(moment.magnitudeNm)) return "Moment must be a finite number.";
  if (Math.abs(moment.magnitudeNm) > MAX_MOMENT_NM) {
    return "Moment exceeds the supported range (±1e12 N·m).";
  }
  return null;
}

/** Resolves and validates a support. Throws InvalidSupportError when invalid. */
export function resolveSupport(input: SupportInput): SupportInput {
  const errors = validateSupportInput(input);
  if (Object.keys(errors).length > 0) throw new InvalidSupportError(errors, input.id);
  return {
    ...input,
    surfaceAngleDeg:
      input.type === "roller" ? normalizeDegrees(input.surfaceAngleDeg) : 0,
  };
}

/** A, B, C … then S1, S2 … for unusually large systems. */
export function supportLetter(index: number): string {
  if (index >= 0 && index < 26) return String.fromCharCode(65 + index);
  return `S${index + 1}`;
}

export type UnknownComponent = "rx" | "ry" | "moment" | "normal";

export interface SupportUnknown {
  key: string;
  supportId: string;
  supportIndex: number;
  type: SupportType;
  component: UnknownComponent;
  unit: "N" | "N·m";
  /** Unit direction of the unknown force (degrees CCW), when applicable. */
  directionDeg: number | null;
}

export interface ResolvedSupport extends SupportInput {
  index: number;
  letter: string;
  /** Roller normal direction in degrees CCW, or null for other types. */
  normalAngleDeg: number | null;
  unknowns: SupportUnknown[];
}

export interface SupportReaction {
  supportId: string;
  supportIndex: number;
  letter: string;
  type: SupportType;
  x: number;
  y: number;
  surfaceAngleDeg: number | null;
  normalAngleDeg: number | null;
  /** Signed reaction along the roller normal, N. */
  normalN: number | null;
  rx: number | null;
  ry: number | null;
  momentZ: number | null;
}

export interface EquilibriumEquation {
  id: "fx" | "fy" | "mz";
  label: string;
  /** Coefficients aligned with `unknowns`. */
  coefficients: number[];
  /** Right-hand side of A·u = b (negative of the applied-load sum). */
  constant: number;
  text: string;
}

export interface EquilibriumVerification {
  sumFx: number;
  sumFy: number;
  sumMz: number;
  forceToleranceN: number;
  momentToleranceNm: number;
  forcesBalanced: boolean;
  momentBalanced: boolean;
  passes: boolean;
}

export type StructureClassification =
  | "determinate"
  | "indeterminate"
  | "unstable"
  | "unsolvable";

export type EquilibriumStatus = LinearSystemStatus;

export interface EquilibriumInput {
  supports: readonly SupportInput[];
  forces: readonly ForceInput[];
  moments?: readonly AppliedMoment[];
  distributedLoads?: readonly DistributedLoadInput[];
  referencePoint?: Point;
}

export interface EquilibriumResult {
  supports: ResolvedSupport[];
  forces: ResolvedForce[];
  appliedMoments: AppliedMoment[];
  distributedLoads: ResolvedDistributedLoad[];
  referencePoint: Point;
  unknowns: SupportUnknown[];
  reactions: SupportReaction[] | null;
  classification: StructureClassification;
  stability: "stable" | "unstable";
  status: EquilibriumStatus;
  isUnique: boolean;
  rank: number;
  augmentedRank: number;
  redundancy: number;
  freeDegrees: number;
  loadSums: { fx: number; fy: number; mz: number };
  verification: EquilibriumVerification | null;
  equations: EquilibriumEquation[];
  matrix: { a: number[][]; b: number[] };
  solutionSteps: string[];
  warnings: string[];
}

const DIRECTION_SNAP = 1e-12;

/**
 * Unit direction with cardinal angles snapped to exact 0/±1 so round-off such
 * as cos(90°) ≈ 6e-17 cannot create a fictitious independent equation.
 */
function unitVector(angleDeg: number): { x: number; y: number } {
  const radians = (normalizeDegrees(angleDeg) * Math.PI) / 180;
  let x = Math.cos(radians);
  let y = Math.sin(radians);
  if (Math.abs(x) < DIRECTION_SNAP) x = 0;
  else if (Math.abs(Math.abs(x) - 1) < DIRECTION_SNAP) x = Math.sign(x);
  if (Math.abs(y) < DIRECTION_SNAP) y = 0;
  else if (Math.abs(Math.abs(y) - 1) < DIRECTION_SNAP) y = Math.sign(y);
  return { x, y };
}

/** Drops force components that are pure floating-point noise relative to the magnitude. */
function snapComponent(value: number, magnitude: number): number {
  if (magnitude === 0 || Math.abs(value) <= Math.abs(magnitude) * DIRECTION_SNAP) return 0;
  return value;
}

function formatValue(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) return "—";
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude >= 1e7 || magnitude < 1e-4)) {
    return value.toExponential(3).replace("-", "−");
  }
  let text = value.toFixed(decimals);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  if (text === "-0") text = "0";
  return text.replace("-", "−");
}

function unknownLabel(letter: string, component: UnknownComponent): string {
  switch (component) {
    case "rx":
      return `${letter}·Rx`;
    case "ry":
      return `${letter}·Ry`;
    case "moment":
      return `${letter}·Mz`;
    case "normal":
      return `${letter}·Rn`;
  }
}

function makeUnknown(
  support: ResolvedSupport,
  component: UnknownComponent,
  unit: "N" | "N·m",
  directionDeg: number | null,
): SupportUnknown {
  return {
    key: `${support.id}:${component}`,
    supportId: support.id,
    supportIndex: support.index,
    type: support.type,
    component,
    unit,
    directionDeg,
  };
}

function resolveSupports(supports: readonly SupportInput[]): ResolvedSupport[] {
  if (supports.length > MAX_SUPPORTS) {
    throw new InvalidSupportError({
      type: `A maximum of ${MAX_SUPPORTS} supports is supported.`,
    });
  }
  const seen = new Set<string>();
  return supports.map((input, index) => {
    if (typeof input.id !== "string" || input.id.length === 0) {
      throw new InvalidSupportError({ type: "Support id must be a non-empty string." });
    }
    if (seen.has(input.id)) {
      throw new InvalidSupportError({ type: "Support ids must be unique." }, input.id);
    }
    seen.add(input.id);
    const resolved = resolveSupport(input);
    const normalAngleDeg =
      resolved.type === "roller" ? normalizeDegrees(resolved.surfaceAngleDeg + 90) : null;
    const support: ResolvedSupport = {
      ...resolved,
      index,
      letter: supportLetter(index),
      normalAngleDeg,
      unknowns: [],
    };
    if (resolved.type === "pin") {
      support.unknowns = [
        makeUnknown(support, "rx", "N", 0),
        makeUnknown(support, "ry", "N", 90),
      ];
    } else if (resolved.type === "roller") {
      support.unknowns = [makeUnknown(support, "normal", "N", normalAngleDeg)];
    } else {
      support.unknowns = [
        makeUnknown(support, "rx", "N", 0),
        makeUnknown(support, "ry", "N", 90),
        makeUnknown(support, "moment", "N·m", null),
      ];
    }
    return support;
  });
}

function resolveMoments(moments: readonly AppliedMoment[]): AppliedMoment[] {
  const seen = new Set<string>();
  return moments.map((moment) => {
    if (typeof moment.id !== "string" || moment.id.length === 0) {
      throw new InvalidMomentError("Moment id must be a non-empty string.");
    }
    if (seen.has(moment.id)) {
      throw new InvalidMomentError("Moment ids must be unique.", moment.id);
    }
    seen.add(moment.id);
    const error = validateMomentInput(moment);
    if (error) throw new InvalidMomentError(error, moment.id);
    return { ...moment };
  });
}

function formatEquationText(
  unknowns: readonly SupportUnknown[],
  coefficients: readonly number[],
  constant: number,
): string {
  const terms: Array<{ sign: "+" | "−"; body: string }> = [];
  for (let index = 0; index < unknowns.length; index += 1) {
    const coefficient = coefficients[index];
    if (!Number.isFinite(coefficient) || Math.abs(coefficient) < 1e-12) continue;
    const support = unknowns[index];
    const label = unknownLabel(supportLetter(support.supportIndex), support.component);
    const magnitude = Math.abs(coefficient);
    const coefficientText = Math.abs(magnitude - 1) < 1e-12 ? "" : `${formatValue(magnitude)}·`;
    terms.push({
      sign: coefficient < 0 ? "−" : "+",
      body: `${coefficientText}${label}`,
    });
  }

  let left = "0";
  if (terms.length > 0) {
    const [first, ...rest] = terms;
    left = `${first.sign === "−" ? "−" : ""}${first.body}`;
    for (const term of rest) left += ` ${term.sign} ${term.body}`;
  }
  return `${left} = ${formatValue(constant)}`;
}

/**
 * Solves the planar equilibrium equations for the supplied supports, applied
 * forces, free moments and distributed loads (each represented by its
 * equivalent resultant). Throws on invalid or duplicate input identifiers.
 */
export function analyzeEquilibrium(input: EquilibriumInput): EquilibriumResult {
  const supports = resolveSupports(input.supports);
  const forces = input.forces.map(resolveForce);
  const appliedMoments = resolveMoments(input.moments ?? []);
  const distributedLoads = analyzeDistributedLoads(input.distributedLoads ?? []).loads;
  const referencePoint = input.referencePoint ?? { x: 0, y: 0 };
  if (!Number.isFinite(referencePoint.x) || !Number.isFinite(referencePoint.y)) {
    throw new Error("Reference point coordinates must be finite.");
  }

  const unknowns = supports.flatMap((support) => support.unknowns);
  const a: number[][] = [
    new Array<number>(unknowns.length).fill(0),
    new Array<number>(unknowns.length).fill(0),
    new Array<number>(unknowns.length).fill(0),
  ];

  let column = 0;
  for (const support of supports) {
    const dx = support.x - referencePoint.x;
    const dy = support.y - referencePoint.y;
    if (support.type === "pin" || support.type === "fixed") {
      a[0][column] = 1;
      a[2][column] = -dy;
      column += 1;
      a[1][column] = 1;
      a[2][column] = dx;
      column += 1;
      if (support.type === "fixed") {
        a[2][column] = 1;
        column += 1;
      }
    } else {
      const normal = unitVector(support.normalAngleDeg ?? 90);
      a[0][column] = normal.x;
      a[1][column] = normal.y;
      a[2][column] = dx * normal.y - dy * normal.x;
      column += 1;
    }
  }

  let loadFx = 0;
  let loadFy = 0;
  let loadMz = 0;
  let totalForce = 0;
  let totalForceMoment = 0;
  for (const force of forces) {
    const fx = snapComponent(force.fx, force.magnitudeN);
    const fy = snapComponent(force.fy, force.magnitudeN);
    loadFx += fx;
    loadFy += fy;
    const moment = (force.x - referencePoint.x) * fy -
      (force.y - referencePoint.y) * fx;
    loadMz += moment;
    totalForce += force.magnitudeN;
    totalForceMoment += Math.abs(moment);
  }
  for (const load of distributedLoads) {
    const fx = snapComponent(load.fx, load.magnitudeN);
    const fy = snapComponent(load.fy, load.magnitudeN);
    loadFx += fx;
    loadFy += fy;
    const moment =
      (load.centroidX - referencePoint.x) * fy + referencePoint.y * fx;
    loadMz += moment;
    totalForce += load.magnitudeN;
    totalForceMoment += Math.abs(moment);
  }
  let totalAppliedMoment = 0;
  for (const moment of appliedMoments) {
    loadMz += moment.magnitudeNm;
    totalAppliedMoment += Math.abs(moment.magnitudeNm);
  }
  loadFx += 0;
  loadFy += 0;
  loadMz += 0;

  const b = [-loadFx, -loadFy, -loadMz];
  const linear = analyzeLinearSystem(a, b);
  const equationLabels = ["ΣFx = 0", "ΣFy = 0", "ΣMz = 0"] as const;
  const equations: EquilibriumEquation[] = equationLabels.map((label, row) => ({
    id: (["fx", "fy", "mz"] as const)[row],
    label,
    coefficients: a[row],
    constant: b[row],
    text: `${label}: ${formatEquationText(unknowns, a[row], b[row])}`,
  }));

  const reactions =
    linear.status === "unique" && linear.solution
      ? supports.map((support): SupportReaction => {
          const value = (component: UnknownComponent): number | null => {
            const index = unknowns.findIndex(
              (unknown) => unknown.supportId === support.id && unknown.component === component,
            );
            return index >= 0 ? (linear.solution?.[index] ?? 0) + 0 : null;
          };
          const normalN = value("normal");
          const normalAngle = support.normalAngleDeg;
          let rx = value("rx");
          let ry = value("ry");
          if (support.type === "roller" && normalN !== null && normalAngle !== null) {
            const normal = unitVector(normalAngle);
            rx = normalN * normal.x + 0;
            ry = normalN * normal.y + 0;
          }
          return {
            supportId: support.id,
            supportIndex: support.index,
            letter: support.letter,
            type: support.type,
            x: support.x,
            y: support.y,
            surfaceAngleDeg: support.type === "roller" ? support.surfaceAngleDeg : null,
            normalAngleDeg: normalAngle,
            normalN,
            rx,
            ry,
            momentZ: support.type === "fixed" ? value("moment") : null,
          };
        })
      : null;

  let verification: EquilibriumVerification | null = null;
  if (reactions) {
    let sumFx = loadFx;
    let sumFy = loadFy;
    let sumMz = loadMz;
    let reactionForceTotal = 0;
    let reactionMomentTotal = 0;
    for (const reaction of reactions) {
      const rx = reaction.rx ?? 0;
      const ry = reaction.ry ?? 0;
      sumFx += rx;
      sumFy += ry;
      const moment = (reaction.x - referencePoint.x) * ry -
        (reaction.y - referencePoint.y) * rx;
      sumMz += moment + (reaction.momentZ ?? 0);
      reactionForceTotal += Math.hypot(rx, ry);
      reactionMomentTotal += Math.abs(moment) + Math.abs(reaction.momentZ ?? 0);
    }
    const forceTolerance = Math.max(
      EQUILIBRIUM_ABS_TOLERANCE_N,
      (totalForce + reactionForceTotal) * EQUILIBRIUM_RELATIVE_TOLERANCE,
    );
    const momentTolerance = Math.max(
      EQUILIBRIUM_ABS_TOLERANCE_NM,
      (totalForceMoment + totalAppliedMoment + reactionMomentTotal) *
        EQUILIBRIUM_RELATIVE_TOLERANCE,
    );
    const forcesBalanced =
      Math.abs(sumFx) <= forceTolerance && Math.abs(sumFy) <= forceTolerance;
    const momentBalanced = Math.abs(sumMz) <= momentTolerance;
    verification = {
      sumFx: sumFx + 0,
      sumFy: sumFy + 0,
      sumMz: sumMz + 0,
      forceToleranceN: forceTolerance,
      momentToleranceNm: momentTolerance,
      forcesBalanced,
      momentBalanced,
      passes: forcesBalanced && momentBalanced,
    };
  }

  const rank = linear.rank;
  const stability = rank === 3 ? "stable" : "unstable";
  const classification: StructureClassification =
    linear.status === "inconsistent"
      ? "unsolvable"
      : rank < 3
        ? "unstable"
        : unknowns.length > 3
          ? "indeterminate"
          : "determinate";
  const redundancy = Math.max(0, unknowns.length - rank);
  const freeDegrees = Math.max(0, 3 - rank);

  const warnings: string[] = [];
  if (supports.length === 0) {
    warnings.push("No supports are defined, so the body has no reaction constraints.");
  }
  if (rank < 3) {
    warnings.push(
      `Rank(A) = ${rank} < 3: the supports cannot resist every rigid-body motion. The configuration is unstable even if the current loads happen to balance.`,
    );
  }
  if (classification === "indeterminate") {
    warnings.push(
      `${redundancy} redundant reaction${redundancy === 1 ? "" : "s"}: statics alone cannot determine a unique reaction distribution.`,
    );
  }
  if (linear.status === "inconsistent") {
    warnings.push(
      "The applied loads lie outside the space of loads these supports can equilibrate. No reaction values are reported.",
    );
  }
  if (linear.status === "non-unique" && classification === "unstable") {
    warnings.push(
      "The equilibrium equations have infinitely many reaction solutions for these loads, so no unique reactions are reported.",
    );
  }
  if (reactions) {
    for (const item of reactions) {
      if (
        item.type === "roller" &&
        item.normalN !== null &&
        item.normalN < -EQUILIBRIUM_ABS_TOLERANCE_N
      ) {
        warnings.push(
          `Roller ${item.letter} would need to pull with ${formatValue(Math.abs(item.normalN), 0)} N; a physical roller can only push.`,
        );
      }
    }
  }

  const statusText =
    linear.status === "inconsistent"
      ? "inconsistent (no solution)"
      : linear.status === "non-unique"
        ? "consistent but rank-deficient (infinitely many solutions)"
        : "consistent with a unique solution";
  const solutionSteps: string[] = [
    `Reference point: (${formatValue(referencePoint.x)} , ${formatValue(referencePoint.y)}) m; CCW moments are positive.`,
    `Applied loads: ΣFx = ${formatValue(loadFx)} N, ΣFy = ${formatValue(loadFy)} N, ΣMz = ${formatValue(loadMz)} N·m.`,
    `Unknown reactions (${unknowns.length}): ${unknowns.map((unknown) => unknownLabel(supportLetter(unknown.supportIndex), unknown.component)).join(", ") || "none"}.`,
    `Assemble A·u = b with b = −[ΣFx, ΣFy, ΣMz] = [${b.map((value) => formatValue(value)).join(", ")}].`,
    `Gaussian elimination with full pivoting: rank(A) = ${rank}, rank([A|b]) = ${linear.augmentedRank}, relative rank tolerance = ${formatValue(linear.tolerance, 1)}.`,
    `The system is ${statusText}.`,
  ];
  if (supports.length === 0) {
    solutionSteps.push(
      "No supports are defined: no reaction constraints exist and the rigid body is unsupported (unstable).",
    );
  }
  if (reactions && reactions.length > 0) {
    const reactionText = reactions
      .map((reaction) => {
        const parts: string[] = [];
        if (reaction.rx !== null) parts.push(`Rx = ${formatValue(reaction.rx)} N`);
        if (reaction.ry !== null) parts.push(`Ry = ${formatValue(reaction.ry)} N`);
        if (reaction.normalN !== null) parts.push(`Rn = ${formatValue(reaction.normalN)} N`);
        if (reaction.momentZ !== null) parts.push(`Mz = ${formatValue(reaction.momentZ)} N·m`);
        return `${reaction.letter}: ${parts.join(", ")}`;
      })
      .join("; ");
    solutionSteps.push(`Solved reactions: ${reactionText}.`);
  }
  if (distributedLoads.length > 0) {
    solutionSteps.push(
      `Distributed loads: ${distributedLoads.length} load(s) are represented in the equations by their equivalent resultants at (x̄, 0).`,
    );
  }
  if (
    verification &&
    (supports.length > 0 ||
      forces.length > 0 ||
      appliedMoments.length > 0 ||
      distributedLoads.length > 0)
  ) {
    solutionSteps.push(
      `Verification: ΣFx = ${formatValue(verification.sumFx)} N, ΣFy = ${formatValue(verification.sumFy)} N, ΣMz = ${formatValue(verification.sumMz)} N·m → ${verification.passes ? "equilibrium verified" : "outside tolerance"}.`,
    );
  }

  return {
    supports,
    forces,
    appliedMoments,
    distributedLoads,
    referencePoint,
    unknowns,
    reactions,
    classification,
    stability,
    status: linear.status,
    isUnique: linear.isUnique,
    rank,
    augmentedRank: linear.augmentedRank,
    redundancy,
    freeDegrees,
    loadSums: { fx: loadFx, fy: loadFy, mz: loadMz },
    verification,
    equations,
    matrix: { a, b },
    solutionSteps,
    warnings,
  };
}

/** Convenience wrapper matching the force-system analysis naming. */
export function analyzeRigidBodyEquilibrium(input: EquilibriumInput): EquilibriumResult {
  return analyzeEquilibrium(input);
}

/** Re-exported for callers that want the force-system resultant alongside reactions. */
export { analyzeForceSystem };
