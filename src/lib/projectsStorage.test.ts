import { describe, expect, it } from "vitest";
import {
  MAX_IMPORT_BYTES,
  MAX_PROJECTS,
  PROJECTS_BACKUP_KEY,
  PROJECTS_RECOVERY_KEY,
  PROJECTS_STORAGE_KEY,
  PROJECT_STATUSES,
  buildProjectsExport,
  clearBackup,
  clearRecovery,
  formatBytes,
  loadBackup,
  loadProjects,
  loadRecovery,
  mergeDirtyWorkspaceIntoRecovery,
  parseImportedProjects,
  persistRecovery,
  projectStorageBytes,
  saveBackup,
  saveProjects,
  saveRecovery,
  updateRecoveryProjectWorkspace,
  validateImportedProjects,
  type KeyValueStorage,
  type Project,
  type ProjectRecovery,
} from "./projectsStorage";
import type { MechLabWorkspaceSnapshot } from "../features/mechlab/lib/workspaceSnapshot";

function makeSnapshot(
  overrides: Partial<MechLabWorkspaceSnapshot> = {},
): MechLabWorkspaceSnapshot {
  return {
    version: 1,
    forces: [{ id: "f1", magnitude: 12, unit: "kN", angleDeg: 270, x: 2, y: 0 }],
    supports: [{ id: "s1", type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 }],
    moments: [{ id: "m1", magnitudeNm: 4000 }],
    distributedLoads: [
      { id: "d1", x1: 0, x2: 6, w1: 4, w2: 4, unit: "kN/m", angleDeg: 270 },
    ],
    ...overrides,
  };
}

function oversizedSnapshot(): MechLabWorkspaceSnapshot {
  const longId = "f".repeat(80);
  return makeSnapshot({
    forces: Array.from({ length: 600 }, (_, index) => ({
      id: `${longId}${String(index).padStart(4, "0")}`,
      magnitude: 1,
      unit: "kN" as const,
      angleDeg: 0,
      x: index,
      y: 0,
    })),
  });
}

function memoryStorage(options: { failGet?: boolean; failSet?: boolean } = {}) {
  const data = new Map<string, string>();
  const storage: KeyValueStorage & { data: Map<string, string> } = {
    data,
    getItem(key) {
      if (options.failGet) throw new Error("storage blocked");
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key, value) {
      if (options.failSet) throw new Error("quota exceeded");
      data.set(key, value);
    },
  };
  return storage;
}

function removableMemoryStorage() {
  const data = new Map<string, string>();
  const storage = {
    data,
    failSet: false,
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      if (storage.failSet) throw new Error("quota exceeded");
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
  return storage;
}

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "MV-001",
    name: "Simply Supported Beam",
    module: "MechLab",
    updatedAt: "Dec 18, 2026",
    status: "In progress",
    ...overrides,
  };
}

describe("constants", () => {
  it("keeps the storage keys and limits stable", () => {
    expect(PROJECTS_STORAGE_KEY).toBe("mechverse.projects");
    expect(PROJECTS_BACKUP_KEY).toBe("mechverse.projects.backup");
    expect(MAX_PROJECTS).toBe(500);
    expect(MAX_IMPORT_BYTES).toBe(1_000_000);
    expect(PROJECT_STATUSES).toEqual(["Draft", "In progress"]);
  });
});

describe("formatBytes", () => {
  it("formats bytes, kilobytes and megabytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(999)).toBe("999 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1229)).toBe("1.2 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
  });

  it("promotes units after rounding at the boundary", () => {
    expect(formatBytes(1024 * 1024 - 1)).toBe("1.0 MB");
    expect(formatBytes(1024 * 1024 * 1024 - 1)).toBe("1.0 GB");
  });

  it("clamps invalid values to zero", () => {
    expect(formatBytes(-10)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe("0 B");
  });
});

describe("projectStorageBytes", () => {
  it("matches the UTF-8 byte length of the stored JSON", () => {
    const projects = [makeProject({ name: "كمرة بسيطة" })];
    const expected = new TextEncoder().encode(JSON.stringify(projects)).length;
    expect(projectStorageBytes(projects)).toBe(expected);
    expect(projectStorageBytes([])).toBe(2);
  });
});

describe("buildProjectsExport", () => {
  it("builds the export envelope with only the known fields", () => {
    const now = new Date("2026-02-03T04:05:06.000Z");
    const withExtra = { ...makeProject(), extra: "drop me" } as Project;
    const envelope = buildProjectsExport([withExtra], "0.1.0", now);
    expect(envelope).toEqual({
      app: "MECHVERSE",
      version: "0.1.0",
      exportedAt: "2026-02-03T04:05:06.000Z",
      projects: [makeProject()],
    });
  });

  it("round-trips through validateImportedProjects", () => {
    const projects = [
      makeProject(),
      makeProject({ id: "MV-002", name: "Truss Study", module: "MaterialLab", status: "Draft", updatedAt: "Today" }),
    ];
    const envelope = buildProjectsExport(projects, "0.1.0");
    expect(validateImportedProjects(envelope)).toEqual({ ok: true, projects });
    expect(validateImportedProjects(JSON.parse(JSON.stringify(envelope)))).toEqual({ ok: true, projects });
  });
});

