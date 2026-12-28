import {
  MAX_WORKSPACE_SNAPSHOT_BYTES,
  sanitizeWorkspaceSnapshot,
  validateWorkspaceSnapshot,
  workspaceSnapshotBytes,
  type MechLabWorkspaceSnapshot,
} from "../features/mechlab/lib/workspaceSnapshot";

export type ProjectStatus = "Draft" | "In progress";

export const PROJECT_STATUSES: readonly ProjectStatus[] = ["Draft", "In progress"];

export type Project = {
  id: string;
  name: string;
  module: string;
  updatedAt: string;
  status: ProjectStatus;
  /** Saved MechLab workspace, present only once the user saved one. */
  workspace?: MechLabWorkspaceSnapshot;
};

export const PROJECTS_STORAGE_KEY = "mechverse.projects";
export const PROJECTS_BACKUP_KEY = "mechverse.projects.backup";
export const PROJECTS_RECOVERY_KEY = "mechverse.projects.recovery";
export const MAX_PROJECTS = 500;
export const MAX_IMPORT_BYTES = 1_000_000;

export const MAX_ID_LENGTH = 64;
export const MAX_NAME_LENGTH = 200;
export const MAX_MODULE_LENGTH = 64;
export const MAX_UPDATED_AT_LENGTH = 64;

/** Minimal storage surface, structurally compatible with `Storage` and test fakes. */
export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type ImportErrorCode =
  | "invalidJson"
  | "notArray"
  | "empty"
  | "tooMany"
  | "invalidProject"
  | "duplicateId";

export type ImportValidationError = {
  code: ImportErrorCode;
  index?: number;
};

export type ImportResult =
  | { ok: true; projects: Project[] }
  | { ok: false; errors: ImportValidationError[] };

export type ProjectsExport = {
  app: "MECHVERSE";
  version: string;
  exportedAt: string;
  projects: Project[];
};

export type ProjectRecoveryReason = "delete" | "clear" | "reset" | "import";

export type ProjectRecoveryContext = {
  activeProjectId: string | null;
  route: string;
  search: string;
};

export type ProjectRecovery = {
  version: 1;
  reason: ProjectRecoveryReason;
  projects: Project[];
  context: ProjectRecoveryContext;
};

/** Live MechLab workspace state considered before undoing a shell action. */
export type RecoveryWorkspaceState = {
  projectId: string | null;
  dirty: boolean;
  snapshot: MechLabWorkspaceSnapshot;
} | null;

export type RecoveryWorkspaceMergeResult =
  | { ok: true; projects: Project[]; merged: boolean }
  | { ok: false; reason: "tooLarge" };

/**
 * Pure decision for restoring a shell recovery snapshot while a project-linked
 * MechLab workspace has unsaved edits. When the workspace is dirty and its
 * project exists in the recovered list, the live snapshot is written into that
 * project (with a fresh `updatedAt`, as a normal save would) and every other
 * recovered project is left untouched. Clean/empty state, missing project
 * matches and non-MechLab contexts return the recovered list unchanged; an
 * oversized snapshot is rejected so the caller can block the undo.
 */
export function mergeDirtyWorkspaceIntoRecovery(
  recovered: Project[],
  workspace: RecoveryWorkspaceState,
  updatedAt: string,
): RecoveryWorkspaceMergeResult {
  if (!workspace || !workspace.dirty || !workspace.projectId) {
    return { ok: true, projects: recovered, merged: false };
  }
  const index = recovered.findIndex((project) => project.id === workspace.projectId);
  if (index < 0) return { ok: true, projects: recovered, merged: false };
  if (workspaceSnapshotBytes(workspace.snapshot) > MAX_WORKSPACE_SNAPSHOT_BYTES) {
    return { ok: false, reason: "tooLarge" };
  }
  const projects = recovered.slice();
  projects[index] = {
    ...projects[index],
    workspace: workspace.snapshot,
    updatedAt,
  };
  return { ok: true, projects, merged: true };
}

/**
 * Reconcile a successful workspace auto-save with a pending recovery snapshot
 * so a later shell Undo does not revert the project to its older workspace.
 * Returns a new recovery snapshot when the project is present, leaving every
 * other project's fields/timestamps untouched; returns null when there is no
 * recovery or the project is not part of it.
 */
