import { describe, expect, it } from "vitest";
import {
  MAX_IMPORT_BYTES,
  MAX_PROJECTS,
  PROJECTS_BACKUP_KEY,
  PROJECTS_STORAGE_KEY,
  PROJECT_STATUSES,
  buildProjectsExport,
  clearBackup,
  formatBytes,
  loadBackup,
  loadProjects,
  parseImportedProjects,
  projectStorageBytes,
  saveBackup,
  saveProjects,
  validateImportedProjects,
  type KeyValueStorage,
  type Project,
} from "./projectsStorage";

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