describe("validateImportedProjects", () => {
  it("accepts a bare array, trims values and drops unknown fields", () => {
    const raw = [
      {
        id: "  MV-010  ",
        name: "  Cantilever Beam  ",
        module: " MechLab ",
        updatedAt: "  Just now ",
        status: "Draft",
        unknown: true,
      },
    ];
    expect(validateImportedProjects(raw)).toEqual({
      ok: true,
      projects: [
        { id: "MV-010", name: "Cantilever Beam", module: "MechLab", updatedAt: "Just now", status: "Draft" },
      ],
    });
  });

  it("accepts the export envelope and ignores app, version and exportedAt", () => {
    const projects = [makeProject()];
    const envelope = { app: "MECHVERSE", version: "9.9.9", exportedAt: "yesterday", projects, extra: 1 };
    expect(validateImportedProjects(envelope)).toEqual({ ok: true, projects });
  });

  it("preserves order and accepts legacy updatedAt strings", () => {
    const raw = [
      makeProject({ id: "MV-001", updatedAt: "Today" }),
      makeProject({ id: "MV-002", updatedAt: "Just now" }),
      makeProject({ id: "MV-003", updatedAt: "Dec 18, 2026" }),
    ];
    const result = validateImportedProjects(raw);
    expect(result).toEqual({ ok: true, projects: raw });
  });

  it("rejects non-objects and envelopes without an array", () => {
    for (const raw of [null, undefined, "text", 42, true, {}, { projects: "nope" }, { projects: {} }, { projects: null }]) {
      expect(validateImportedProjects(raw)).toEqual({ ok: false, errors: [{ code: "notArray" }] });
    }
  });

  it("rejects empty arrays and empty envelopes", () => {
    expect(validateImportedProjects([])).toEqual({ ok: false, errors: [{ code: "empty" }] });
    expect(validateImportedProjects({ projects: [] })).toEqual({ ok: false, errors: [{ code: "empty" }] });
  });

  it("rejects more than the maximum number of projects", () => {
    const items = Array.from({ length: MAX_PROJECTS + 1 }, (_, i) => makeProject({ id: `MV-${i}` }));
    expect(validateImportedProjects(items)).toEqual({ ok: false, errors: [{ code: "tooMany" }] });
  });

  it("accepts exactly the maximum number of projects", () => {
    const items = Array.from({ length: MAX_PROJECTS }, (_, i) => makeProject({ id: `MV-${i}` }));
    const result = validateImportedProjects(items);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.projects).toHaveLength(MAX_PROJECTS);
  });

  it("rejects each missing, blank, non-string or overlong field with its index", () => {
    const invalidRows: unknown[] = [
      null,
      "not an object",
      [],
      { ...makeProject(), name: undefined },
      { ...makeProject(), name: "" },
      { ...makeProject(), name: "   " },
      { ...makeProject(), name: 42 },
      { ...makeProject(), name: "n".repeat(201) },
      { ...makeProject(), id: "" },
      { ...makeProject(), id: "i".repeat(65) },
      { ...makeProject(), module: "   " },
      { ...makeProject(), module: "m".repeat(65) },
      { ...makeProject(), updatedAt: "" },
      { ...makeProject(), updatedAt: "u".repeat(65) },
      { ...makeProject(), status: "draft" },
      { ...makeProject(), status: " In progress" },
      { ...makeProject(), status: "Archived" },
      { ...makeProject(), status: 1 },
    ];
    for (const row of invalidRows) {
      const result = validateImportedProjects([makeProject({ id: "OK-1" }), row]);
      expect(result).toEqual({ ok: false, errors: [{ code: "invalidProject", index: 1 }] });
    }
  });

  it("accepts fields right at the length limits", () => {
    const row = makeProject({
      id: "i".repeat(64),
      name: "n".repeat(200),
      module: "m".repeat(64),
      updatedAt: "u".repeat(64),
    });
    expect(validateImportedProjects([row])).toEqual({ ok: true, projects: [row] });
  });

  it("rejects the whole file when any entry is invalid", () => {
    const result = validateImportedProjects([
      makeProject({ id: "MV-001" }),
      { ...makeProject({ id: "MV-002" }), name: "   " },
      makeProject({ id: "MV-003" }),
    ]);
    expect(result).toEqual({ ok: false, errors: [{ code: "invalidProject", index: 1 }] });
  });

  it("rejects duplicate ids within the file and reports the later index", () => {
    const result = validateImportedProjects([
      makeProject({ id: "MV-001" }),
      makeProject({ id: "MV-002" }),
      makeProject({ id: "  MV-001 " }),
    ]);
    expect(result).toEqual({ ok: false, errors: [{ code: "duplicateId", index: 2 }] });
  });

  it("collects multiple errors in file order", () => {
    const result = validateImportedProjects([
      makeProject({ id: "MV-001" }),
      makeProject({ id: "MV-001" }),
      { ...makeProject({ id: "MV-003" }), status: "Draft?" },
    ]);
    expect(result).toEqual({
      ok: false,
      errors: [
        { code: "duplicateId", index: 1 },
        { code: "invalidProject", index: 2 },
      ],
    });
  });
});

