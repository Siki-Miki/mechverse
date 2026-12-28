import {
  MAX_SUPPORTS,
  validateMomentInput,
  validateSupportInput,
  type AppliedMoment,
  type AppliedMomentSpec,
  type SupportInput,
  type SupportSpec,
  type SupportType,
} from "../engine/equilibrium";
import {
  MAX_DISTRIBUTED_LOADS,
  validateDistributedLoadInput,
  type DistributedLoadInput,
  type DistributedLoadSpec,
  type DistributedLoadUnit,
} from "../engine/distributedLoads";
import {
  normalizeDegrees,
  validateForceInput,
  type ForceInput,
  type ForceSpec,
  type ForceUnit,
} from "../engine/statics";

export const SNAPSHOT_VERSION = 1;
export const MAX_WORKSPACE_SNAPSHOT_BYTES = 65_536;
export const MAX_APPLIED_MOMENTS = 24;

/** Canonical, persisted representation of the MechLab engineering content. */
export interface MechLabWorkspaceSnapshot {
  version: 1;
  forces: ForceInput[];
  supports: SupportInput[];
  moments: AppliedMoment[];
  distributedLoads: DistributedLoadInput[];
}

/** The subset of workspace state that belongs in a snapshot (no UI state). */
export interface WorkspaceSnapshotSource {
  forces: readonly ForceInput[];
  supports: readonly SupportInput[];
  moments: readonly AppliedMoment[];
  distributedLoads: readonly DistributedLoadInput[];
}

function isForceUnit(value: unknown): value is ForceUnit {
  return value === "N" || value === "kN";
}

function isSupportType(value: unknown): value is SupportType {
  return value === "pin" || value === "roller" || value === "fixed";
}

function isDistributedLoadUnit(value: unknown): value is DistributedLoadUnit {
  return value === "N/m" || value === "kN/m";
}

function randomId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makeForceId(): string {
  return randomId("force");
}

export function makeSupportId(): string {
  return randomId("support");
}

export function makeMomentId(): string {
  return randomId("moment");
}

export function makeDistributedLoadId(): string {
  return randomId("distributed");
}

/**
 * Defensively validates persisted forces. Invalid entries are dropped and a
 * non-array payload returns null so the caller can fall back to the example.
 */
export function sanitizeStoredForces(raw: unknown): ForceInput[] | null {
  if (!Array.isArray(raw)) return null;

  const forces: ForceInput[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    if (!isForceUnit(record.unit)) continue;

    const spec: ForceSpec = {
      magnitude: typeof record.magnitude === "number" ? record.magnitude : Number.NaN,
      unit: record.unit,
      angleDeg: typeof record.angleDeg === "number" ? record.angleDeg : Number.NaN,
      x: typeof record.x === "number" ? record.x : Number.NaN,
      y: typeof record.y === "number" ? record.y : Number.NaN,
    };
    if (Object.keys(validateForceInput(spec)).length > 0) continue;

    let id =
      typeof record.id === "string" && record.id.length > 0 ? record.id : makeForceId();
    if (seenIds.has(id)) id = makeForceId();
    seenIds.add(id);

    forces.push({ id, ...spec, angleDeg: normalizeDegrees(spec.angleDeg) });
  }

  return forces;
}

/** Defensively validates persisted supports; invalid entries are dropped. */
export function sanitizeStoredSupports(raw: unknown): SupportInput[] | null {
  if (!Array.isArray(raw)) return null;

  const supports: SupportInput[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (supports.length >= MAX_SUPPORTS) break;
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    if (!isSupportType(record.type)) continue;

    const spec: SupportSpec = {
      type: record.type,
      x: typeof record.x === "number" ? record.x : Number.NaN,
      y: typeof record.y === "number" ? record.y : Number.NaN,
      surfaceAngleDeg:
        typeof record.surfaceAngleDeg === "number"
          ? record.surfaceAngleDeg
          : record.type === "roller"
            ? Number.NaN
            : 0,
    };
    if (Object.keys(validateSupportInput(spec)).length > 0) continue;

    let id =
      typeof record.id === "string" && record.id.length > 0 ? record.id : makeSupportId();
    if (seenIds.has(id)) id = makeSupportId();
    seenIds.add(id);

    supports.push({
      id,
      ...spec,
      surfaceAngleDeg:
        spec.type === "roller" ? normalizeDegrees(spec.surfaceAngleDeg) : 0,
    });
  }

  return supports;
}