export function updateRecoveryProjectWorkspace(
  recovery: ProjectRecovery | null,
  projectId: string,
  snapshot: MechLabWorkspaceSnapshot,
  updatedAt: string,
): ProjectRecovery | null {
  if (!recovery) return null;
  const index = recovery.projects.findIndex((project) => project.id === projectId);
  if (index < 0) return null;
  const projects = recovery.projects.slice();
  projects[index] = { ...projects[index], workspace: snapshot, updatedAt };
  return { ...recovery, projects };
}

function browserStorage(): KeyValueStorage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProjectStatus(value: string): value is ProjectStatus {
  return value === "Draft" || value === "In progress";
}

function buildProject(
  id: string,
  name: string,
  module: string,
  updatedAt: string,
  status: ProjectStatus,
  workspace?: MechLabWorkspaceSnapshot,
): Project | null {
  if (!id || !name || !module || !updatedAt) return null;
  if (
    id.length > MAX_ID_LENGTH ||
    name.length > MAX_NAME_LENGTH ||
    module.length > MAX_MODULE_LENGTH ||
    updatedAt.length > MAX_UPDATED_AT_LENGTH
  ) {
    return null;
  }
  const project: Project = { id, name, module, updatedAt, status };
  if (workspace) project.workspace = workspace;
  return project;
}

/** Tolerant normalisation for anything already stored in this browser. */
function normalizeStoredProject(value: unknown): Project | null {
  if (!isRecord(value)) return null;
  const { id, name, module, updatedAt, status, workspace } = value;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof module !== "string" ||
    typeof updatedAt !== "string" ||
    typeof status !== "string"
  ) {
    return null;
  }
  const trimmedStatus = status.trim();
  if (!isProjectStatus(trimmedStatus)) return null;
  // A corrupt or wrong-version workspace is dropped on its own; the project stays.
  const safeWorkspace =
    workspace === undefined || workspace === null
      ? undefined
      : sanitizeWorkspaceSnapshot(workspace) ?? undefined;
  return buildProject(
    id.trim(),
    name.trim(),
    module.trim(),
    updatedAt.trim(),
    trimmedStatus,
    safeWorkspace,
  );
}

/** Strict validation for imported files: status must match literally, fields are trimmed. */
function normalizeImportedProject(value: unknown): Project | null {
  if (!isRecord(value)) return null;
  const { id, name, module, updatedAt, status, workspace } = value;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof module !== "string" ||
    typeof updatedAt !== "string" ||
    typeof status !== "string"
  ) {
    return null;
  }
  if (!isProjectStatus(status)) return null;
  let safeWorkspace: MechLabWorkspaceSnapshot | undefined;
  if (workspace !== undefined) {
    const result = validateWorkspaceSnapshot(workspace);
    if (!result.ok) return null;
    safeWorkspace = result.snapshot;
  }
  return buildProject(
    id.trim(),
    name.trim(),
    module.trim(),
    updatedAt.trim(),
    status,
    safeWorkspace,
  );
}

/**
 * Serialise only the known project fields, in a stable order. Strings are
 * trimmed and clamped to the load limits so anything written here can always
 * be read back by `loadProjects` (the UI also caps name input at the limit).
 * A saved workspace is written canonically as-is (never clamped).
 */
function serializeProjectList(projects: readonly Project[]) {
  return projects.map((p) => ({
    id: p.id.trim().slice(0, MAX_ID_LENGTH),
    name: p.name.trim().slice(0, MAX_NAME_LENGTH),
    module: p.module.trim().slice(0, MAX_MODULE_LENGTH),
    updatedAt: p.updatedAt.trim().slice(0, MAX_UPDATED_AT_LENGTH),
    status: p.status,
    ...(p.workspace ? { workspace: p.workspace } : {}),
  }));
}

function serializeProjects(projects: readonly Project[]): string {
  return JSON.stringify(serializeProjectList(projects));
}