describe("parseImportedProjects", () => {
  it("parses valid JSON text", () => {
    const text = JSON.stringify([makeProject()]);
    expect(parseImportedProjects(text)).toEqual({ ok: true, projects: [makeProject()] });
  });

  it("strips a leading BOM before parsing", () => {
    const text = `\uFEFF${JSON.stringify({ projects: [makeProject()] })}`;
    expect(parseImportedProjects(text)).toEqual({ ok: true, projects: [makeProject()] });
  });

  it("reports invalid JSON", () => {
    expect(parseImportedProjects("{not json")).toEqual({ ok: false, errors: [{ code: "invalidJson" }] });
    expect(parseImportedProjects("")).toEqual({ ok: false, errors: [{ code: "invalidJson" }] });
  });

  it("treats JSON null as not an array", () => {
    expect(parseImportedProjects("null")).toEqual({ ok: false, errors: [{ code: "notArray" }] });
  });
});

describe("loadProjects", () => {
  it("returns null when the key is missing", () => {
    expect(loadProjects(memoryStorage())).toBeNull();
  });

  it("returns an empty list for a deliberately cleared store", () => {
    const storage = memoryStorage();
    storage.data.set(PROJECTS_STORAGE_KEY, "[]");
    expect(loadProjects(storage)).toEqual([]);
  });

  it("returns null for corrupt JSON or non-array values", () => {
    for (const raw of ["{oops", "null", "{}", '"text"', "42"]) {
      const storage = memoryStorage();
      storage.data.set(PROJECTS_STORAGE_KEY, raw);
      expect(loadProjects(storage)).toBeNull();
    }
  });

  it("normalises stored rows, trims strings and drops unknown fields", () => {
    const storage = memoryStorage();
    storage.data.set(
      PROJECTS_STORAGE_KEY,
      JSON.stringify([
        { id: " MV-001 ", name: " Beam ", module: " MechLab ", updatedAt: " Today ", status: "Draft", extra: "x" },
      ]),
    );
    expect(loadProjects(storage)).toEqual([
      { id: "MV-001", name: "Beam", module: "MechLab", updatedAt: "Today", status: "Draft" },
    ]);
  });

  it("keeps only valid rows from a mixed array", () => {
    const storage = memoryStorage();
    storage.data.set(
      PROJECTS_STORAGE_KEY,
      JSON.stringify([
        makeProject({ id: "MV-001" }),
        null,
        { id: "MV-002", name: "", module: "MechLab", updatedAt: "Today", status: "Draft" },
        { id: "MV-003", name: "Bad status", module: "MechLab", updatedAt: "Today", status: "Archived" },
        makeProject({ id: "MV-004", status: "Draft", updatedAt: "Yesterday" }),
      ]),
    );
    expect(loadProjects(storage)).toEqual([
      makeProject({ id: "MV-001" }),
      makeProject({ id: "MV-004", status: "Draft", updatedAt: "Yesterday" }),
    ]);
  });

  it("returns null when no stored row is valid", () => {
    const storage = memoryStorage();
    storage.data.set(PROJECTS_STORAGE_KEY, JSON.stringify([{}, { id: "MV-001" }, null]));
    expect(loadProjects(storage)).toBeNull();
  });

  it("returns null when reading storage throws", () => {
    expect(loadProjects(memoryStorage({ failGet: true }))).toBeNull();
  });
});