/** Defensively validates persisted applied moments; invalid entries are dropped. */
export function sanitizeStoredMoments(raw: unknown): AppliedMoment[] | null {
  if (!Array.isArray(raw)) return null;

  const moments: AppliedMoment[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (moments.length >= MAX_APPLIED_MOMENTS) break;
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const spec: AppliedMomentSpec = {
      magnitudeNm:
        typeof record.magnitudeNm === "number" ? record.magnitudeNm : Number.NaN,
    };
    if (validateMomentInput(spec) !== null) continue;

    let id =
      typeof record.id === "string" && record.id.length > 0 ? record.id : makeMomentId();
    if (seenIds.has(id)) id = makeMomentId();
    seenIds.add(id);

    moments.push({ id, magnitudeNm: spec.magnitudeNm });
  }

  return moments;
}

/** Defensively validates persisted distributed loads; invalid entries are dropped. */
export function sanitizeStoredDistributedLoads(
  raw: unknown,
): DistributedLoadInput[] | null {
  if (!Array.isArray(raw)) return null;

  const loads: DistributedLoadInput[] = [];
  const seenIds = new Set<string>();
  const storedNumber = (value: unknown): number =>
    typeof value === "number" ? (value === 0 ? 0 : value) : Number.NaN;

  for (const item of raw) {
    if (loads.length >= MAX_DISTRIBUTED_LOADS) break;
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    if (!isDistributedLoadUnit(record.unit)) continue;

    const spec: DistributedLoadSpec = {
      x1: storedNumber(record.x1),
      x2: storedNumber(record.x2),
      w1: storedNumber(record.w1),
      w2: storedNumber(record.w2),
      unit: record.unit,
      angleDeg: storedNumber(record.angleDeg),
    };
    if (Object.keys(validateDistributedLoadInput(spec)).length > 0) continue;

    let id =
      typeof record.id === "string" && record.id.length > 0
        ? record.id
        : makeDistributedLoadId();
    if (seenIds.has(id)) id = makeDistributedLoadId();
    seenIds.add(id);

    loads.push({
      id,
      ...spec,
      angleDeg: normalizeDegrees(spec.angleDeg),
    });
  }

  return loads;
}

function stripNegativeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isStrictId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

/**
 * Builds the canonical snapshot from workspace state: only the four entity
 * arrays, angles normalised, irrelevant angles zeroed, negative zeros stripped
 * and ids repaired. UI-only state (selection, editing, analysis) is excluded.
 */
export function serializeWorkspaceSnapshot(
  source: WorkspaceSnapshotSource,
): MechLabWorkspaceSnapshot {
  const forces = sanitizeStoredForces(source.forces) ?? [];
  const supports = sanitizeStoredSupports(source.supports) ?? [];
  const moments = sanitizeStoredMoments(source.moments) ?? [];
  const distributedLoads = sanitizeStoredDistributedLoads(source.distributedLoads) ?? [];

  return {
    version: SNAPSHOT_VERSION,
    forces: forces.map((force) => ({
      id: force.id,
      magnitude: stripNegativeZero(force.magnitude),
      unit: force.unit,
      angleDeg: stripNegativeZero(force.angleDeg),
      x: stripNegativeZero(force.x),
      y: stripNegativeZero(force.y),
    })),
    supports: supports.map((support) => ({
      id: support.id,
      type: support.type,
      x: stripNegativeZero(support.x),
      y: stripNegativeZero(support.y),
      surfaceAngleDeg: stripNegativeZero(support.surfaceAngleDeg),
    })),
    moments: moments.map((moment) => ({
      id: moment.id,
      magnitudeNm: stripNegativeZero(moment.magnitudeNm),
    })),
    distributedLoads: distributedLoads.map((load) => ({
      id: load.id,
      x1: load.x1,
      x2: load.x2,
      w1: load.w1,
      w2: load.w2,
      unit: load.unit,
      angleDeg: load.angleDeg,
    })),
  };
}

/** UTF-8 byte length of the canonical snapshot's JSON (what gets stored). */
export function workspaceSnapshotBytes(snapshot: MechLabWorkspaceSnapshot): number {
  return new TextEncoder().encode(JSON.stringify(serializeWorkspaceSnapshot(snapshot))).length;
}