function readProjects(key: string, storage?: KeyValueStorage): Project[] | null {
  const store = storage ?? browserStorage();
  if (!store) return null;

  let raw: string | null;
  try {
    raw = store.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  if (parsed.length === 0) return [];

  const projects: Project[] = [];
  const seen = new Set<string>();
  for (const row of parsed) {
    const project = normalizeStoredProject(row);
    if (!project || seen.has(project.id)) continue;
    seen.add(project.id);
    projects.push(project);
    if (projects.length >= MAX_PROJECTS) break;
  }
  return projects.length > 0 ? projects : null;
}

/**
 * Load saved projects. Returns `null` when nothing usable is stored (missing key,
 * corrupt JSON, or a non-empty array without any valid row) so the caller can fall
 * back to demo data; `[]` means the list was deliberately cleared.
 */
export function loadProjects(storage?: KeyValueStorage): Project[] | null {
  return readProjects(PROJECTS_STORAGE_KEY, storage);
}

/** Persist projects. Returns `false` when storage is blocked or the write throws. */
export function saveProjects(projects: readonly Project[], storage?: KeyValueStorage): boolean {
  const store = storage ?? browserStorage();
  if (!store) return false;
  try {
    store.setItem(PROJECTS_STORAGE_KEY, serializeProjects(projects));
    return true;
  } catch {
    return false;
  }
}

export function loadBackup(storage?: KeyValueStorage): Project[] | null {
  return readProjects(PROJECTS_BACKUP_KEY, storage);
}

export function saveBackup(projects: readonly Project[], storage?: KeyValueStorage): boolean {
  const store = storage ?? browserStorage();
  if (!store) return false;
  try {
    store.setItem(PROJECTS_BACKUP_KEY, serializeProjects(projects));
    return true;
  } catch {
    return false;
  }
}

export function clearBackup(storage?: KeyValueStorage): void {
  const store = storage ?? browserStorage();
  if (!store) return;
  try {
    const removable = store as KeyValueStorage & { removeItem?: (key: string) => void };
    if (typeof removable.removeItem === "function") {
      removable.removeItem(PROJECTS_BACKUP_KEY);
    } else {
      // Fakes without removeItem: an unparseable value reads back as "no backup".
      store.setItem(PROJECTS_BACKUP_KEY, "");
    }
  } catch {
    // Storage may be blocked; there is nothing else to clear.
  }
}

function isRecoveryReason(value: unknown): value is ProjectRecoveryReason {
  return value === "delete" || value === "clear" || value === "reset" || value === "import";
}

function serializeRecovery(recovery: ProjectRecovery): string {
  return JSON.stringify({
    version: 1,
    reason: recovery.reason,
    projects: serializeProjectList(recovery.projects),
    context: {
      activeProjectId: recovery.context.activeProjectId,
      route: recovery.context.route,
      search: recovery.context.search,
    },
  });
}

/** Persist a recovery snapshot for shell destructive actions. Best effort. */
export function saveRecovery(
  recovery: ProjectRecovery,
  storage?: KeyValueStorage,
): boolean {
  const store = storage ?? browserStorage();
  if (!store) return false;
  try {
    store.setItem(PROJECTS_RECOVERY_KEY, serializeRecovery(recovery));
    return true;
  } catch {
    return false;
  }
}

/**
 * Persist a reconciled recovery snapshot. If the write fails, drop any older
 * persisted snapshot so a reload cannot rehydrate a stale workspace and report
 * whether the updated snapshot is persisted.
 */
export function persistRecovery(
  recovery: ProjectRecovery,
  storage?: KeyValueStorage,
): boolean {
  if (saveRecovery(recovery, storage)) return true;
  clearRecovery(storage);
  return false;
}

/**
 * Load a recovery snapshot. Returns `null` when missing, malformed, wrong-version
 * or containing invalid project rows; an empty `projects` list is valid.
 */
export function loadRecovery(storage?: KeyValueStorage): ProjectRecovery | null {
  const store = storage ?? browserStorage();
  if (!store) return null;

  let raw: string | null;
  try {
    raw = store.getItem(PROJECTS_RECOVERY_KEY);
  } catch {
    return null;
  }
  if (raw === null || raw === "") return null;

  // Parse/shape/row failures are discarded from storage so a corrupt key cannot
  // keep re-surfacing on every reload; a storage read failure is left alone.
  const invalid = (): null => {
    clearRecovery(store);
    return null;
  };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return invalid();
  }
  if (!isRecord(parsed)) return invalid();
  if (parsed.version !== 1) return invalid();
  if (!isRecoveryReason(parsed.reason)) return invalid();
  if (!Array.isArray(parsed.projects)) return invalid();
  if (parsed.projects.length > MAX_PROJECTS) return invalid();

  const context = parsed.context;
  if (!isRecord(context)) return invalid();
  const { activeProjectId, route, search } = context;
  if (activeProjectId !== null && typeof activeProjectId !== "string") return invalid();
  if (typeof route !== "string" || typeof search !== "string") return invalid();

  const projects: Project[] = [];
  const seen = new Set<string>();
  for (const row of parsed.projects) {
    const project = normalizeStoredProject(row);
    if (!project || seen.has(project.id)) return invalid();
    seen.add(project.id);
    projects.push(project);
  }

  return {
    version: 1,
    reason: parsed.reason,
    projects,
    context: { activeProjectId, route, search },
  };
}