describe("saveProjects", () => {
  it("writes only the known fields and returns true", () => {
    const storage = memoryStorage();
    const withExtra = { ...makeProject(), extra: "drop me" } as Project;
    expect(saveProjects([withExtra], storage)).toBe(true);
    const raw = storage.data.get(PROJECTS_STORAGE_KEY)!;
    expect(JSON.parse(raw)).toEqual([makeProject()]);
    expect(loadProjects(storage)).toEqual([makeProject()]);
  });

  it("round-trips a saved list through loadProjects", () => {
    const storage = memoryStorage();
    const projects = [
      makeProject({ id: "MV-001" }),
      makeProject({ id: "MV-002", name: "Stress–Strain Study", module: "MaterialLab", updatedAt: "Yesterday", status: "Draft" }),
    ];
    expect(saveProjects(projects, storage)).toBe(true);
    expect(loadProjects(storage)).toEqual(projects);
  });

  it("returns false when writing throws", () => {
    expect(saveProjects([makeProject()], memoryStorage({ failSet: true }))).toBe(false);
  });

  it("stores an explicitly empty list as []", () => {
    const storage = memoryStorage();
    expect(saveProjects([], storage)).toBe(true);
    expect(storage.data.get(PROJECTS_STORAGE_KEY)).toBe("[]");
    expect(loadProjects(storage)).toEqual([]);
  });

  it("clamps and trims fields so saved rows always load back", () => {
    const storage = memoryStorage();
    const overlong = makeProject({
      id: "i".repeat(80),
      name: "n".repeat(250),
      module: "m".repeat(80),
      updatedAt: "u".repeat(80),
    });
    expect(saveProjects([overlong], storage)).toBe(true);
    const loaded = loadProjects(storage);
    expect(loaded).toEqual([
      makeProject({
        id: "i".repeat(64),
        name: "n".repeat(200),
        module: "m".repeat(64),
        updatedAt: "u".repeat(64),
      }),
    ]);
    expect(projectStorageBytes([overlong])).toBe(
      new TextEncoder().encode(storage.data.get(PROJECTS_STORAGE_KEY)!).length,
    );
  });

  it("trims fields on save so save-then-load is idempotent", () => {
    const storage = memoryStorage();
    expect(saveProjects([makeProject({ name: "  Padded Name  " })], storage)).toBe(true);
    expect(loadProjects(storage)).toEqual([makeProject({ name: "Padded Name" })]);
  });
});

describe("backup storage", () => {
  it("saves and loads the backup under its own key", () => {
    const storage = memoryStorage();
    saveProjects([makeProject({ id: "MV-001" })], storage);
    const backup = [makeProject({ id: "MV-OLD", name: "Old Project", status: "Draft" })];
    expect(saveBackup(backup, storage)).toBe(true);
    expect(storage.data.has(PROJECTS_BACKUP_KEY)).toBe(true);
    expect(loadBackup(storage)).toEqual(backup);
    expect(loadProjects(storage)).toEqual([makeProject({ id: "MV-001" })]);
  });

  it("returns null when no backup exists", () => {
    expect(loadBackup(memoryStorage())).toBeNull();
  });

  it("returns null for corrupt backups and when reading throws", () => {
    const corrupt = memoryStorage();
    corrupt.data.set(PROJECTS_BACKUP_KEY, "{oops");
    expect(loadBackup(corrupt)).toBeNull();
    expect(loadBackup(memoryStorage({ failGet: true }))).toBeNull();
  });

  it("returns false when saving the backup throws", () => {
    expect(saveBackup([makeProject()], memoryStorage({ failSet: true }))).toBe(false);
  });

  it("clears the backup with storage that only supports getItem and setItem", () => {
    const storage = memoryStorage();
    saveBackup([makeProject()], storage);
    clearBackup(storage);
    expect(loadBackup(storage)).toBeNull();
  });

  it("clears the backup via removeItem when available", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
    };
    saveBackup([makeProject()], storage);
    expect(data.has(PROJECTS_BACKUP_KEY)).toBe(true);
    clearBackup(storage);
    expect(data.has(PROJECTS_BACKUP_KEY)).toBe(false);
    expect(loadBackup(storage)).toBeNull();
  });

  it("clearBackup is safe when there is nothing to clear or storage throws", () => {
    expect(() => clearBackup(memoryStorage())).not.toThrow();
    expect(() => clearBackup(memoryStorage({ failSet: true }))).not.toThrow();
  });
});

