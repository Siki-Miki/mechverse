import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity, ArrowUpRight, Atom, BookOpen, Boxes, Check,
  CircleHelp, Command, Cpu, Download, FileText, FolderOpen, Gauge, Info, LayoutDashboard,
  Menu, Pencil, Plus, RotateCcw, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles,
  Trash2, TriangleAlert, Upload, Workflow, X, Zap
} from "lucide-react";
import MechLabWorkspace, {
  type SaveWorkspaceResult,
  type WorkspaceStatus,
} from "./features/mechlab/components/MechLabWorkspace";
import {
  MAX_WORKSPACE_SNAPSHOT_BYTES,
  workspaceSnapshotBytes,
  type MechLabWorkspaceSnapshot,
} from "./features/mechlab/lib/workspaceSnapshot";
import SettingsPage, { APP_VERSION } from "./components/SettingsPage";
import { useI18n, type Translate, type TranslationKey } from "./i18n/I18nContext";
import LanguageToggle from "./i18n/LanguageToggle";
import { trapTabTarget } from "./lib/focusTrap";
import { DEFAULT_PAGE, parseHash, toHash } from "./lib/hashRoute";
import { formatProjectDate } from "./lib/projectDates";
import {
  MAX_IMPORT_BYTES, MAX_NAME_LENGTH, MAX_PROJECTS, PROJECT_STATUSES,
  buildProjectsExport, clearBackup, clearRecovery, loadBackup, loadProjects, loadRecovery,
  mergeDirtyWorkspaceIntoRecovery, parseImportedProjects, persistRecovery, projectStorageBytes,
  saveBackup, saveProjects, saveRecovery, updateRecoveryProjectWorkspace,
  type ImportErrorCode, type Project, type ProjectRecovery, type ProjectRecoveryReason,
  type ProjectStatus
} from "./lib/projectsStorage";
import type { NoticeIcon, NoticeInput, NoticeTone } from "./lib/notices";

type Notice = {
  message: string;
  tone: NoticeTone;
  icon: NoticeIcon;
  action?: { label: string; onClick: () => void };
  scope?: NoticeInput["scope"];
};

const NOTICE_ICONS: Record<NoticeIcon, typeof Info> = {
  info: Info,
  plus: Plus,
  edit: Pencil,
  trash: Trash2,
  reset: RotateCcw,
  upload: Upload,
  check: Check,
  book: BookOpen,
  alert: TriangleAlert,
};

function NoticeGlyph({ icon }: { icon: NoticeIcon }) {
  const Icon = NOTICE_ICONS[icon];
  return <Icon size={16} aria-hidden="true" />;
}

type ImportFailure = ImportErrorCode | "fileTooLarge" | "unreadable";

const IMPORT_ERROR_KEYS: Record<ImportFailure, TranslationKey> = {
  invalidJson: "settings.import.errors.invalidJson",
  notArray: "settings.import.errors.notArray",
  empty: "settings.import.errors.empty",
  tooMany: "settings.import.errors.tooMany",
  invalidProject: "settings.import.errors.invalidProject",
  duplicateId: "settings.import.errors.duplicateId",
  fileTooLarge: "settings.import.errors.fileTooLarge",
  unreadable: "settings.import.errors.unreadable"
};

function demoProjects(t: Translate): Project[] {
  return [
    { id: "MV-001", name: t("demo.beam"), module: "MechLab", updatedAt: "2026-12-25T09:00:00.000Z", status: "In progress" },
    { id: "MV-002", name: t("demo.stressStrain"), module: "MaterialLab", updatedAt: "2026-12-24T09:00:00.000Z", status: "Draft" },
    { id: "MV-003", name: t("demo.statics"), module: "MechLab", updatedAt: "2026-12-18T09:00:00.000Z", status: "Draft" }
  ];
}

function backupAvailable() {
  const backup = loadBackup();
  return backup !== null && backup.length > 0;
}

const modules = [
  { key: "mechlab", name: "MechLab", icon: Workflow, state: "available", accent: "blue" },
  { key: "materiallab", name: "MaterialLab", icon: Boxes, state: "soon", accent: "violet" },
  { key: "designlab", name: "DesignLab", icon: Atom, state: "soon", accent: "cyan" },
  { key: "circuitlab", name: "CircuitLab", icon: Zap, state: "soon", accent: "amber" },
  { key: "mathlab", name: "MathLab", icon: Gauge, state: "soon", accent: "green" },
  { key: "simulationlab", name: "SimulationLab", icon: Cpu, state: "soon", accent: "pink" }
] as const;

const labPlans: Record<string, readonly TranslationKey[]> = {
  materiallab: ["placeholder.labs.materiallab.cap1", "placeholder.labs.materiallab.cap2", "placeholder.labs.materiallab.cap3"],
  designlab: ["placeholder.labs.designlab.cap1", "placeholder.labs.designlab.cap2", "placeholder.labs.designlab.cap3"],
  circuitlab: ["placeholder.labs.circuitlab.cap1", "placeholder.labs.circuitlab.cap2", "placeholder.labs.circuitlab.cap3"],
  mathlab: ["placeholder.labs.mathlab.cap1", "placeholder.labs.mathlab.cap2", "placeholder.labs.mathlab.cap3"],
  simulationlab: ["placeholder.labs.simulationlab.cap1", "placeholder.labs.simulationlab.cap2", "placeholder.labs.simulationlab.cap3"]
};

const twoDigit = (n: number) => String(n).padStart(2, "0");
const availableModules = modules.filter(m => m.state === "available").length;

function breadcrumbLabel(active: string, t: Translate) {
  if (active === "Overview") return t("breadcrumbs.overview");
  if (active === "My Projects") return t("breadcrumbs.myProjects");
  if (active === "Settings") return t("sidebar.settings");
  return active;
}

function projectStatusLabel(status: ProjectStatus, t: Translate) {
  return status === "Draft" ? t("projects.status.draft") : t("projects.status.inProgress");
}