export function clearRecovery(storage?: KeyValueStorage): void {
  const store = storage ?? browserStorage();
  if (!store) return;
  try {
    const removable = store as KeyValueStorage & { removeItem?: (key: string) => void };
    if (typeof removable.removeItem === "function") {
      removable.removeItem(PROJECTS_RECOVERY_KEY);
    } else {
      // Fakes without removeItem: an unparseable value reads back as "no recovery".
      store.setItem(PROJECTS_RECOVERY_KEY, "");
    }
  } catch {
    // Storage may be blocked; there is nothing else to clear.
  }
}

/**
 * Validate raw imported data. Accepts a bare array or the export envelope
 * `{ projects: [...] }`. Any invalid entry rejects the whole file.
 */
export function validateImportedProjects(raw: unknown): ImportResult {
  const items = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.projects)
      ? raw.projects
      : null;
  if (!items) return { ok: false, errors: [{ code: "notArray" }] };
  if (items.length === 0) return { ok: false, errors: [{ code: "empty" }] };
  if (items.length > MAX_PROJECTS) return { ok: false, errors: [{ code: "tooMany" }] };

  const projects: Project[] = [];
  const seen = new Set<string>();
  const errors: ImportValidationError[] = [];

  items.forEach((item: unknown, index: number) => {
    const project = normalizeImportedProject(item);
    if (!project) {
      errors.push({ code: "invalidProject", index });
      return;
    }
    if (seen.has(project.id)) {
      errors.push({ code: "duplicateId", index });
      return;
    }
    seen.add(project.id);
    projects.push(project);
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, projects };
}

/** Parse JSON text (leading BOM allowed) and validate it as a project list. */
export function parseImportedProjects(text: string): ImportResult {
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { ok: false, errors: [{ code: "invalidJson" }] };
  }
  return validateImportedProjects(parsed);
}

export function buildProjectsExport(
  projects: readonly Project[],
  appVersion: string,
  now: Date | string = new Date(),
): ProjectsExport {
  const date = now instanceof Date ? now : new Date(now);
  return {
    app: "MECHVERSE",
    version: appVersion,
    exportedAt: date.toISOString(),
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      module: p.module,
      updatedAt: p.updatedAt,
      status: p.status,
      ...(p.workspace ? { workspace: p.workspace } : {}),
    })),
  };
}

/** Byte length of the JSON actually written to storage for these projects. */
export function projectStorageBytes(projects: readonly Project[]): number {
  return new TextEncoder().encode(serializeProjects(projects)).length;
}

/** Human-readable byte size, e.g. `0 B`, `1.2 KB`, `1.0 MB`. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const wholeBytes = Math.round(bytes);
  if (wholeBytes < 1024) return `${wholeBytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  for (let i = 0; i < units.length; i += 1) {
    const rounded = Math.round(value * 10) / 10;
    if (rounded < 1024 || i === units.length - 1) return `${rounded.toFixed(1)} ${units[i]}`;
    // Rounding pushed this unit to 1024.0; promote using the rounded value so
    // e.g. 1048575 bytes becomes "1.0 MB" rather than "1024.0 KB".
    value = rounded / 1024;
  }
  return `${value.toFixed(1)} GB`;
}