describe("recovery storage", () => {
  const sampleRecovery = (overrides: Partial<ProjectRecovery> = {}): ProjectRecovery => ({
    version: 1,
    reason: "delete",
    projects: [makeProject({ id: "MV-001" }), makeProject({ id: "MV-002", name: "Second" })],
    context: { activeProjectId: "MV-001", route: "MechLab", search: "beam" },
    ...overrides,
  });

  it("saves and loads a recovery snapshot under its own key", () => {
    const storage = memoryStorage();
    saveProjects([makeProject({ id: "MV-NEW" })], storage);
    const recovery = sampleRecovery();
    expect(saveRecovery(recovery, storage)).toBe(true);
    expect(storage.data.has(PROJECTS_RECOVERY_KEY)).toBe(true);
    expect(loadRecovery(storage)).toEqual(recovery);
    expect(loadProjects(storage)).toEqual([makeProject({ id: "MV-NEW" })]);
    expect(loadBackup(storage)).toBeNull();
  });

  it("keeps an empty project list as a valid recovery snapshot", () => {
    const storage = memoryStorage();
    const recovery = sampleRecovery({
      reason: "clear",
      projects: [],
      context: { activeProjectId: null, route: "My Projects", search: "" },
    });
    expect(saveRecovery(recovery, storage)).toBe(true);
    expect(loadRecovery(storage)).toEqual(recovery);
  });

  it("round-trips saved workspaces inside recovery projects", () => {
    const storage = memoryStorage();
    const project = makeProject({ workspace: makeSnapshot() });
    const recovery = sampleRecovery({ reason: "import", projects: [project] });
    expect(saveRecovery(recovery, storage)).toBe(true);
    expect(loadRecovery(storage)).toEqual(recovery);
  });

  it("trims project fields when saving the recovery snapshot", () => {
    const storage = memoryStorage();
    const recovery = sampleRecovery({ projects: [makeProject({ name: "  Padded  " })] });
    expect(saveRecovery(recovery, storage)).toBe(true);
    expect(loadRecovery(storage)?.projects).toEqual([makeProject({ name: "Padded" })]);
  });

  it("returns null when no recovery exists and false when saving throws", () => {
    expect(loadRecovery(memoryStorage())).toBeNull();
    expect(loadRecovery(memoryStorage({ failGet: true }))).toBeNull();
    expect(saveRecovery(sampleRecovery(), memoryStorage({ failSet: true }))).toBe(false);
  });

  it("rejects corrupt, wrong-version, unknown-reason and malformed recovery payloads", () => {
    const bad: unknown[] = [
      "{oops",
      "null",
      JSON.stringify([]),
      JSON.stringify({ ...sampleRecovery(), version: 2 }),
      JSON.stringify({ ...sampleRecovery(), reason: "merge" }),
      JSON.stringify({ ...sampleRecovery(), projects: "nope" }),
      JSON.stringify({ ...sampleRecovery(), context: null }),
      JSON.stringify({
        ...sampleRecovery(),
        context: { activeProjectId: 5, route: "MechLab", search: "" },
      }),
      JSON.stringify({
        ...sampleRecovery(),
        context: { activeProjectId: null, route: "MechLab" },
      }),
      JSON.stringify({
        ...sampleRecovery(),
        projects: [makeProject({ id: "MV-001" }), makeProject({ id: "MV-001" })],
      }),
      JSON.stringify({ ...sampleRecovery(), projects: [{ id: "MV-001" }] }),
    ];
    for (const raw of bad) {
      const storage = memoryStorage();
      storage.data.set(PROJECTS_RECOVERY_KEY, raw as string);
      expect(loadRecovery(storage), String(raw).slice(0, 40)).toBeNull();
    }
  });

  it("clears corrupt, wrong-version and invalid-row payloads from storage on load", () => {
    const cases: Record<string, string> = {
      corrupt: "{oops",
      wrongVersion: JSON.stringify({ ...sampleRecovery(), version: 2 }),
      unknownReason: JSON.stringify({ ...sampleRecovery(), reason: "merge" }),
      invalidShape: JSON.stringify({ ...sampleRecovery(), context: null }),
      invalidRow: JSON.stringify({ ...sampleRecovery(), projects: [{ id: "MV-001" }] }),
      duplicateRows: JSON.stringify({
        ...sampleRecovery(),
        projects: [makeProject({ id: "MV-001" }), makeProject({ id: "MV-001" })],
      }),
    };
    for (const [name, raw] of Object.entries(cases)) {
      const storage = removableMemoryStorage();
      storage.data.set(PROJECTS_RECOVERY_KEY, raw);
      expect(loadRecovery(storage), name).toBeNull();
      expect(storage.data.has(PROJECTS_RECOVERY_KEY), name).toBe(false);
    }
  });

  it("does not attempt to clear storage when reading the key throws", () => {
    let removeCalls = 0;
    const storage: KeyValueStorage & { removeItem: (key: string) => void } = {
      getItem() {
        throw new Error("storage blocked");
      },
      setItem() {
        throw new Error("storage blocked");
      },
      removeItem() {
        removeCalls += 1;
      },
    };
    expect(loadRecovery(storage)).toBeNull();
    expect(removeCalls).toBe(0);
  });

  it("clears the recovery slot with storage that only supports getItem and setItem", () => {
    const storage = memoryStorage();
    saveRecovery(sampleRecovery(), storage);
    clearRecovery(storage);
    expect(loadRecovery(storage)).toBeNull();
    expect(storage.data.get(PROJECTS_RECOVERY_KEY)).toBe("");
  });

  it("clears the recovery slot via removeItem when available", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
    };
    saveRecovery(sampleRecovery(), storage);
    expect(data.has(PROJECTS_RECOVERY_KEY)).toBe(true);
    clearRecovery(storage);
    expect(data.has(PROJECTS_RECOVERY_KEY)).toBe(false);
    expect(loadRecovery(storage)).toBeNull();
  });

  it("clearRecovery is safe when there is nothing to clear or storage throws", () => {
    expect(() => clearRecovery(memoryStorage())).not.toThrow();
    expect(() => clearRecovery(memoryStorage({ failSet: true }))).not.toThrow();
  });
});