function strictForce(raw: unknown): ForceInput | null {
  if (!isRecord(raw) || !isStrictId(raw.id) || !isForceUnit(raw.unit)) return null;
  if (
    !isFiniteNumber(raw.magnitude) ||
    !isFiniteNumber(raw.angleDeg) ||
    !isFiniteNumber(raw.x) ||
    !isFiniteNumber(raw.y)
  ) {
    return null;
  }
  const spec: ForceSpec = {
    magnitude: stripNegativeZero(raw.magnitude),
    unit: raw.unit,
    angleDeg: stripNegativeZero(raw.angleDeg),
    x: stripNegativeZero(raw.x),
    y: stripNegativeZero(raw.y),
  };
  if (Object.keys(validateForceInput(spec)).length > 0) return null;
  return {
    id: raw.id,
    magnitude: spec.magnitude,
    unit: spec.unit,
    angleDeg: normalizeDegrees(spec.angleDeg),
    x: spec.x,
    y: spec.y,
  };
}

function strictSupport(raw: unknown): SupportInput | null {
  if (!isRecord(raw) || !isStrictId(raw.id) || !isSupportType(raw.type)) return null;
  if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) return null;
  const surfaceAngleDeg =
    typeof raw.surfaceAngleDeg === "number"
      ? raw.surfaceAngleDeg
      : raw.type === "roller"
        ? Number.NaN
        : 0;
  const spec: SupportSpec = {
    type: raw.type,
    x: stripNegativeZero(raw.x),
    y: stripNegativeZero(raw.y),
    surfaceAngleDeg: stripNegativeZero(surfaceAngleDeg),
  };
  if (Object.keys(validateSupportInput(spec)).length > 0) return null;
  return {
    id: raw.id,
    type: spec.type,
    x: spec.x,
    y: spec.y,
    surfaceAngleDeg:
      spec.type === "roller" ? normalizeDegrees(spec.surfaceAngleDeg) : 0,
  };
}

function strictMoment(raw: unknown): AppliedMoment | null {
  if (!isRecord(raw) || !isStrictId(raw.id) || !isFiniteNumber(raw.magnitudeNm)) {
    return null;
  }
  const spec: AppliedMomentSpec = {
    magnitudeNm: stripNegativeZero(raw.magnitudeNm),
  };
  if (validateMomentInput(spec) !== null) return null;
  return { id: raw.id, magnitudeNm: spec.magnitudeNm };
}

function strictDistributedLoad(raw: unknown): DistributedLoadInput | null {
  if (!isRecord(raw) || !isStrictId(raw.id) || !isDistributedLoadUnit(raw.unit)) {
    return null;
  }
  if (
    !isFiniteNumber(raw.x1) ||
    !isFiniteNumber(raw.x2) ||
    !isFiniteNumber(raw.w1) ||
    !isFiniteNumber(raw.w2) ||
    !isFiniteNumber(raw.angleDeg)
  ) {
    return null;
  }
  const spec: DistributedLoadSpec = {
    x1: stripNegativeZero(raw.x1),
    x2: stripNegativeZero(raw.x2),
    w1: stripNegativeZero(raw.w1),
    w2: stripNegativeZero(raw.w2),
    unit: raw.unit,
    angleDeg: stripNegativeZero(raw.angleDeg),
  };
  if (Object.keys(validateDistributedLoadInput(spec)).length > 0) return null;
  return {
    id: raw.id,
    x1: spec.x1,
    x2: spec.x2,
    w1: spec.w1,
    w2: spec.w2,
    unit: spec.unit,
    angleDeg: normalizeDegrees(spec.angleDeg),
  };
}

function collectStrict<T extends { id: string }>(
  raw: unknown,
  parse: (item: unknown) => T | null,
  cap: number | null,
): T[] | null {
  if (!Array.isArray(raw)) return null;
  if (cap !== null && raw.length > cap) return null;
  const items: T[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const parsed = parse(item);
    if (!parsed || seen.has(parsed.id)) return null;
    seen.add(parsed.id);
    items.push(parsed);
  }
  return items;
}

/**
 * Tolerant normalisation for stored snapshots: repairs ids, normalises angles,
 * drops invalid entries and enforces the existing count caps. Returns null for
 * anything that is not a version-1 snapshot object.
 */
export function sanitizeWorkspaceSnapshot(raw: unknown): MechLabWorkspaceSnapshot | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== SNAPSHOT_VERSION) return null;

  const forces = sanitizeStoredForces(raw.forces);
  const supports = sanitizeStoredSupports(raw.supports);
  const moments = sanitizeStoredMoments(raw.moments);
  const distributedLoads = sanitizeStoredDistributedLoads(raw.distributedLoads);
  if (!forces || !supports || !moments || !distributedLoads) return null;

  return serializeWorkspaceSnapshot({ forces, supports, moments, distributedLoads });
}

