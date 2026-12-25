import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeEquilibrium,
  validateMomentInput,
  validateSupportInput,
  MAX_SUPPORTS,
  type AppliedMoment,
  type AppliedMomentSpec,
  type EquilibriumResult,
  type SupportInput,
  type SupportSpec,
  type SupportType,
} from "../engine/equilibrium";
import {
  analyzeDistributedLoads,
  validateDistributedLoadInput,
  MAX_DISTRIBUTED_LOADS,
  type DistributedLoadInput,
  type DistributedLoadSpec,
  type DistributedLoadUnit,
} from "../engine/distributedLoads";
import {
  analyzeForceSystem,
  normalizeDegrees,
  validateForceInput,
  type ForceInput,
  type ForceSpec,
  type ForceUnit,
  type StaticsResult,
} from "../engine/statics";
import { getEquilibriumPreset } from "../model/equilibriumPresets";
import { DEFAULT_PRESET_ID, getPreset } from "../model/presets";

export const WORKSPACE_STORAGE_KEY = "mechverse.mechlab.forces.v1";
export const SUPPORTS_STORAGE_KEY = "mechverse.mechlab.supports.v1";
export const MOMENTS_STORAGE_KEY = "mechverse.mechlab.moments.v1";
export const DISTRIBUTED_STORAGE_KEY = "mechverse.mechlab.distributedLoads.v1";
export const MAX_APPLIED_MOMENTS = 24;

export type ForcePatch = Partial<Pick<ForceSpec, "magnitude" | "angleDeg" | "x" | "y">>;
export type SupportPatch = Partial<Pick<SupportSpec, "x" | "y">>;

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

function forcesFromSpecs(specs: readonly ForceSpec[]): ForceInput[] {
  return specs.map((spec) => ({ id: makeForceId(), ...spec }));
}

function supportsFromSpecs(specs: readonly SupportSpec[]): SupportInput[] {
  return specs.map((spec) => ({ id: makeSupportId(), ...spec }));
}

function momentsFromSpecs(specs: readonly AppliedMomentSpec[]): AppliedMoment[] {
  return specs.map((spec) => ({ id: makeMomentId(), ...spec }));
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

interface InitialWorkspace {
  forces: ForceInput[];
  supports: SupportInput[];
  moments: AppliedMoment[];
  distributedLoads: DistributedLoadInput[];
}

function readStoredJson(key: string): { present: boolean; value: unknown } {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { present: false, value: null };
    return { present: true, value: JSON.parse(raw) as unknown };
  } catch {
    // Corrupt JSON or unavailable storage: treat as absent.
    return { present: false, value: null };
  }
}

function loadInitialWorkspace(): InitialWorkspace {
  const storedForces = readStoredJson(WORKSPACE_STORAGE_KEY);
  const storedSupports = readStoredJson(SUPPORTS_STORAGE_KEY);
  const storedMoments = readStoredJson(MOMENTS_STORAGE_KEY);
  const storedDistributed = readStoredJson(DISTRIBUTED_STORAGE_KEY);

  const forces = storedForces.present ? sanitizeStoredForces(storedForces.value) : null;
  const supports = storedSupports.present ? sanitizeStoredSupports(storedSupports.value) : null;
  const moments = storedMoments.present ? sanitizeStoredMoments(storedMoments.value) : null;
  const distributedLoads = storedDistributed.present
    ? sanitizeStoredDistributedLoads(storedDistributed.value)
    : null;

  // A fresh workspace preserves the original MechLab default force example.
  // Existing force-only workspaces are preserved; supports, moments and
  // distributed loads default to empty so the user can add them or load an
  // equilibrium example.
  return {
    forces: forces ?? forcesFromSpecs(getPreset(DEFAULT_PRESET_ID)?.forces ?? []),
    supports: supports ?? [],
    moments: moments ?? [],
    distributedLoads: distributedLoads ?? [],
  };
}

export interface LoadedPreset {
  id: string;
  name: string;
  kind: "equilibrium" | "force";
}