describe("mergeDirtyWorkspaceIntoRecovery", () => {
  const now = "2026-12-27T10:00:00.000Z";

  const recoveredList = () => [
    makeProject({
      id: "MV-001",
      name: "Beam",
      workspace: makeSnapshot(),
    }),
    makeProject({
      id: "MV-002",
      name: "Truss",
      updatedAt: "Dec 19, 2026",
      status: "Draft",
    }),
    makeProject({
      id: "MV-003",
      name: "Frame",
      module: "MaterialLab",
      updatedAt: "Dec 20, 2026",
    }),
  ];

  it("merges a dirty active project's workspace into the matching recovered project", () => {
    const recovered = recoveredList();
    const edited = makeSnapshot({
      forces: [
        { id: "f1", magnitude: 20, unit: "kN", angleDeg: 270, x: 2, y: 0 },
        { id: "f2", magnitude: 5, unit: "kN", angleDeg: 0, x: 4, y: 0 },
      ],
    });

    const result = mergeDirtyWorkspaceIntoRecovery(
      recovered,
      { projectId: "MV-002", dirty: true, snapshot: edited },
      now,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.merged).toBe(true);
    expect(result.projects).toEqual([
      recovered[0],
      { ...recovered[1], workspace: edited, updatedAt: now },
      recovered[2],
    ]);
    // Every other recovered row keeps identity, order and timestamps.
    expect(result.projects[0]).toBe(recovered[0]);
    expect(result.projects[2]).toBe(recovered[2]);
    expect(result.projects[1]?.name).toBe("Truss");
    expect(result.projects[1]?.module).toBe("MechLab");
    expect(result.projects[1]?.status).toBe("Draft");
    // The caller's recovered snapshot is not mutated.
    expect(recovered[1]).toEqual(
      makeProject({
        id: "MV-002",
        name: "Truss",
        updatedAt: "Dec 19, 2026",
        status: "Draft",
      }),
    );
    expect("workspace" in recovered[1]).toBe(false);
  });

  it("preserves an emptied dirty workspace and id order in the recovered list", () => {
    const recovered = recoveredList();
    const emptied: MechLabWorkspaceSnapshot = {
      version: 1,
      forces: [],
      supports: [],
      moments: [],
      distributedLoads: [],
    };
    const result = mergeDirtyWorkspaceIntoRecovery(
      recovered,
      { projectId: "MV-001", dirty: true, snapshot: emptied },
      now,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.projects.map((p) => p.id)).toEqual(["MV-001", "MV-002", "MV-003"]);
    expect(result.projects[0]?.workspace).toEqual(emptied);
    expect(result.projects[0]?.updatedAt).toBe(now);
  });

  it("leaves the recovered list untouched when the active project is not in it", () => {
    const recovered = recoveredList();
    const result = mergeDirtyWorkspaceIntoRecovery(
      recovered,
      { projectId: "MV-999", dirty: true, snapshot: makeSnapshot({ forces: [] }) },
      now,
    );
    expect(result).toEqual({ ok: true, projects: recovered, merged: false });
    if (!result.ok) return;
    expect(result.projects).toBe(recovered);
  });

  it("leaves the recovered list untouched for clean, empty or absent workspace state", () => {
    const recovered = recoveredList();
    const emptySnapshot: MechLabWorkspaceSnapshot = {
      version: 1,
      forces: [],
      supports: [],
      moments: [],
      distributedLoads: [],
    };
    for (const workspace of [
      null,
      { projectId: null, dirty: true, snapshot: makeSnapshot() },
      { projectId: "MV-001", dirty: false, snapshot: makeSnapshot() },
      { projectId: "MV-001", dirty: false, snapshot: emptySnapshot },
    ]) {
      const result = mergeDirtyWorkspaceIntoRecovery(recovered, workspace, now);
      expect(result).toEqual({ ok: true, projects: recovered, merged: false });
      if (!result.ok) continue;
      expect(result.projects).toBe(recovered);
      expect(result.projects.map((p) => p.updatedAt)).toEqual(
        recovered.map((p) => p.updatedAt),
      );
    }
  });

  it("rejects an oversized dirty snapshot without touching the recovered list", () => {
    const recovered = recoveredList();
    const before = JSON.stringify(recovered);
    const result = mergeDirtyWorkspaceIntoRecovery(
      recovered,
      { projectId: "MV-001", dirty: true, snapshot: oversizedSnapshot() },
      now,
    );
    expect(result).toEqual({ ok: false, reason: "tooLarge" });
    expect(JSON.stringify(recovered)).toBe(before);
  });
});