/**
 * Strict shape validation without the persisted-size limit: exact version, all
 * four arrays, every entry valid with non-empty unique ids, count caps enforced.
 * Unknown fields are dropped.
 */
function parseStrictWorkspaceSnapshot(raw: unknown): MechLabWorkspaceSnapshot | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== SNAPSHOT_VERSION) return null;

  // Forces have no count cap in the existing validators; the byte limit bounds them.
  const forces = collectStrict(raw.forces, strictForce, null);
  if (!forces) return null;
  const supports = collectStrict(raw.supports, strictSupport, MAX_SUPPORTS);
  if (!supports) return null;
  const moments = collectStrict(raw.moments, strictMoment, MAX_APPLIED_MOMENTS);
  if (!moments) return null;
  const distributedLoads = collectStrict(
    raw.distributedLoads,
    strictDistributedLoad,
    MAX_DISTRIBUTED_LOADS,
  );
  if (!distributedLoads) return null;

  return {
    version: SNAPSHOT_VERSION,
    forces,
    supports,
    moments,
    distributedLoads,
  };
}

/**
 * Strict validation for imported snapshots: exact version, all four arrays,
 * every entry valid with non-empty unique ids, count caps enforced and the
 * serialized JSON within the byte limit. Unknown fields are dropped.
 */
export function validateWorkspaceSnapshot(
  raw: unknown,
): { ok: true; snapshot: MechLabWorkspaceSnapshot } | { ok: false } {
  const snapshot = parseStrictWorkspaceSnapshot(raw);
  if (!snapshot) return { ok: false };
  if (workspaceSnapshotBytes(snapshot) > MAX_WORKSPACE_SNAPSHOT_BYTES) return { ok: false };
  return { ok: true, snapshot };
}

/**
 * Canonical copy of a previously captured workspace snapshot for in-session
 * Undo/restore. Preserves ids and order, accepts empty snapshots and rejects
 * malformed input. The 64 KB save limit is enforced on save, not on restore.
 */
export function restoreWorkspaceSnapshot(raw: unknown): MechLabWorkspaceSnapshot | null {
  const snapshot = parseStrictWorkspaceSnapshot(raw);
  if (!snapshot) return null;
  return serializeWorkspaceSnapshot(snapshot);
}

/** Deep equality of canonical snapshots: order-sensitive, ids included. */
export function areWorkspaceSnapshotsEqual(
  a: MechLabWorkspaceSnapshot,
  b: MechLabWorkspaceSnapshot,
): boolean {
  if (a === b) return true;
  if (a.version !== b.version) return false;

  if (a.forces.length !== b.forces.length) return false;
  for (let i = 0; i < a.forces.length; i += 1) {
    const left = a.forces[i];
    const right = b.forces[i];
    if (
      left.id !== right.id ||
      left.magnitude !== right.magnitude ||
      left.unit !== right.unit ||
      left.angleDeg !== right.angleDeg ||
      left.x !== right.x ||
      left.y !== right.y
    ) {
      return false;
    }
  }

  if (a.supports.length !== b.supports.length) return false;
  for (let i = 0; i < a.supports.length; i += 1) {
    const left = a.supports[i];
    const right = b.supports[i];
    if (
      left.id !== right.id ||
      left.type !== right.type ||
      left.x !== right.x ||
      left.y !== right.y ||
      left.surfaceAngleDeg !== right.surfaceAngleDeg
    ) {
      return false;
    }
  }

  if (a.moments.length !== b.moments.length) return false;
  for (let i = 0; i < a.moments.length; i += 1) {
    const left = a.moments[i];
    const right = b.moments[i];
    if (left.id !== right.id || left.magnitudeNm !== right.magnitudeNm) return false;
  }

  if (a.distributedLoads.length !== b.distributedLoads.length) return false;
  for (let i = 0; i < a.distributedLoads.length; i += 1) {
    const left = a.distributedLoads[i];
    const right = b.distributedLoads[i];
    if (
      left.id !== right.id ||
      left.x1 !== right.x1 ||
      left.x2 !== right.x2 ||
      left.w1 !== right.w1 ||
      left.w2 !== right.w2 ||
      left.unit !== right.unit ||
      left.angleDeg !== right.angleDeg
    ) {
      return false;
    }
  }

  return true;
}