export interface MechLabWorkspaceState {
  forces: ForceInput[];
  supports: SupportInput[];
  moments: AppliedMoment[];
  distributedLoads: DistributedLoadInput[];
  selectedId: string | null;
  selectedSupportId: string | null;
  selectedDistributedId: string | null;
  editingId: string | null;
  editingSupportId: string | null;
  editingDistributedId: string | null;
  analysis: StaticsResult;
  equilibrium: EquilibriumResult;
  /** Increments whenever the canvas should refit (structural changes, form edits). */
  fitSignal: number;
  addForce: (spec: ForceSpec) => void;
  liveUpdateForce: (id: string, spec: ForceSpec) => void;
  dragUpdateForce: (id: string, patch: ForcePatch) => void;
  deleteForce: (id: string) => void;
  selectForce: (id: string | null) => void;
  startEdit: (id: string) => void;
  finishEdit: () => void;
  cancelEdit: () => void;
  addSupport: (spec: SupportSpec) => void;
  liveUpdateSupport: (id: string, spec: SupportSpec) => void;
  dragUpdateSupport: (id: string, patch: SupportPatch) => void;
  deleteSupport: (id: string) => void;
  selectSupport: (id: string | null) => void;
  startSupportEdit: (id: string) => void;
  finishSupportEdit: () => void;
  cancelSupportEdit: () => void;
  addMoment: (spec: AppliedMomentSpec) => void;
  deleteMoment: (id: string) => void;
  addDistributedLoad: (spec: DistributedLoadSpec) => void;
  liveUpdateDistributedLoad: (id: string, spec: DistributedLoadSpec) => void;
  deleteDistributedLoad: (id: string) => void;
  selectDistributedLoad: (id: string | null) => void;
  startDistributedEdit: (id: string) => void;
  finishDistributedEdit: () => void;
  cancelDistributedEdit: () => void;
  clearAll: () => void;
  loadPreset: (presetId: string) => LoadedPreset | null;
}