describe("updateRecoveryProjectWorkspace", () => {
  const now = "2026-12-27T11:00:00.000Z";
  const savedSnapshot = makeSnapshot({
    forces: [
      { id: "f1", magnitude: 12, unit: "kN", angleDeg: 270, x: 2, y: 0 },
      { id: "f2", magnitude: 7, unit: "kN", angleDeg: 45, x: 1, y: 1 },
    ],
  });

  const recovery = (): ProjectRecovery => ({
    version: 1,
    reason: "delete",
    projects: [
      makeProject({ id: "MV-001", name: "Beam", workspace: makeSnapshot() }),
      makeProject({ id: "MV-002", name: "Truss", updatedAt: "Dec 19, 2026", status: "Draft" }),
      makeProject({ id: "MV-003", name: "Frame", updatedAt: "Dec 20, 2026" }),
    ],
    context: { activeProjectId: "MV-001", route: "MechLab", search: "beam" },
  });

  it("reconciles an auto-saved workspace into the matching recovery project", () => {
    const original = recovery();
    const updated = updateRecoveryProjectWorkspace(
      original,
      "MV-001",
      savedSnapshot,
      now,
    );

    expect(updated).not.toBeNull();
    if (!updated) return;
    expect(updated.projects[0]).toEqual({
      ...original.projects[0],
      workspace: savedSnapshot,
      updatedAt: now,
    });
    // Other rows keep their fields, timestamps and identity.
    expect(updated.projects[1]).toBe(original.projects[1]);
    expect(updated.projects[2]).toBe(original.projects[2]);
    expect(updated.projects.map((p) => p.updatedAt)).toEqual([
      now,
      "Dec 19, 2026",
      "Dec 20, 2026",
    ]);
    expect(updated.context).toEqual(original.context);
    // The input snapshot is not mutated.
    expect(original.projects[0]?.workspace).toEqual(makeSnapshot());
    expect(original.projects[0]?.updatedAt).toBe("Dec 18, 2026");
  });

  it("round-trips the reconciled snapshot through storage for a later Undo", () => {
    const storage = memoryStorage();
    const original = recovery();
    expect(saveRecovery(original, storage)).toBe(true);
    const updated = updateRecoveryProjectWorkspace(original, "MV-001", savedSnapshot, now);
    expect(updated).not.toBeNull();
    if (!updated) return;
    expect(saveRecovery(updated, storage)).toBe(true);
    expect(loadRecovery(storage)).toEqual(updated);
    expect(loadRecovery(storage)?.projects[0]?.workspace).toEqual(savedSnapshot);
  });

  it("returns null when the project is absent from the recovery list", () => {
    const original = recovery();
    const before = JSON.stringify(original);
    expect(
      updateRecoveryProjectWorkspace(original, "MV-999", savedSnapshot, now),
    ).toBeNull();
    expect(JSON.stringify(original)).toBe(before);
  });

  it("returns null when there is no recovery snapshot", () => {
    expect(updateRecoveryProjectWorkspace(null, "MV-001", savedSnapshot, now)).toBeNull();
  });

  it("persists a reconciled snapshot or clears a stale one when writing fails", () => {
    const storage = removableMemoryStorage();
    const original = recovery();
    expect(saveRecovery(original, storage)).toBe(true);
    const updated = updateRecoveryProjectWorkspace(original, "MV-001", savedSnapshot, now);
    expect(updated).not.toBeNull();
    if (!updated) return;

    expect(persistRecovery(updated, storage)).toBe(true);
    expect(loadRecovery(storage)).toEqual(updated);

    // Simulate quota failure while writing the reconciled snapshot: the older
    // persisted recovery must be removed instead of surviving for a reload.
    storage.failSet = true;
    expect(persistRecovery(updated, storage)).toBe(false);
    expect(storage.data.has(PROJECTS_RECOVERY_KEY)).toBe(false);
  });
});