export default function App() {
  const { t, language } = useI18n();
  const [projects, setProjects] = useState<Project[]>(() => loadProjects() ?? demoProjects(t));
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [workspaceDirty, setWorkspaceDirty] = useState(false);
  const workspaceStatusRef = useRef<WorkspaceStatus | null>(null);
  const leaveGuardRef = useRef<(target: string) => { blocked: boolean; message?: string }>(
    () => ({ blocked: false }),
  );
  const [active, setActive] = useState<string>(() => parseHash(window.location.hash, modules) ?? DEFAULT_PAGE);
  const [showCreate, setShowCreate] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [editing, setEditing] = useState<Project | null>(null);
  const [editName, setEditName] = useState("");
  const [editModule, setEditModule] = useState("");
  const [editStatus, setEditStatus] = useState<ProjectStatus>("Draft");
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [search, setSearch] = useState("");
  const [justCreatedId, setJustCreatedId] = useState<string | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocusOnCloseRef = useRef(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const recoveryRef = useRef<ProjectRecovery | null>(null);
  const restoreRecoveryRef = useRef<() => void>(() => {});
  const recoveryHydratedRef = useRef(false);
  const [settingsConfirm, setSettingsConfirm] = useState<"clear" | "reset" | null>(null);
  const [pendingImport, setPendingImport] = useState<Project[] | null>(null);
  const [importError, setImportError] = useState<ImportFailure | null>(null);
  const [hasBackup, setHasBackup] = useState(backupAvailable);
  const [toastPaused, setToastPaused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Reset the hover/focus pause whenever a new notice replaces the current one
  // (e.g. clicking Undo swaps the action toast for a plain one).
  useEffect(() => {
    setToastPaused(false);
  }, [notice]);

  // Workspace toast Undo applies to the workspace being edited, so drop it when
  // navigating or switching the active project.
  useEffect(() => {
    setNotice(previous => (previous?.scope === "workspace" ? null : previous));
  }, [active, activeProjectId]);

  // Notice Undo handlers are stored in state; always invoke the latest render's
  // restoreRecovery so it sees live route, project and dirty-workspace state.
  useEffect(() => {
    restoreRecoveryRef.current = restoreRecovery;
  });

  // Rehydrate a persisted shell recovery snapshot once on mount (ref guards
  // StrictMode's double effect) so Undo survives a reload. Dismissing or
  // replacing this notice clears the storage key through the normal notice flow.
  useEffect(() => {
    if (recoveryHydratedRef.current) return;
    recoveryHydratedRef.current = true;
    if (recoveryRef.current) return;
    const stored = loadRecovery();
    if (!stored) return;
    const message =
      stored.reason === "delete"
        ? t("toasts.deleted")
        : stored.reason === "clear"
          ? t("toasts.clearedAll")
          : stored.reason === "reset"
            ? t("toasts.resetDemo")
            : t("toasts.imported", { count: projects.length });
    const tone: NoticeTone =
      stored.reason === "delete" || stored.reason === "clear" ? "neutral" : "info";
    const icon: NoticeIcon =
      stored.reason === "delete" || stored.reason === "clear"
        ? "trash"
        : stored.reason === "reset"
          ? "reset"
          : "upload";
    recoveryRef.current = stored;
    showNotice(
      {
        message,
        tone,
        icon,
        action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
      },
      { keepRecovery: true },
    );
  }, []);

  // Briefly highlight a freshly created project row, then drop the marker.
  useEffect(() => {
    if (!justCreatedId) return;
    const timer = window.setTimeout(() => setJustCreatedId(null), 3200);
    return () => window.clearTimeout(timer);
  }, [justCreatedId]);

  // Toasts with an action (Undo) stay until dismissed so keyboard users can
  // reach them. Plain toasts auto-dismiss after 3.2s, paused while hovered or
  // focused; the timer restarts on leave/blur and is cleared on unmount.
  useEffect(() => {
    if (!notice || notice.action || toastPaused) return;
    const timer = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [notice, toastPaused]);

  // Closes the mobile drawer and records whether focus should return to the
  // menu button (false when Help takes over focus or desktop resize hides it).
  function closeMobileNav(restoreFocus = true) {
    restoreFocusOnCloseRef.current = restoreFocus;
    setMobileNav(false);
  }

  // Escape closes only the top-most open dialog (delete confirm wins); the
  // mobile drawer sits at the bottom of the stack.
  useEffect(() => {
    if (!showCreate && !editing && !deleting && !pendingImport && !settingsConfirm && !helpOpen && !mobileNav) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (deleting) setDeleting(null);
      else if (editing) setEditing(null);
      else if (pendingImport) setPendingImport(null);
      else if (settingsConfirm) setSettingsConfirm(null);
      else if (helpOpen) setHelpOpen(false);
      else if (showCreate) setShowCreate(false);
      else if (mobileNav) closeMobileNav(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate, editing, deleting, pendingImport, settingsConfirm, helpOpen, mobileNav]);

  // Mobile drawer: move focus inside, trap Tab at the boundaries and restore
  // focus to the menu button when the drawer closes with restore enabled.
  useEffect(() => {
    if (!mobileNav) return;
    const sidebar = sidebarRef.current;
    if (!sidebar) return;

    const focusables = () =>
      Array.from(
        sidebar.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0);

    const items = focusables();
    const closeButton = sidebar.querySelector<HTMLElement>(".mobile-close");
    const initial = closeButton && closeButton.getClientRects().length > 0 ? closeButton : items[0];
    initial?.focus({ preventScroll: true });

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const currentIndex = list.indexOf(document.activeElement as HTMLElement);
      if (currentIndex < 0 && sidebar?.contains(document.activeElement)) return;
      const targetIndex = trapTabTarget(currentIndex, list.length, e.shiftKey);
      if (targetIndex === null) return;
      e.preventDefault();
      list[targetIndex]?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (restoreFocusOnCloseRef.current) {
        const menu = menuButtonRef.current;
        if (menu && menu.getClientRects().length > 0) menu.focus({ preventScroll: true });
      }
      restoreFocusOnCloseRef.current = true;
    };
  }, [mobileNav]);

  // Resizing to the desktop layout dismisses the drawer without sending focus
  // back to the now-hidden menu button; focus inside the drawer lands on the
  // persistent desktop sidebar instead.
  useEffect(() => {
    if (!mobileNav) return;
    const desktop = window.matchMedia("(min-width:761px)");
    function onChange(event: MediaQueryListEvent) {
      if (!event.matches) return;
      const sidebar = sidebarRef.current;
      const focusWasInDrawer = !!sidebar && sidebar.contains(document.activeElement);
      closeMobileNav(false);
      if (focusWasInDrawer && sidebar) {
        // At the moment the media query flips, the drawer's visibility
        // transition can still leave the desktop sidebar unfocusable for a
        // frame or two; retry briefly until focus lands (or focus moves
        // elsewhere first).
        let attempt = 0;
        const focusDesktopSidebar = () => {
          const target = sidebar.querySelector<HTMLElement>(".nav-item.active")
            ?? sidebar.querySelector<HTMLElement>(".nav-item")
            ?? sidebar;
          target.focus({ preventScroll: true });
          if (document.activeElement === target || attempt >= 20) return;
          if (!sidebar.contains(document.activeElement)) return;
          attempt += 1;
          window.requestAnimationFrame(focusDesktopSidebar);
        };
        focusDesktopSidebar();
      }
    }
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, [mobileNav]);

  const activeProject = useMemo(
    () => projects.find(p => p.id === activeProjectId && p.module === "MechLab") ?? null,
    [activeProjectId, projects],
  );

  // Clear a stale selection when its project is deleted, cleared, imported over
  // or edited to another module.
  useEffect(() => {
    if (activeProjectId === null) return;
    if (projects.some(p => p.id === activeProjectId && p.module === "MechLab")) return;
    setActiveProjectId(null);
  }, [activeProjectId, projects]);

  // Warn before closing/reloading while the MechLab workspace has unsaved changes.
  useEffect(() => {
    if (!workspaceDirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [workspaceDirty]);

  // Latest leave-guard for hash navigation (browser back/forward, manual hash edits).
  useEffect(() => {
    leaveGuardRef.current = (target: string) => {
      if (active !== "MechLab" || target === "MechLab" || !activeProject) {
        return { blocked: false };
      }
      const status = workspaceStatusRef.current;
      if (!status?.dirty) return { blocked: false };
      const result = saveWorkspaceToProject(status.snapshot);
      if (result === "saved") return { blocked: false };
      return {
        blocked: true,
        message:
          result === "tooLarge"
            ? t("mechlab.project.tooLarge")
            : t("toasts.saveFailed"),
      };
    };
  });

  // Keep the document title and meta description in sync with the active page and language.
  useEffect(() => {
    document.title = t("meta.title", { page: breadcrumbLabel(active, t) });
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", t("meta.description"));
  }, [active, t]);

  // Keep the active page in sync with the URL hash (deep links, back/forward, manual edits).
  useEffect(() => {
    function syncFromHash() {
      const next = parseHash(window.location.hash, modules) ?? DEFAULT_PAGE;
      const canonical = toHash(next, modules);
      if (window.location.hash !== canonical) window.history.replaceState(null, "", canonical);
      if (next === active) return;
      const guard = leaveGuardRef.current(next);
      if (guard.blocked) {
        // Keep the user on MechLab and restore its canonical URL.
        window.history.replaceState(null, "", toHash("MechLab", modules));
        if (guard.message) {
          showWorkspaceSaveFailure(guard.message);
        }
        return;
      }
      setActive(next);
      closeMobileNav(true);
      setImportError(null);
      setShowCreate(false); setEditing(null); setDeleting(null);
      setSettingsConfirm(null); setPendingImport(null); setHelpOpen(false);
    }
    syncFromHash();
    window.addEventListener("popstate", syncFromHash);
    window.addEventListener("hashchange", syncFromHash);
    return () => { window.removeEventListener("popstate", syncFromHash); window.removeEventListener("hashchange", syncFromHash); };
  }, [active]);

  const visibleProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return projects;
    return projects.filter(p =>
      p.name.toLowerCase().includes(query) ||
      p.id.toLowerCase().includes(query) ||
      p.module.toLowerCase().includes(query)
    );
  }, [projects, search]);

  const storageBytes = useMemo(() => projectStorageBytes(projects), [projects]);

  // Navigation always closes the mobile drawer and records the route in the URL hash.
  function goTo(name: string) {
    if (active === "MechLab" && name !== "MechLab" && activeProject) {
      const status = workspaceStatusRef.current;
      if (status?.dirty) {
        // Auto-save on leaving; cancel navigation when the workspace cannot be saved.
        const result = saveWorkspaceToProject(status.snapshot);
        if (result !== "saved") {
          showWorkspaceSaveFailure(
            result === "tooLarge"
              ? t("mechlab.project.tooLarge")
              : t("toasts.saveFailed"),
          );
          return;
        }
      }
    }
    const route = toHash(name, modules);
    setActive(parseHash(route, modules) ?? DEFAULT_PAGE);
    closeMobileNav(true);
    setImportError(null);
    if (window.location.hash !== route) window.history.pushState(null, "", route);
  }

  function clearRecoverySlot() {
    recoveryRef.current = null;
    clearRecovery();
  }

  function showNotice(
    input: string | NoticeInput | null,
    options: { keepRecovery?: boolean } = {},
  ) {
    if (!options.keepRecovery) clearRecoverySlot();
    if (input === null || input === "") {
      setNotice(null);
      return;
    }
    if (typeof input === "string") {
      if (!input) {
        setNotice(null);
        return;
      }
      setNotice({ message: input, tone: "info", icon: "info" });
      return;
    }
    if (!input.message) {
      setNotice(null);
      return;
    }
    setNotice({
      message: input.message,
      tone: input.tone ?? "info",
      icon: input.icon ?? "info",
      action: input.action,
      scope: input.scope,
    });
  }

  function notify(input: string | NoticeInput | null) {
    if (input === null) {
      // Workspace content edits only clear a stale workspace toast; a shell
      // Undo (e.g. import) stays available until dismissed or replaced.
      setNotice(previous => (previous?.scope === "workspace" ? null : previous));
      return;
    }
    showNotice(input);
  }

  // A failed workspace save can block navigation while a shell Undo is still
  // pending; keep that recovery snapshot and offer a retry instead of clearing it.
  function showWorkspaceSaveFailure(message: string) {
    if (!recoveryRef.current) {
      notify({ message, tone: "danger", icon: "alert" });
      return;
    }
    showNotice(
      {
        message,
        tone: "danger",
        icon: "alert",
        action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
      },
      { keepRecovery: true },
    );
  }

  function dismissNotice() {
    clearRecoverySlot();
    setNotice(null);
  }

  function persist(next: Project[]): boolean {
    setProjects(next);
    return saveProjects(next);
  }

  // Write-first commit for destructive, import and restore paths: state only
  // changes once storage accepted the write.
  function commitProjects(next: Project[]): boolean {
    if (!saveProjects(next)) return false;
    setProjects(next);
    return true;
  }

  function captureRecovery(reason: ProjectRecoveryReason): ProjectRecovery {
    const recovery: ProjectRecovery = {
      version: 1,
      reason,
      projects: projects.map(project => ({ ...project })),
      context: { activeProjectId, route: active, search },
    };
    recoveryRef.current = recovery;
    // Best effort: when storage is full/blocked the in-memory Undo still works.
    saveRecovery(recovery);
    return recovery;
  }

  function saveWorkspaceToProject(snapshot: MechLabWorkspaceSnapshot): SaveWorkspaceResult {
    if (!activeProject) return "failed";
    if (workspaceSnapshotBytes(snapshot) > MAX_WORKSPACE_SNAPSHOT_BYTES) return "tooLarge";
    const updatedAt = new Date().toISOString();
    const next = projects.map(p =>
      p.id === activeProject.id
        ? { ...p, workspace: snapshot, updatedAt }
        : p,
    );
    // Only reflect the save in state once storage accepted it, otherwise the
    // workspace would look saved (dirty false) while the write failed.
    if (!saveProjects(next)) return "failed";
    setProjects(next);
    // Keep a pending shell Undo in sync with this auto-save so restoring it
    // cannot revert the project to an older workspace snapshot.
    const updatedRecovery = updateRecoveryProjectWorkspace(
      recoveryRef.current,
      activeProject.id,
      snapshot,
      updatedAt,
    );
    if (updatedRecovery) {
      if (persistRecovery(updatedRecovery)) {
        recoveryRef.current = updatedRecovery;
      } else {
        // A stale persisted recovery would rehydrate the older workspace after
        // a reload; drop both the persisted snapshot and the in-memory slot.
        recoveryRef.current = null;
      }
    }
    return "saved";
  }

  function handleWorkspaceStatusChange(status: WorkspaceStatus | null) {
    workspaceStatusRef.current = status;
    setWorkspaceDirty(Boolean(status?.dirty));
  }

  function openInMechLab(project: Project) {
    setActiveProjectId(project.id);
    goTo("MechLab");
  }

  function createProject() {
    const name = projectName.trim().slice(0, MAX_NAME_LENGTH);
    if (!name) return;
    const id = `MV-${String(Date.now()).slice(-5)}`;
    const next = [{ id, name, module: "MechLab", updatedAt: new Date().toISOString(), status: "Draft" as const }, ...projects];
    const saved = persist(next);
    setSearch("");
    setJustCreatedId(id);
    setProjectName("");
    setShowCreate(false);
    showNotice(
      saved
        ? { message: t("toasts.created"), tone: "info", icon: "plus" }
        : { message: t("toasts.saveFailed"), tone: "danger", icon: "alert" },
    );
  }

  function openEdit(project: Project) {
    setEditing(project);
    setEditName(project.name);
    setEditModule(project.module);
    setEditStatus(project.status);
  }

  function saveEdit() {
    if (!editing) return;
    const name = editName.trim().slice(0, MAX_NAME_LENGTH);
    if (!name) return;
    const saved = persist(projects.map(p => p.id === editing.id ? { ...p, name, module: editModule, status: editStatus, updatedAt: new Date().toISOString() } : p));
    setEditing(null);
    showNotice(
      saved
        ? { message: t("toasts.updated"), tone: "info", icon: "edit" }
        : { message: t("toasts.saveFailed"), tone: "danger", icon: "alert" },
    );
  }

  function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    const next = projects.filter(p => p.id !== target.id);
    captureRecovery("delete");
    if (!commitProjects(next)) {
      showNotice({ message: t("toasts.saveFailed"), tone: "danger", icon: "alert" });
      return;
    }
    if (target.id === activeProjectId) setActiveProjectId(null);
    if (!next.length) setSearch("");
    setEditing(null);
    setDeleting(null);
    showNotice({
      message: t("toasts.deleted"),
      tone: "neutral",
      icon: "trash",
      action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
    }, { keepRecovery: true });
  }

  function exportProjects() {
    const blob = new Blob([JSON.stringify(buildProjectsExport(projects, APP_VERSION), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "mechverse-projects.json"; a.click();
    URL.revokeObjectURL(url);
  }

  function clearAllProjects() {
    captureRecovery("clear");
    if (!commitProjects([])) {
      showNotice({ message: t("toasts.saveFailed"), tone: "danger", icon: "alert" });
      return;
    }
    setActiveProjectId(null);
    setSearch("");
    setSettingsConfirm(null);
    setEditing(null);
    setDeleting(null);
    showNotice({
      message: t("toasts.clearedAll"),
      tone: "neutral",
      icon: "trash",
      action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
    }, { keepRecovery: true });
  }

  function resetDemoProjects() {
    captureRecovery("reset");
    if (!commitProjects(demoProjects(t))) {
      showNotice({ message: t("toasts.saveFailed"), tone: "danger", icon: "alert" });
      return;
    }
    setActiveProjectId(null);
    setSearch("");
    setSettingsConfirm(null);
    setEditing(null);
    setDeleting(null);
    showNotice({
      message: t("toasts.resetDemo"),
      tone: "info",
      icon: "reset",
      action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
    }, { keepRecovery: true });
  }

  function restorePreviousProjects() {
    const backup = loadBackup();
    if (!backup || backup.length === 0) {
      setHasBackup(false);
      return;
    }
    if (!commitProjects(backup)) {
      setHasBackup(true);
      showNotice({ message: t("toasts.undoFailed"), tone: "danger", icon: "alert" });
      return;
    }
    clearBackup();
    setHasBackup(false);
    setActiveProjectId(null);
    setSearch("");
    setEditing(null);
    setDeleting(null);
    setShowCreate(false);
    setPendingImport(null);
    setSettingsConfirm(null);
    showNotice({ message: t("toasts.restored"), tone: "success", icon: "check" });
  }

  function restoreRecovery() {
    const recovery = recoveryRef.current ?? loadRecovery();
    if (!recovery) return;
    const isImport = recovery.reason === "import";
    const status = workspaceStatusRef.current;
    // A shell Undo can fire while a project-linked MechLab workspace has
    // unsaved edits. Keep those edits by merging the live snapshot into the
    // recovered project before the undo restores the list/route; an oversized
    // snapshot blocks the undo instead of silently dropping the workspace.
    const workspace =
      active === "MechLab" && activeProject && status?.dirty
        ? {
            projectId: activeProject.id,
            dirty: status.dirty,
            snapshot: status.snapshot,
          }
        : null;
    const merged = mergeDirtyWorkspaceIntoRecovery(
      recovery.projects,
      workspace,
      new Date().toISOString(),
    );
    if (!merged.ok) {
      // Keep the recovery slot so the user can trim the workspace and retry Undo.
      showNotice(
        {
          message: t("mechlab.project.tooLarge"),
          tone: "danger",
          icon: "alert",
          action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
        },
        { keepRecovery: true },
      );
      return;
    }
    if (!commitProjects(merged.projects)) {
      showNotice(
        {
          message: t(merged.merged ? "toasts.saveFailed" : "toasts.undoFailed"),
          tone: "danger",
          icon: "alert",
          action: { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() },
        },
        { keepRecovery: true },
      );
      return;
    }
    const restoredRoute =
      parseHash(toHash(recovery.context.route, modules), modules) ?? DEFAULT_PAGE;
    setActive(restoredRoute);
    const routeHash = toHash(restoredRoute, modules);
    if (window.location.hash !== routeHash) window.history.pushState(null, "", routeHash);
    setActiveProjectId(recovery.context.activeProjectId);
    setSearch(recovery.context.search);
    setEditing(null);
    setDeleting(null);
    setShowCreate(false);
    setPendingImport(null);
    setSettingsConfirm(null);
    setHelpOpen(false);
    setImportError(null);
    closeMobileNav(true);
    if (isImport) {
      clearBackup();
      setHasBackup(false);
    }
    clearRecoverySlot();
    showNotice({
      message: t(isImport ? "toasts.importUndone" : "toasts.restored"),
      tone: "success",
      icon: "check",
    });
  }

  function applyImport(next: Project[], hadProjects: boolean) {
    const recovery = hadProjects ? captureRecovery("import") : null;
    if (hadProjects) {
      const backupSaved = saveBackup(projects);
      setHasBackup(backupSaved || backupAvailable());
    } else {
      clearBackup();
      setHasBackup(false);
    }
    if (!commitProjects(next)) {
      showNotice({ message: t("toasts.saveFailed"), tone: "danger", icon: "alert" });
      return;
    }
    setActiveProjectId(null);
    setPendingImport(null);
    setSearch("");
    setEditing(null);
    setDeleting(null);
    setShowCreate(false);
    const canUndo = recovery !== null;
    showNotice({
      message: t("toasts.imported", { count: next.length }),
      tone: "info",
      icon: "upload",
      action: canUndo
        ? { label: t("common.undo"), onClick: () => restoreRecoveryRef.current() }
        : undefined
    }, { keepRecovery: canUndo });
  }

  async function importProjectsFile(file: File) {
    setImportError(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError("fileTooLarge");
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportError("unreadable");
      return;
    }
    const result = parseImportedProjects(text);
    if (!result.ok) {
      setImportError(result.errors[0]?.code ?? "invalidJson");
      return;
    }
    setImportError(null);
    if (projects.length > 0) {
      setPendingImport(result.projects);
    } else {
      applyImport(result.projects, false);
    }
  }

  const importErrorMessage = importError
    ? t(IMPORT_ERROR_KEYS[importError], importError === "tooMany" ? { max: MAX_PROJECTS } : undefined)
    : null;

  const settingsDialog = settingsConfirm === "clear" ? {
    kicker: t("settingsConfirm.clear.kicker"),
    title: t("settingsConfirm.clear.title"),
    body: t("settingsConfirm.clear.body"),
    submit: t("settingsConfirm.clear.submit"),
    confirm: clearAllProjects,
    icon: <Trash2 size={15} />
  } : settingsConfirm === "reset" ? {
    kicker: t("settingsConfirm.reset.kicker"),
    title: t("settingsConfirm.reset.title"),
    body: t("settingsConfirm.reset.body"),
    submit: t("settingsConfirm.reset.submit"),
    confirm: resetDemoProjects,
    icon: <RotateCcw size={15} />
  } : null;

  function projectTable(list: Project[], emptyMessage: string, emptyAction?: ReactNode) {
    return (
      <div className="project-table"><div className="table-head"><span>{t("projects.columns.name")}</span><span>{t("projects.columns.module")}</span><span>{t("projects.columns.updated")}</span><span>{t("projects.columns.status")}</span><span/></div>
        {list.length ? list.map(p => <div className={`project-row ${p.id === justCreatedId ? "is-new" : ""}`} key={p.id}><div className="project-name"><div className="file-icon"><FileText size={16}/></div><div><strong>{p.name}</strong><div className="project-meta"><small>{p.id}</small>{p.workspace && <span className="project-workspace-badge">{t("projects.workspaceBadge")}</span>}</div></div></div><span className="project-module">{p.module}</span><span className="project-date">{formatProjectDate(p.updatedAt, language, t)}</span><span><i className={`status-pill ${p.status === "Draft" ? "draft" : ""}`}>{projectStatusLabel(p.status, t)}</i></span><div className="row-actions">{p.module === "MechLab" && <button type="button" className="row-action" aria-label={t("projects.openInMechLabAria", { name: p.name })} data-tooltip={t("projects.openInMechLab")} onClick={() => openInMechLab(p)}><Workflow size={15}/></button>}<button type="button" className="row-action" aria-label={t("projects.editAria", { name: p.name })} data-tooltip={t("projects.edit")} onClick={() => openEdit(p)}><Pencil size={15}/></button></div></div>) : <div className="empty-state"><div>{emptyMessage}</div>{emptyAction}</div>}
      </div>
    );
  }

  const activeModule = modules.find(m => m.name === active);
  const labCapabilities = activeModule ? labPlans[activeModule.key] : undefined;
  const soonCount = modules.filter(m => m.state === "soon").length;

  function renderModuleCard(m: (typeof modules)[number], i: number) {
    const available = m.state === "available";
    return (
      <button key={m.name} className={`module-card ${available ? "" : "module-disabled"}`} onClick={() => available ? goTo(m.name) : notify(t("laboratories.modulePlanned", { name: m.name }))}>
        <div className={`module-icon ${m.accent}`}><m.icon size={20}/></div>
        <div className="module-index">{twoDigit(i+1)}</div>
        <h4>{m.name}</h4>
        <p>{t(`laboratories.items.${m.key}.description`)}</p>
        <div className="module-bottom"><span className={available ? "available" : ""}>{available && <span className="tiny-live"/>}{available ? t("laboratories.available") : t("laboratories.comingSoon")}</span><ArrowUpRight size={15}/></div>
      </button>
    );
  }

  return (
    <div className="app-shell">
      {mobileNav && <button type="button" className="mobile-scrim" tabIndex={-1} aria-hidden="true" onClick={() => closeMobileNav(true)} />}
      <aside
        id="app-sidebar"
        ref={sidebarRef}
        className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}
        role={mobileNav ? "dialog" : undefined}
        aria-modal={mobileNav ? true : undefined}
        aria-label={mobileNav ? t("sidebar.navigationLabel") : undefined}
        tabIndex={mobileNav ? -1 : undefined}
      >
        <div className="brand">
          <div className="brand-mark"><Activity size={21} strokeWidth={2.5} /></div>
          <div className="brand-copy"><div className="brand-name">MECH<span>VERSE</span></div><div className="brand-sub">{t("sidebar.brandSubtitle")}</div></div>
          <button type="button" className="icon-btn mobile-close" aria-label={t("sidebar.closeMenu")} onClick={() => closeMobileNav(true)}><X size={18}/></button>
        </div>

        <div className="workspace-switch"><div className="workspace-avatar">M</div><div className="workspace-copy"><strong>{t("sidebar.workspaceName")}</strong><span>{t("sidebar.workspaceEdition")}</span></div></div>

        <div className="sidebar-nav" tabIndex={-1}>
          <div className="nav-label">{t("sidebar.workspaceSection")}</div>
          <nav className="nav-list">
            <button className={`nav-item ${active === "Overview" ? "active" : ""}`} aria-current={active === "Overview" ? "page" : undefined} onClick={() => goTo("Overview")}><LayoutDashboard size={17}/>{t("sidebar.overview")}</button>
            <button className={`nav-item ${active === "My Projects" ? "active" : ""}`} aria-current={active === "My Projects" ? "page" : undefined} onClick={() => goTo("My Projects")}><FolderOpen size={17}/>{t("sidebar.myProjects")}<span className="nav-count">{projects.length}</span></button>
          </nav>

          <div className="nav-label module-label">{t("sidebar.labsSection")}</div>
          <nav className="nav-list">
            {modules.map(m => <button key={m.name} className={`nav-item ${active === m.name ? "active" : ""}`} aria-current={active === m.name ? "page" : undefined} onClick={() => goTo(m.name)}><m.icon size={17}/>{m.name}{m.state === "soon" && <span className="soon-dot"/>}</button>)}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><strong>{t("sidebar.helpTitle")}</strong><p>{t("sidebar.helpBody")}</p><button type="button" onClick={() => { closeMobileNav(false); setHelpOpen(true); }}>{t("sidebar.helpCta")} <ArrowUpRight size={13}/></button></div>
          <button className={`nav-item ${active === "Settings" ? "active" : ""}`} aria-current={active === "Settings" ? "page" : undefined} onClick={() => goTo("Settings")}><Settings size={17}/>{t("sidebar.settings")}</button>
          <div className="user-row"><div className="user-avatar">ME</div><div className="user-copy"><strong>{t("sidebar.role")}</strong><span>{t("sidebar.plan")}</span></div><button className="icon-btn" aria-label={t("sidebar.preferences")} onClick={() => goTo("Settings")}><SlidersHorizontal size={16}/></button></div>
        </div>
      </aside>

      <main className="main-area" inert={mobileNav}>
        <header className="topbar">
          <div className="topbar-left"><button type="button" ref={menuButtonRef} className="icon-btn mobile-menu" aria-label={t("sidebar.openMenu")} aria-expanded={mobileNav} aria-controls="app-sidebar" onClick={() => setMobileNav(true)}><Menu size={19}/></button><div className="breadcrumb">{t("topbar.workspace")} <span>/</span> <strong>{breadcrumbLabel(active, t)}</strong></div></div>
          <div className="topbar-actions"><LanguageToggle /><div className="system-status"><span/> {t("topbar.allSystemsOperational")}</div><div className="top-avatar">ME</div></div>
        </header>

        <div className={`page-content ${active === "MechLab" ? "page-content-wide" : ""}`}>
          {active === "Overview" || active === "My Projects" ? <>
            <section className="welcome-row">
              <div><div className="eyebrow"><Sparkles size={13}/> {t("dashboard.eyebrow")}</div><h1>{active === "Overview" ? t("dashboard.titleOverview") : t("dashboard.titleProjects")}</h1><p className="muted">{t("dashboard.subtitle")}</p></div>
              <button className="primary-btn" onClick={() => setShowCreate(true)}><Plus size={17}/> {t("dashboard.newProject")}</button>
            </section>

            {active === "Overview" ? <>
              {projects.length === 0 && (
                <section className="onboarding-card" aria-labelledby="onboarding-title">
                  <div className="section-kicker">{t("onboarding.kicker")}</div>
                  <h3 id="onboarding-title">{t("onboarding.title")}</h3>
                  <ol className="onboarding-steps" role="list">
                    <li className="onboarding-step"><span className="onboarding-step-num">1</span><div><strong>{t("onboarding.steps.one.title")}</strong><p>{t("onboarding.steps.one.body")}</p></div></li>
                    <li className="onboarding-step"><span className="onboarding-step-num">2</span><div><strong>{t("onboarding.steps.two.title")}</strong><p>{t("onboarding.steps.two.body")}</p></div></li>
                    <li className="onboarding-step"><span className="onboarding-step-num">3</span><div><strong>{t("onboarding.steps.three.title")}</strong><p>{t("onboarding.steps.three.body")}</p></div></li>
                  </ol>
                  <div className="onboarding-actions">
                    <button className="outline-btn" onClick={() => setHelpOpen(true)}>{t("sidebar.helpCta")}</button>
                  </div>
                </section>
              )}
              <section className="hero-panel">
                <div className="hero-grid"/>
                <div className="hero-content"><div className="hero-tag"><span className="pulse"/> {t("hero.platform")} <span className="tag-divider"/> {t("hero.version")}</div><h2>{t("hero.titleLead")}<br/><span>{t("hero.titleHighlight")}</span> {t("hero.titleTail")}</h2><p>{t("hero.description")}</p><button className="outline-btn" onClick={() => goTo("MechLab")}>{t("hero.cta")} <ArrowUpRight size={16}/></button></div>
                <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core"><Activity size={46}/></div><div className="orbit-node node-a"/><div className="orbit-node node-b"/><div className="orbit-node node-c"/><div className="coordinate coord-x">X <span>04.82</span></div><div className="coordinate coord-y">Y <span>12.06</span></div></div>
                <div className="hero-footer"><span><ShieldCheck size={14}/> {t("hero.builtForPrecision")}</span><span>{t("hero.toolkit")}</span></div>
              </section>

              <section className="stats-grid">
                <div className="stat-card"><div className="stat-top"><span>{t("stats.totalProjects")}</span><FolderOpen size={17}/></div><div className="stat-value">{projects.length.toString().padStart(2,"0")}<span className="stat-trend"><ArrowUpRight size={13}/> {t("stats.workspace")}</span></div><div className="stat-foot">{t("stats.acrossWorkspace")}</div></div>
                <div className="stat-card"><div className="stat-top"><span>{t("stats.activeModules")}</span><Boxes size={17}/></div><div className="stat-value">{twoDigit(availableModules)}<span className="stat-trend neutral">{t("stats.ofModules", { total: twoDigit(modules.length) })}</span></div><div className="stat-foot">{t("stats.moreLabs")}</div></div>
                <div className="stat-card"><div className="stat-top"><span>{t("stats.workspaceStatus")}</span><Activity size={17}/></div><div className="stat-value status-value"><span className="live-dot"/>{t("stats.operational")}</div><div className="stat-foot">{t("stats.localReady")}</div></div>
              </section>

              <section className="section-block">
                <div className="section-heading"><div><div className="section-kicker">{t("laboratories.kicker")}</div><h3>{t("laboratories.title")}</h3></div><span className="section-meta">{t("laboratories.count", { count: twoDigit(modules.length) })}</span></div>
                <div className="module-grid labs-desktop">{modules.map(renderModuleCard)}</div>
                <div className="labs-mobile">
                  {modules.map((m, i) => (m.state === "available" ? renderModuleCard(m, i) : null))}
                  <details className="labs-more">
                    <summary>{t("laboratories.moreComingSoon", { count: soonCount })}</summary>
                    <div className="module-grid labs-more-grid">
                      {modules.map((m, i) => (m.state === "soon" ? renderModuleCard(m, i) : null))}
                    </div>
                  </details>
                </div>
              </section>

              <section className="section-block projects-section">
                <div className="section-heading"><div><div className="section-kicker">{t("projects.kicker")}</div><h3>{t("projects.title")}</h3></div><button className="text-btn" onClick={() => goTo("My Projects")}>{t("projects.viewAll")} <ArrowUpRight size={14}/></button></div>
                {projectTable(projects.slice(0, 4), t("projects.emptyNone"))}
              </section>
            </> : (
              <section className="projects-section">
                {projects.length > 0 && <div className="project-toolbar"><div className="search-box"><Search size={16}/><input aria-label={t("projects.searchLabel")} value={search} onChange={e => setSearch(e.target.value)} placeholder={t("projects.searchPlaceholder")}/></div><button className="outline-btn" onClick={exportProjects}><Download size={15}/> {t("projects.exportJson")}</button></div>}
                {projects.length === 0
                  ? projectTable(projects, t("projects.emptyNone"))
                  : projectTable(visibleProjects, t("projects.empty"), visibleProjects.length === 0 ? <button className="outline-btn" onClick={() => setSearch("")}>{t("projects.clearSearch")}</button> : undefined)}
              </section>
            )}
          </> : active === "MechLab" ? (
            <MechLabWorkspace
              key={activeProject?.id ?? "standalone"}
              project={activeProject}
              onNotify={notify}
              onSaveWorkspace={saveWorkspaceToProject}
              onWorkspaceStatusChange={handleWorkspaceStatusChange}
              onOpenProjects={() => goTo("My Projects")}
            />
          ) : active === "Settings" ? (
            <SettingsPage
              projectCount={projects.length}
              storageBytes={storageBytes}
              importError={importErrorMessage}
              hasBackup={hasBackup}
              onExport={exportProjects}
              onImportFile={importProjectsFile}
              onClearAll={() => setSettingsConfirm("clear")}
              onResetDemo={() => setSettingsConfirm("reset")}
              onRestoreBackup={restorePreviousProjects}
            />
          ) : activeModule && labCapabilities ? (
            <section className="module-placeholder">
              <div className="eyebrow"><Command size={13}/> {t("placeholder.kicker")}</div>
              <div className={`placeholder-icon ${activeModule.accent}`}><activeModule.icon size={30}/></div>
              <div className="placeholder-title-row"><h1>{activeModule.name}</h1><span className="ml-badge">{t("laboratories.comingSoon")}</span></div>
              <p>{t(`laboratories.items.${activeModule.key}.description`)}</p>
              <div className="section-kicker placeholder-capabilities">{t("placeholder.capabilitiesTitle")}</div>
              <div className="placeholder-list">{labCapabilities.map(k => <span key={k}><i/>{t(k)}</span>)}</div>
              <div className="placeholder-actions"><button className="primary-btn" onClick={() => goTo("MechLab")}><ArrowUpRight size={16}/> {t("hero.cta")}</button><button className="outline-btn" onClick={() => goTo("Overview")}>{t("placeholder.back")}</button></div>
            </section>
          ) : (
            <section className="module-placeholder"><div className="eyebrow"><Command size={13}/> {t("placeholder.kicker")}</div><div className="placeholder-icon"><Settings size={30}/></div><h1>{breadcrumbLabel(active, t)}</h1><p>{t("placeholder.description")}</p><button className="outline-btn" onClick={() => goTo("Overview")}>{t("placeholder.back")}</button></section>
          )}
            <footer className="footer"><span>© 2026 MECHVERSE</span><span>{t("footer.tagline")}</span><span>{t("footer.buildLabel")} <b>{APP_VERSION}</b></span></footer>
        </div>
      </main>

      {showCreate && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setShowCreate(false);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="create-project-title"><div className="modal-head"><div><div className="section-kicker">{t("createProject.kicker")}</div><h3 id="create-project-title">{t("createProject.title")}</h3></div><button className="icon-btn" aria-label={t("common.close")} onClick={() => setShowCreate(false)}><X size={18}/></button></div><label htmlFor="project-name">{t("createProject.nameLabel")}</label><input id="project-name" className="modal-input" autoFocus maxLength={MAX_NAME_LENGTH} value={projectName} onChange={e => setProjectName(e.target.value)} onKeyDown={e => e.key === "Enter" && createProject()} placeholder={t("createProject.namePlaceholder")}/><div className="modal-note">{t("createProject.note")}</div><div className="modal-actions"><button className="outline-btn" onClick={() => setShowCreate(false)}>{t("createProject.cancel")}</button><button className="primary-btn" onClick={createProject} disabled={!projectName.trim()}><Plus size={16}/> {t("createProject.submit")}</button></div></div></div>}
      {editing && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setEditing(null);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-project-title"><div className="modal-head"><div><div className="section-kicker">{t("editProject.kicker")}</div><h3 id="edit-project-title">{t("editProject.title")}</h3></div><button className="icon-btn" aria-label={t("common.close")} onClick={() => setEditing(null)}><X size={18}/></button></div>
        <div className="modal-fields">
          <div><label htmlFor="edit-project-name">{t("editProject.nameLabel")}</label><input id="edit-project-name" className="modal-input" autoFocus maxLength={MAX_NAME_LENGTH} value={editName} onChange={e => setEditName(e.target.value)} onKeyDown={e => e.key === "Enter" && saveEdit()} placeholder={t("editProject.namePlaceholder")}/></div>
          <div><label htmlFor="edit-project-module">{t("editProject.moduleLabel")}</label><select id="edit-project-module" className="modal-input" value={editModule} onChange={e => setEditModule(e.target.value)}>{modules.map(m => <option key={m.key} value={m.name}>{m.state === "soon" ? `${m.name} · ${t("laboratories.comingSoon")}` : m.name}</option>)}{!modules.some(m => m.name === editModule) && <option value={editModule}>{editModule}</option>}</select></div>
          <div><label htmlFor="edit-project-status">{t("editProject.statusLabel")}</label><select id="edit-project-status" className="modal-input" value={editStatus} onChange={e => setEditStatus(e.target.value as ProjectStatus)}>{PROJECT_STATUSES.map(s => <option key={s} value={s}>{projectStatusLabel(s, t)}</option>)}</select></div>
        </div>
        <div className="modal-note">{t("editProject.note")}</div>
        <div className="modal-actions"><button className="outline-btn" onClick={() => {setDeleting(editing); setEditing(null);}}><Trash2 size={15}/> {t("editProject.delete")}</button><button className="outline-btn" onClick={() => setEditing(null)}>{t("editProject.cancel")}</button><button className="primary-btn" onClick={saveEdit} disabled={!editName.trim()}>{t("editProject.submit")}</button></div></div></div>}
      {deleting && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setDeleting(null);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-project-title"><div className="modal-head"><div><div className="section-kicker">{t("deleteProject.kicker")}</div><h3 id="delete-project-title">{t("deleteProject.title")}</h3></div><button className="icon-btn" aria-label={t("common.close")} onClick={() => setDeleting(null)}><X size={18}/></button></div>
        <div className="modal-note">{t("deleteProject.body", { name: deleting.name })}</div>
        <div className="modal-actions"><button className="outline-btn" autoFocus onClick={() => setDeleting(null)}>{t("deleteProject.cancel")}</button><button className="danger-btn" onClick={confirmDelete}><Trash2 size={15}/> {t("deleteProject.submit")}</button></div></div></div>}
      {settingsDialog && settingsConfirm && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setSettingsConfirm(null);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="settings-confirm-title"><div className="modal-head"><div><div className="section-kicker">{settingsDialog.kicker}</div><h3 id="settings-confirm-title">{settingsDialog.title}</h3></div><button className="icon-btn" aria-label={t("common.close")} onClick={() => setSettingsConfirm(null)}><X size={18}/></button></div>
        <div className="modal-note">{settingsDialog.body}</div>
        <div className="modal-actions"><button className="outline-btn" autoFocus onClick={() => setSettingsConfirm(null)}>{t("settingsConfirm.cancel")}</button>{settingsConfirm === "clear" && <button className="outline-btn" onClick={exportProjects}><Download size={15}/> {t("settingsConfirm.clear.exportFirst")}</button>}<button className="danger-btn" onClick={settingsDialog.confirm}>{settingsDialog.icon} {settingsDialog.submit}</button></div></div></div>}
      {pendingImport && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setPendingImport(null);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-projects-title"><div className="modal-head"><div><div className="section-kicker">{t("settingsConfirm.import.kicker")}</div><h3 id="import-projects-title">{t("settingsConfirm.import.title")}</h3></div><button className="icon-btn" aria-label={t("common.close")} onClick={() => setPendingImport(null)}><X size={18}/></button></div>
        <div className="modal-note">{t("settingsConfirm.import.body", { incoming: pendingImport.length })} {t("settingsConfirm.import.replace", { current: projects.length })}</div>
        <div className="modal-note">{t("settingsConfirm.import.note")}</div>
        <div className="modal-actions"><button className="outline-btn" autoFocus onClick={() => setPendingImport(null)}>{t("settingsConfirm.cancel")}</button><button className="danger-btn" onClick={() => applyImport(pendingImport, projects.length > 0)}><Upload size={15}/> {t("settingsConfirm.import.submit")}</button></div></div></div>}
      {helpOpen && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setHelpOpen(false);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><div className="modal-head"><div><div className="section-kicker">{t("help.kicker")}</div><h3 id="help-title">{t("help.title")}</h3></div><button className="icon-btn" aria-label={t("common.close")} onClick={() => setHelpOpen(false)}><X size={18}/></button></div>
        <p className="modal-note">{t("help.intro")}</p>
        <ol className="help-steps">
          <li className="help-step"><span className="help-step-num">1</span><div><strong>{t("help.steps.one.title")}</strong><p>{t("help.steps.one.body")}</p></div></li>
          <li className="help-step"><span className="help-step-num">2</span><div><strong>{t("help.steps.two.title")}</strong><p>{t("help.steps.two.body")}</p></div></li>
          <li className="help-step"><span className="help-step-num">3</span><div><strong>{t("help.steps.three.title")}</strong><p>{t("help.steps.three.body")}</p></div></li>
        </ol>
        <div className="section-kicker help-subtitle">{t("help.mechlabTitle")}</div>
        <ul className="help-hints" role="list">
          <li>{t("help.hints.one")}</li>
          <li>{t("help.hints.two")}</li>
          <li>{t("help.hints.three")}</li>
          <li>{t("help.hints.four")}</li>
        </ul>
        <div className="modal-actions"><button className="outline-btn" autoFocus onClick={() => setHelpOpen(false)}>{t("help.close")}</button><button className="primary-btn" onClick={() => { setHelpOpen(false); goTo("MechLab"); }}>{t("hero.cta")} <ArrowUpRight size={16}/></button></div></div></div>}
      <div className={notice ? `toast toast-${notice.tone}` : "toast-live"} role="status" aria-live="polite" onMouseEnter={() => setToastPaused(true)} onMouseLeave={() => setToastPaused(false)} onFocus={() => setToastPaused(true)} onBlur={() => setToastPaused(false)}>{notice && <><NoticeGlyph icon={notice.icon}/><span>{notice.message}</span>{notice.action && <button className="toast-action" onClick={notice.action.onClick}>{notice.action.label}</button>}<button aria-label={t("common.dismiss")} onClick={dismissNotice}><X size={14}/></button></>}</div>
    </div>
  );
}