export function useMechLabWorkspace(): MechLabWorkspaceState {
  const [initial] = useState(loadInitialWorkspace);
  const [forces, setForces] = useState<ForceInput[]>(initial.forces);
  const [supports, setSupports] = useState<SupportInput[]>(initial.supports);
  const [moments, setMoments] = useState<AppliedMoment[]>(initial.moments);
  const [distributedLoads, setDistributedLoads] = useState<DistributedLoadInput[]>(
    initial.distributedLoads,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSupportId, setSelectedSupportId] = useState<string | null>(null);
  const [selectedDistributedId, setSelectedDistributedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSupportId, setEditingSupportId] = useState<string | null>(null);
  const [editingDistributedId, setEditingDistributedId] = useState<string | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const editSnapshotRef = useRef<ForceInput | null>(null);
  const supportSnapshotRef = useRef<SupportInput | null>(null);
  const distributedSnapshotRef = useRef<DistributedLoadInput | null>(null);

  const distributed = useMemo(
    () => analyzeDistributedLoads(distributedLoads),
    [distributedLoads],
  );
  const analysis = useMemo(
    () => analyzeForceSystem(forces, distributed.loads),
    [forces, distributed],
  );
  const equilibrium = useMemo(
    () => analyzeEquilibrium({ supports, forces, moments, distributedLoads }),
    [supports, forces, moments, distributedLoads],
  );

  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(forces));
    } catch {
      // Storage may be full or blocked; the workspace still works in memory.
    }
  }, [forces]);

  useEffect(() => {
    try {
      localStorage.setItem(SUPPORTS_STORAGE_KEY, JSON.stringify(supports));
    } catch {
      // Storage may be full or blocked; the workspace still works in memory.
    }
  }, [supports]);

  useEffect(() => {
    try {
      localStorage.setItem(MOMENTS_STORAGE_KEY, JSON.stringify(moments));
    } catch {
      // Storage may be full or blocked; the workspace still works in memory.
    }
  }, [moments]);

  useEffect(() => {
    try {
      localStorage.setItem(DISTRIBUTED_STORAGE_KEY, JSON.stringify(distributedLoads));
    } catch {
      // Storage may be full or blocked; the workspace still works in memory.
    }
  }, [distributedLoads]);

  const requestFit = useCallback(() => setFitSignal((value) => value + 1), []);

  const endEdit = useCallback(() => {
    editSnapshotRef.current = null;
    setEditingId(null);
  }, []);

  const endSupportEdit = useCallback(() => {
    supportSnapshotRef.current = null;
    setEditingSupportId(null);
  }, []);

  const endDistributedEdit = useCallback(() => {
    distributedSnapshotRef.current = null;
    setEditingDistributedId(null);
  }, []);

  const addForce = useCallback(
    (spec: ForceSpec) => {
      const id = makeForceId();
      setForces((previous) => [...previous, { id, ...spec }]);
      setSelectedId(id);
      setSelectedSupportId(null);
      supportSnapshotRef.current = null;
      setEditingSupportId(null);
      setSelectedDistributedId(null);
      distributedSnapshotRef.current = null;
      setEditingDistributedId(null);
      requestFit();
    },
    [requestFit],
  );

  const liveUpdateForce = useCallback(
    (id: string, spec: ForceSpec) => {
      setForces((previous) =>
        previous.map((force) =>
          force.id === id
            ? { ...force, ...spec, angleDeg: normalizeDegrees(spec.angleDeg) }
            : force,
        ),
      );
      requestFit();
    },
    [requestFit],
  );

  const dragUpdateForce = useCallback((id: string, patch: ForcePatch) => {
    // No refit: the view must stay fixed while a handle is being dragged.
    setForces((previous) =>
      previous.map((force) => (force.id === id ? { ...force, ...patch } : force)),
    );
  }, []);

  const deleteForce = useCallback(
    (id: string) => {
      setForces((previous) => previous.filter((force) => force.id !== id));
      if (selectedId === id) setSelectedId(null);
      if (editingId === id) {
        editSnapshotRef.current = null;
        setEditingId(null);
      }
      requestFit();
    },
    [editingId, requestFit, selectedId],
  );

  const selectForce = useCallback(
    (id: string | null) => {
      setSelectedSupportId(null);
      setEditingSupportId(null);
      supportSnapshotRef.current = null;
      setSelectedDistributedId(null);
      setEditingDistributedId(null);
      distributedSnapshotRef.current = null;
      setSelectedId(id);
      setEditingId((current) => {
        if (current === null) return null;
        // Selecting the force that is already being edited keeps edit mode.
        if (id === current) return current;
        if (id !== null) {
          const next = forces.find((force) => force.id === id);
          if (next) {
            editSnapshotRef.current = { ...next };
            return id;
          }
        }
        // Deselecting ends edit mode; live changes are kept.
        editSnapshotRef.current = null;
        return null;
      });
    },
    [forces],
  );

  const startEdit = useCallback(
    (id: string) => {
      const target = forces.find((force) => force.id === id);
      if (!target) return;
      editSnapshotRef.current = { ...target };
      setEditingId(id);
      setSelectedId(id);
      setSelectedSupportId(null);
      setEditingSupportId(null);
      supportSnapshotRef.current = null;
      setSelectedDistributedId(null);
      setEditingDistributedId(null);
      distributedSnapshotRef.current = null;
    },
    [forces],
  );

  const finishEdit = useCallback(() => {
    endEdit();
  }, [endEdit]);

  const cancelEdit = useCallback(() => {
    const snapshot = editSnapshotRef.current;
    if (snapshot) {
      setForces((previous) =>
        previous.map((force) => (force.id === snapshot.id ? snapshot : force)),
      );
      requestFit();
    }
    endEdit();
  }, [endEdit, requestFit]);

  const addSupport = useCallback(
    (spec: SupportSpec) => {
      if (supports.length >= MAX_SUPPORTS) return;
      const id = makeSupportId();
      setSupports((previous) => [...previous, { id, ...spec }]);
      setSelectedSupportId(id);
      setSelectedId(null);
      setEditingId(null);
      editSnapshotRef.current = null;
      setSelectedDistributedId(null);
      setEditingDistributedId(null);
      distributedSnapshotRef.current = null;
      requestFit();
    },
    [requestFit, supports.length],
  );

  const liveUpdateSupport = useCallback(
    (id: string, spec: SupportSpec) => {
      setSupports((previous) =>
        previous.map((support) =>
          support.id === id
            ? {
                ...support,
                ...spec,
                surfaceAngleDeg:
                  spec.type === "roller" ? normalizeDegrees(spec.surfaceAngleDeg) : 0,
              }
            : support,
        ),
      );
      requestFit();
    },
    [requestFit],
  );

  const dragUpdateSupport = useCallback((id: string, patch: SupportPatch) => {
    // No refit: the view must stay fixed while a support is being dragged.
    setSupports((previous) =>
      previous.map((support) => (support.id === id ? { ...support, ...patch } : support)),
    );
  }, []);

  const deleteSupport = useCallback(
    (id: string) => {
      setSupports((previous) => previous.filter((support) => support.id !== id));
      if (selectedSupportId === id) setSelectedSupportId(null);
      if (editingSupportId === id) {
        supportSnapshotRef.current = null;
        setEditingSupportId(null);
      }
      requestFit();
    },
    [editingSupportId, requestFit, selectedSupportId],
  );

  const selectSupport = useCallback(
    (id: string | null) => {
      setSelectedId(null);
      setEditingId(null);
      editSnapshotRef.current = null;
      setSelectedDistributedId(null);
      setEditingDistributedId(null);
      distributedSnapshotRef.current = null;
      setSelectedSupportId(id);
      setEditingSupportId((current) => {
        if (current === null) return null;
        if (id === current) return current;
        if (id !== null) {
          const next = supports.find((support) => support.id === id);
          if (next) {
            supportSnapshotRef.current = { ...next };
            return id;
          }
        }
        supportSnapshotRef.current = null;
        return null;
      });
    },
    [supports],
  );

  const startSupportEdit = useCallback(
    (id: string) => {
      const target = supports.find((support) => support.id === id);
      if (!target) return;
      supportSnapshotRef.current = { ...target };
      setEditingSupportId(id);
      setSelectedSupportId(id);
      setSelectedId(null);
      setEditingId(null);
      editSnapshotRef.current = null;
      setSelectedDistributedId(null);
      setEditingDistributedId(null);
      distributedSnapshotRef.current = null;
    },
    [supports],
  );

  const finishSupportEdit = useCallback(() => {
    endSupportEdit();
  }, [endSupportEdit]);

  const cancelSupportEdit = useCallback(() => {
    const snapshot = supportSnapshotRef.current;
    if (snapshot) {
      setSupports((previous) =>
        previous.map((support) => (support.id === snapshot.id ? snapshot : support)),
      );
      requestFit();
    }
    endSupportEdit();
  }, [endSupportEdit, requestFit]);

  const addMoment = useCallback((spec: AppliedMomentSpec) => {
    if (validateMomentInput(spec) !== null) return;
    setMoments((previous) =>
      previous.length >= MAX_APPLIED_MOMENTS
        ? previous
        : [...previous, { id: makeMomentId(), magnitudeNm: spec.magnitudeNm }],
    );
  }, []);

  const deleteMoment = useCallback((id: string) => {
    setMoments((previous) => previous.filter((moment) => moment.id !== id));
  }, []);

  const addDistributedLoad = useCallback(
    (spec: DistributedLoadSpec) => {
      if (distributedLoads.length >= MAX_DISTRIBUTED_LOADS) return;
      if (Object.keys(validateDistributedLoadInput(spec)).length > 0) return;
      const id = makeDistributedLoadId();
      setDistributedLoads((previous) => [
        ...previous,
        { id, ...spec, angleDeg: normalizeDegrees(spec.angleDeg) },
      ]);
      setSelectedDistributedId(id);
      setSelectedId(null);
      setEditingId(null);
      editSnapshotRef.current = null;
      setSelectedSupportId(null);
      setEditingSupportId(null);
      supportSnapshotRef.current = null;
      setEditingDistributedId(null);
      distributedSnapshotRef.current = null;
      requestFit();
    },
    [distributedLoads.length, requestFit],
  );

  const liveUpdateDistributedLoad = useCallback(
    (id: string, spec: DistributedLoadSpec) => {
      if (Object.keys(validateDistributedLoadInput(spec)).length > 0) return;
      setDistributedLoads((previous) =>
        previous.map((load) =>
          load.id === id
            ? { ...load, ...spec, angleDeg: normalizeDegrees(spec.angleDeg) }
            : load,
        ),
      );
      requestFit();
    },
    [requestFit],
  );

  const deleteDistributedLoad = useCallback(
    (id: string) => {
      setDistributedLoads((previous) => previous.filter((load) => load.id !== id));
      if (selectedDistributedId === id) setSelectedDistributedId(null);
      if (editingDistributedId === id) {
        distributedSnapshotRef.current = null;
        setEditingDistributedId(null);
      }
      requestFit();
    },
    [editingDistributedId, requestFit, selectedDistributedId],
  );

  const selectDistributedLoad = useCallback(
    (id: string | null) => {
      setSelectedId(null);
      setEditingId(null);
      editSnapshotRef.current = null;
      setSelectedSupportId(null);
      setEditingSupportId(null);
      supportSnapshotRef.current = null;
      setSelectedDistributedId(id);
      setEditingDistributedId((current) => {
        if (current === null) return null;
        if (id === current) return current;
        if (id !== null) {
          const next = distributedLoads.find((load) => load.id === id);
          if (next) {
            distributedSnapshotRef.current = { ...next };
            return id;
          }
        }
        distributedSnapshotRef.current = null;
        return null;
      });
    },
    [distributedLoads],
  );

  const startDistributedEdit = useCallback(
    (id: string) => {
      const target = distributedLoads.find((load) => load.id === id);
      if (!target) return;
      distributedSnapshotRef.current = { ...target };
      setEditingDistributedId(id);
      setSelectedDistributedId(id);
      setSelectedId(null);
      setEditingId(null);
      editSnapshotRef.current = null;
      setSelectedSupportId(null);
      setEditingSupportId(null);
      supportSnapshotRef.current = null;
    },
    [distributedLoads],
  );

  const finishDistributedEdit = useCallback(() => {
    endDistributedEdit();
  }, [endDistributedEdit]);

  const cancelDistributedEdit = useCallback(() => {
    const snapshot = distributedSnapshotRef.current;
    if (snapshot) {
      setDistributedLoads((previous) =>
        previous.map((load) => (load.id === snapshot.id ? snapshot : load)),
      );
      requestFit();
    }
    endDistributedEdit();
  }, [endDistributedEdit, requestFit]);

  const clearAll = useCallback(() => {
    editSnapshotRef.current = null;
    supportSnapshotRef.current = null;
    distributedSnapshotRef.current = null;
    setForces([]);
    setSupports([]);
    setMoments([]);
    setDistributedLoads([]);
    setSelectedId(null);
    setSelectedSupportId(null);
    setSelectedDistributedId(null);
    setEditingId(null);
    setEditingSupportId(null);
    setEditingDistributedId(null);
    requestFit();
  }, [requestFit]);

  const loadPreset = useCallback(
    (presetId: string): LoadedPreset | null => {
      const equilibriumPreset = getEquilibriumPreset(presetId);
      const forcePreset = equilibriumPreset ? undefined : getPreset(presetId);
      if (!equilibriumPreset && !forcePreset) return null;

      editSnapshotRef.current = null;
      supportSnapshotRef.current = null;
      distributedSnapshotRef.current = null;
      setSelectedId(null);
      setSelectedSupportId(null);
      setSelectedDistributedId(null);
      setEditingId(null);
      setEditingSupportId(null);
      setEditingDistributedId(null);

      if (equilibriumPreset) {
        setForces(forcesFromSpecs(equilibriumPreset.forces));
        setSupports(supportsFromSpecs(equilibriumPreset.supports));
        setMoments(momentsFromSpecs(equilibriumPreset.moments));
        setDistributedLoads([]);
        requestFit();
        return { id: equilibriumPreset.id, name: equilibriumPreset.name, kind: "equilibrium" };
      }

      if (forcePreset) {
        // Force-only examples reproduce the original MechLab behaviour and
        // therefore clear supports and applied moments.
        setForces(forcesFromSpecs(forcePreset.forces));
        setSupports([]);
        setMoments([]);
        setDistributedLoads([]);
        requestFit();
        return { id: forcePreset.id, name: forcePreset.name, kind: "force" };
      }

      return null;
    },
    [requestFit],
  );

  return {
    forces,
    supports,
    moments,
    distributedLoads,
    selectedId,
    selectedSupportId,
    selectedDistributedId,
    editingId,
    editingSupportId,
    editingDistributedId,
    analysis,
    equilibrium,
    fitSignal,
    addForce,
    liveUpdateForce,
    dragUpdateForce,
    deleteForce,
    selectForce,
    startEdit,
    finishEdit,
    cancelEdit,
    addSupport,
    liveUpdateSupport,
    dragUpdateSupport,
    deleteSupport,
    selectSupport,
    startSupportEdit,
    finishSupportEdit,
    cancelSupportEdit,
    addMoment,
    deleteMoment,
    addDistributedLoad,
    liveUpdateDistributedLoad,
    deleteDistributedLoad,
    selectDistributedLoad,
    startDistributedEdit,
    finishDistributedEdit,
    cancelDistributedEdit,
    clearAll,
    loadPreset,
  };
}