describe("project workspaces", () => {
  it("saves and loads a project with a saved workspace snapshot", () => {
    const storage = memoryStorage();
    const project = makeProject({ workspace: makeSnapshot() });
    expect(saveProjects([project], storage)).toBe(true);
    const raw = JSON.parse(storage.data.get(PROJECTS_STORAGE_KEY)!);
    expect(raw[0].workspace).toEqual(makeSnapshot());
    expect(loadProjects(storage)).toEqual([project]);
  });

  it("keeps legacy projects without a workspace unchanged", () => {
    const storage = memoryStorage();
    storage.data.set(PROJECTS_STORAGE_KEY, JSON.stringify([makeProject()]));
    const loaded = loadProjects(storage);
    expect(loaded).toEqual([makeProject()]);
    expect(loaded && "workspace" in loaded[0]).toBe(false);
  });

  it("round-trips a workspace snapshot through export and import", () => {
    const now = new Date("2026-02-03T04:05:06.000Z");
    const projects = [
      makeProject({ workspace: makeSnapshot() }),
      makeProject({ id: "MV-002", name: "No workspace yet", status: "Draft" }),
    ];
    const envelope = buildProjectsExport(projects, "0.1.0", now);
    expect(envelope.projects[0].workspace).toEqual(makeSnapshot());
    expect(envelope.projects[1].workspace).toBeUndefined();
    expect(validateImportedProjects(envelope)).toEqual({ ok: true, projects });
    expect(
      validateImportedProjects(JSON.parse(JSON.stringify(envelope))),
    ).toEqual({ ok: true, projects });
  });

  it("accepts an imported project whose workspace has empty arrays", () => {
    const workspace: MechLabWorkspaceSnapshot = {
      version: 1,
      forces: [],
      supports: [],
      moments: [],
      distributedLoads: [],
    };
    const project = makeProject({ workspace });
    expect(validateImportedProjects([project])).toEqual({ ok: true, projects: [project] });
  });

  it("rejects malformed or oversized workspaces on import as invalidProject with the index", () => {
    const badWorkspaces: unknown[] = [
      null,
      "workspace",
      { version: 2, forces: [], supports: [], moments: [], distributedLoads: [] },
      { version: 1, forces: [], supports: [], moments: [] },
      { version: 1, forces: "nope", supports: [], moments: [], distributedLoads: [] },
      makeSnapshot({ forces: [{ id: "f1", magnitude: -1, unit: "kN", angleDeg: 0, x: 0, y: 0 }] }),
      makeSnapshot({
        moments: [
          { id: "same", magnitudeNm: 1 },
          { id: "same", magnitudeNm: 2 },
        ],
      }),
      oversizedSnapshot(),
    ];
    for (const workspace of badWorkspaces) {
      const result = validateImportedProjects([
        makeProject({ id: "OK-1" }),
        { ...makeProject({ id: "MV-002" }), workspace },
      ]);
      expect(result).toEqual({ ok: false, errors: [{ code: "invalidProject", index: 1 }] });
    }
  });

  it("drops a corrupt stored workspace on load but keeps the project", () => {
    const storage = memoryStorage();
    const rows = [
      { ...makeProject({ id: "MV-001" }), workspace: { version: 2, forces: [] } },
      { ...makeProject({ id: "MV-002" }), workspace: "corrupt" },
      { ...makeProject({ id: "MV-003" }), workspace: null },
      { ...makeProject({ id: "MV-004" }), workspace: makeSnapshot() },
    ];
    storage.data.set(PROJECTS_STORAGE_KEY, JSON.stringify(rows));
    const loaded = loadProjects(storage);
    expect(loaded).toEqual([
      makeProject({ id: "MV-001" }),
      makeProject({ id: "MV-002" }),
      makeProject({ id: "MV-003" }),
      makeProject({ id: "MV-004", workspace: makeSnapshot() }),
    ]);
    expect("workspace" in loaded![0]).toBe(false);
  });

  it("sanitizes a stored workspace tolerantly on load", () => {
    const storage = memoryStorage();
    const stored = {
      ...makeSnapshot(),
      forces: [
        { id: "f1", magnitude: 5, unit: "kN", angleDeg: 450, x: 1, y: 2 },
        { id: "bad", magnitude: -1, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      ],
      extra: "dropped",
    };
    storage.data.set(
      PROJECTS_STORAGE_KEY,
      JSON.stringify([{ ...makeProject(), workspace: stored }]),
    );
    expect(loadProjects(storage)).toEqual([
      makeProject({
        workspace: makeSnapshot({
          forces: [{ id: "f1", magnitude: 5, unit: "kN", angleDeg: 90, x: 1, y: 2 }],
        }),
      }),
    ]);
  });

  it("grows projectStorageBytes when a workspace is saved", () => {
    const legacy = [makeProject()];
    const withWorkspace = [makeProject({ workspace: makeSnapshot() })];
    expect(projectStorageBytes(withWorkspace)).toBeGreaterThan(projectStorageBytes(legacy));
    const storage = memoryStorage();
    saveProjects(withWorkspace, storage);
    expect(projectStorageBytes(withWorkspace)).toBe(
      new TextEncoder().encode(storage.data.get(PROJECTS_STORAGE_KEY)!).length,
    );
  });

  it("clamps project fields without mutating the saved workspace", () => {
    const storage = memoryStorage();
    const workspace = makeSnapshot();
    const overlong = makeProject({ name: "n".repeat(250), workspace });
    expect(saveProjects([overlong], storage)).toBe(true);
    const loaded = loadProjects(storage);
    expect(loaded?.[0].name).toBe("n".repeat(200));
    expect(loaded?.[0].workspace).toEqual(workspace);
    expect(overlong.workspace).toEqual(workspace);
  });
});
