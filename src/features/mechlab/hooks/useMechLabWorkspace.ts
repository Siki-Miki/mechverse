import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeEquilibrium,
  validateMomentInput,
  MAX_SUPPORTS,
  type AppliedMoment,
  type AppliedMomentSpec,
  type EquilibriumResult,
  type SupportInput,
  type SupportSpec,
} from "../engine/equilibrium";
import {
  analyzeDistributedLoads,
  validateDistributedLoadInput,
  MAX_DISTRIBUTED_LOADS,
  type DistributedLoadInput,
  type DistributedLoadSpec,
} from "../engine/distributedLoads";
import {
  analyzeForceSystem,
  normalizeDegrees,
  type ForceInput,
  type ForceSpec,
  type StaticsResult,
} from "../engine/statics";
import {
  MAX_APPLIED_MOMENTS,
  makeDistributedLoadId,
  makeForceId,
  makeMomentId,
  makeSupportId,
  sanitizeStoredDistributedLoads,
  sanitizeStoredForces,
  sanitizeStoredMoments,
  sanitizeStoredSupports,
  sanitizeWorkspaceSnapshot,
  restoreWorkspaceSnapshot,
  type MechLabWorkspaceSnapshot,
} from "../lib/workspaceSnapshot";
import { getEquilibriumPreset } from "../model/equilibriumPresets";
import { DEFAULT_PRESET_ID, getPreset } from "../model/presets";

export const WORKSPACE_STORAGE_KEY = "mechverse.mechlab.forces.v1";
export const SUPPORTS_STORAGE_KEY = "mechverse.mechlab.supports.v1";
export const MOMENTS_STORAGE_KEY = "mechverse.mechlab.moments.v1";
export const DISTRIBUTED_STORAGE_KEY = "mechverse.mechlab.distributedLoads.v1";

export {
  MAX_APPLIED_MOMENTS,
  sanitizeStoredDistributedLoads,
  sanitizeStoredForces,
  sanitizeStoredMoments,
  sanitizeStoredSupports,
};

export type ForcePatch = Partial<Pick<ForceSpec, "magnitude" | "angleDeg" | "x" | "y">>;
export type SupportPatch = Partial<Pick<SupportSpec, "x" | "y">>;

function forcesFromSpecs(specs: readonly ForceSpec[]): ForceInput[] {
  return specs.map((spec) => ({ id: makeForceId(), ...spec }));
}

function supportsFromSpecs(specs: readonly SupportSpec[]): SupportInput[] {
  return specs.map((spec) => ({ id: makeSupportId(), ...spec }));
}

function momentsFromSpecs(specs: readonly AppliedMomentSpec[]): AppliedMoment[] {
  return specs.map((spec) => ({ id: makeMomentId(), ...spec }));
}

interface InitialWorkspace {
  forces: ForceInput[];
  supports: SupportInput[];
  moments: AppliedMoment[];
  distributedLoads: DistributedLoadInput[];
}

function defaultWorkspace(): InitialWorkspace {
  // A fresh workspace preserves the original MechLab default force example.
  // Supports, moments and distributed loads default to empty so the user can
  // add them or load an equilibrium example.
  return {
    forces: forcesFromSpecs(getPreset(DEFAULT_PRESET_ID)?.forces ?? []),
    supports: [],
    moments: [],
    distributedLoads: [],
  };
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

/**
 * Resolves the initial workspace:
 * - `undefined`: restore the standalone workspace from the scratch keys;
 * - `null`: fresh default workspace, ignoring the scratch keys;
 * - snapshot: normalize and load it, falling back to the fresh default when
 *   the snapshot is unusable.
 */
function loadInitialWorkspace(
  initialSnapshot?: MechLabWorkspaceSnapshot | null,
): InitialWorkspace {
  if (initialSnapshot !== undefined) {
    const snapshot =
      initialSnapshot === null ? null : sanitizeWorkspaceSnapshot(initialSnapshot);
    if (!snapshot) return defaultWorkspace();
    return {
      forces: snapshot.forces,
      supports: snapshot.supports,
      moments: snapshot.moments,
      distributedLoads: snapshot.distributedLoads,
    };
  }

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

  // Existing force-only workspaces are preserved; missing payloads fall back
  // to the default example / empty lists.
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
  /** Replace the workspace content with a captured snapshot (Undo). */
  restoreSnapshot: (snapshot: MechLabWorkspaceSnapshot) => boolean;
}

export function useMechLabWorkspace(
  initialSnapshot?: MechLabWorkspaceSnapshot | null,
): MechLabWorkspaceState {
  const [initial] = useState(() => loadInitialWorkspace(initialSnapshot));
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

  // Shared bulk replacement: clear transient selection/editing state and refit
  // whenever the whole workspace content is swapped (clear, example, restore).
  const applyWorkspace = useCallback(
    (next: InitialWorkspace) => {
      editSnapshotRef.current = null;
      supportSnapshotRef.current = null;
      distributedSnapshotRef.current = null;
      setForces(next.forces);
      setSupports(next.supports);
      setMoments(next.moments);
      setDistributedLoads(next.distributedLoads);
      setSelectedId(null);
      setSelectedSupportId(null);
      setSelectedDistributedId(null);
      setEditingId(null);
      setEditingSupportId(null);
      setEditingDistributedId(null);
      requestFit();
    },
    [requestFit],
  );

  const clearAll = useCallback(() => {
    applyWorkspace({ forces: [], supports: [], moments: [], distributedLoads: [] });
  }, [applyWorkspace]);

  const loadPreset = useCallback(
    (presetId: string): LoadedPreset | null => {
      const equilibriumPreset = getEquilibriumPreset(presetId);
      const forcePreset = equilibriumPreset ? undefined : getPreset(presetId);
      if (!equilibriumPreset && !forcePreset) return null;

      if (equilibriumPreset) {
        applyWorkspace({
          forces: forcesFromSpecs(equilibriumPreset.forces),
          supports: supportsFromSpecs(equilibriumPreset.supports),
          moments: momentsFromSpecs(equilibriumPreset.moments),
          distributedLoads: [],
        });
        return { id: equilibriumPreset.id, name: equilibriumPreset.name, kind: "equilibrium" };
      }

      if (forcePreset) {
        // Force-only examples reproduce the original MechLab behaviour and
        // therefore clear supports and applied moments.
        applyWorkspace({
          forces: forcesFromSpecs(forcePreset.forces),
          supports: [],
          moments: [],
          distributedLoads: [],
        });
        return { id: forcePreset.id, name: forcePreset.name, kind: "force" };
      }

      return null;
    },
    [applyWorkspace],
  );

  const restoreSnapshot = useCallback(
    (snapshot: MechLabWorkspaceSnapshot): boolean => {
      const restored = restoreWorkspaceSnapshot(snapshot);
      if (!restored) return false;
      applyWorkspace({
        forces: restored.forces,
        supports: restored.supports,
        moments: restored.moments,
        distributedLoads: restored.distributedLoads,
      });
      return true;
    },
    [applyWorkspace],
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
    restoreSnapshot,
  };
}
