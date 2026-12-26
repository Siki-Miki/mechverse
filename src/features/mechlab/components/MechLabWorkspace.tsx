import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { BookOpen, ChevronDown, FolderOpen, Save, Trash2, Workflow } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import type { Project } from "../../../lib/projectsStorage";
import { MAX_SUPPORTS, type AppliedMomentSpec, type SupportSpec } from "../engine/equilibrium";
import { MAX_DISTRIBUTED_LOADS, type DistributedLoadSpec } from "../engine/distributedLoads";
import type { ForceSpec } from "../engine/statics";
import { MAX_APPLIED_MOMENTS, useMechLabWorkspace } from "../hooks/useMechLabWorkspace";
import {
  areWorkspaceSnapshotsEqual,
  serializeWorkspaceSnapshot,
  type MechLabWorkspaceSnapshot,
} from "../lib/workspaceSnapshot";
import { EQUILIBRIUM_PRESETS } from "../model/equilibriumPresets";
import { FORCE_PRESETS } from "../model/presets";
import { presetNameKey } from "../lib/mechlabI18n";
import { IsolatedText, renderIsolationMarkers } from "./Ltr";
import { EquilibriumPanel } from "./EquilibriumPanel";
import { ResultsPanel } from "./ResultsPanel";
import { StaticsCanvas } from "./StaticsCanvas";
import { ToolsPanel, type ToolsTab } from "./ToolsPanel";

export type SaveWorkspaceResult = "saved" | "tooLarge" | "failed";

export interface WorkspaceStatus {
  snapshot: MechLabWorkspaceSnapshot;
  dirty: boolean;
}

interface MechLabWorkspaceProps {
  /** Optional toast callback supplied by the application shell. */
  onNotify?: (message: string) => void;
  /** Project opened in MechLab, or null/undefined for the standalone workspace. */
  project?: Project | null;
  /** Persist the current workspace snapshot to the active project. */
  onSaveWorkspace?: (snapshot: MechLabWorkspaceSnapshot) => SaveWorkspaceResult;
  /** Reports the current canonical snapshot and dirty state to the shell. */
  onWorkspaceStatusChange?: (status: WorkspaceStatus | null) => void;
  /** Navigates to My Projects from the project bar. */
  onOpenProjects?: () => void;
}

const RAIL_TABS = ["answer", "resultant"] as const;
type RailTab = (typeof RAIL_TABS)[number];
const AUTO_OPEN_TOOLS_MEDIA = "(min-width: 901px) and (max-width: 1239.98px)";

/**
 * MechLab — 2D Statics & Equilibrium Workspace.
 * Answer-first layout: the interactive canvas leads, with input tools beneath
 * it and the equilibrium/resultant rail beside it on desktop. On narrow
 * screens the canvas comes first, reactions follow, and the input tools
 * collapse behind a toggle. All state is local to this module.
 */
export default function MechLabWorkspace({
  onNotify,
  project = null,
  onSaveWorkspace,
  onWorkspaceStatusChange,
  onOpenProjects,
}: MechLabWorkspaceProps) {
  const { t } = useI18n();
  const workspace = useMechLabWorkspace(
    project ? (project.workspace ?? null) : undefined,
  );
  const {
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
  } = workspace;
  const currentSnapshot = useMemo(
    () => serializeWorkspaceSnapshot({ forces, supports, moments, distributedLoads }),
    [forces, supports, moments, distributedLoads],
  );
  // Baseline for dirty tracking: the project's saved workspace, or the
  // snapshot the workspace opened with when the project has none yet.
  const [initialSnapshot] = useState(() => currentSnapshot);
  const baselineSnapshot = project?.workspace ?? initialSnapshot;
  const dirty = !areWorkspaceSnapshotsEqual(currentSnapshot, baselineSnapshot);
  const workspaceStatus = dirty
    ? "unsaved"
    : project?.workspace
      ? "saved"
      : "notSaved";
  const workspaceStatusLabel =
    workspaceStatus === "saved"
      ? t("mechlab.project.savedStatus")
      : workspaceStatus === "unsaved"
        ? t("mechlab.project.unsaved")
        : t("mechlab.project.notSaved");

  // Keep the latest status callback without re-reporting on callback identity
  // changes; report the current snapshot/dirty state and clear it on unmount.
  const onWorkspaceStatusChangeRef = useRef(onWorkspaceStatusChange);
  useEffect(() => {
    onWorkspaceStatusChangeRef.current = onWorkspaceStatusChange;
  });
  useEffect(() => {
    onWorkspaceStatusChangeRef.current?.({ snapshot: currentSnapshot, dirty });
  }, [currentSnapshot, dirty]);
  useEffect(
    () => () => {
      onWorkspaceStatusChangeRef.current?.(null);
    },
    [],
  );

  const handleSaveWorkspace = () => {
    if (!project || !onSaveWorkspace) return;
    const result = onSaveWorkspace(currentSnapshot);
    if (result === "saved") {
      onNotify?.(
        renderIsolationMarkers(t("mechlab.project.saved", { name: project.name })),
      );
    } else if (result === "tooLarge") {
      onNotify?.(renderIsolationMarkers(t("mechlab.project.tooLarge")));
    } else {
      onNotify?.(t("toasts.saveFailed"));
    }
  };

  const [toolsTab, setToolsTab] = useState<ToolsTab>("forces");
  const [railTab, setRailTab] = useState<RailTab>("answer");
  const [toolsOpen, setToolsOpen] = useState(false);
  const railTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasContent =
    forces.length > 0 ||
    supports.length > 0 ||
    moments.length > 0 ||
    distributedLoads.length > 0;
  const supportLimitReached = supports.length >= MAX_SUPPORTS;
  const momentLimitReached = moments.length >= MAX_APPLIED_MOMENTS;
  const distributedLimitReached = distributedLoads.length >= MAX_DISTRIBUTED_LOADS;

  const handleLoadPreset = (presetId: string) => {
    if (!presetId) return;
    const preset = workspace.loadPreset(presetId);
    if (preset) {
      setToolsTab(preset.kind === "equilibrium" ? "supports" : "forces");
      setRailTab("answer");
      const name = renderIsolationMarkers(t(presetNameKey(preset.id)));
      onNotify?.(renderIsolationMarkers(t("mechlab.workspace.toastLoadedExample", { name })));
    }
  };

  const handleAddForce = (spec: ForceSpec) => {
    workspace.addForce(spec);
    setToolsTab("forces");
    // A clear-confirmation toast is stale as soon as a force exists again.
    onNotify?.("");
  };

  const handleAddSupport = (spec: SupportSpec) => {
    workspace.addSupport(spec);
    setToolsTab("supports");
    onNotify?.("");
  };

  const handleAddMoment = (spec: AppliedMomentSpec) => {
    workspace.addMoment(spec);
    onNotify?.("");
  };

  const handleAddDistributedLoad = (spec: DistributedLoadSpec) => {
    workspace.addDistributedLoad(spec);
    setToolsTab("distributed");
    onNotify?.("");
  };

  const handleClear = () => {
    if (!hasContent) return;
    workspace.clearAll();
    onNotify?.(renderIsolationMarkers(t("mechlab.workspace.toastCleared")));
  };

  const { selectForce, selectSupport, selectDistributedLoad } = workspace;
  const handleSelectForce = useCallback(
    (id: string | null) => {
      selectForce(id);
      if (id !== null) {
        setToolsTab("forces");
        if (window.matchMedia(AUTO_OPEN_TOOLS_MEDIA).matches) setToolsOpen(true);
      }
    },
    [selectForce],
  );
  const handleSelectSupport = useCallback(
    (id: string | null) => {
      selectSupport(id);
      if (id !== null) {
        setToolsTab("supports");
        if (window.matchMedia(AUTO_OPEN_TOOLS_MEDIA).matches) setToolsOpen(true);
      }
    },
    [selectSupport],
  );
  const handleSelectDistributed = useCallback(
    (id: string | null) => {
      selectDistributedLoad(id);
      if (id !== null) {
        setToolsTab("distributed");
        if (window.matchMedia(AUTO_OPEN_TOOLS_MEDIA).matches) setToolsOpen(true);
      }
    },
    [selectDistributedLoad],
  );

  const handleRailTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = RAIL_TABS.indexOf(railTab);
    const dirAttr = event.currentTarget.closest("[dir]")?.getAttribute("dir");
    const rtl = dirAttr ? dirAttr === "rtl" : document.dir === "rtl";
    let nextIndex: number | null = null;
    if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = RAIL_TABS.length - 1;
    else if (event.key === "ArrowRight") {
      nextIndex =
        (currentIndex + (rtl ? -1 : 1) + RAIL_TABS.length) % RAIL_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (currentIndex + (rtl ? 1 : -1) + RAIL_TABS.length) % RAIL_TABS.length;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = RAIL_TABS[nextIndex];
    setRailTab(nextTab);
    railTabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="ml-page">
      <section className="ml-header">
        <div className="ml-header-copy">
          <div className="eyebrow">
            <Workflow size={13} />
            {t("mechlab.workspace.kicker")}
          </div>
          <h1>{t("mechlab.workspace.title")}</h1>
          <p className="muted">
            <IsolatedText text={t("mechlab.workspace.descriptionLead")} />{" "}
            <IsolatedText text={t("mechlab.workspace.descriptionTail")} />
          </p>
        </div>

        <div className="ml-header-actions">
          <label className="ml-example">
            <span className="ml-example-label">{t("mechlab.workspace.exampleLabel")}</span>
            <span className="ml-select-wrap">
              <BookOpen size={14} className="ml-select-icon" aria-hidden="true" />
              <select
                aria-label={t("mechlab.workspace.loadExampleAria")}
                value=""
                onChange={(event) => {
                  const presetId = event.target.value;
                  event.target.value = "";
                  handleLoadPreset(presetId);
                }}
              >
                <option value="" disabled>
                  {t("mechlab.workspace.loadExamplePlaceholder")}
                </option>
                <optgroup label={t("mechlab.workspace.groupEquilibrium")}>
                  {EQUILIBRIUM_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {renderIsolationMarkers(t(presetNameKey(preset.id)))}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("mechlab.workspace.groupForce")}>
                  {FORCE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {renderIsolationMarkers(t(presetNameKey(preset.id)))}
                    </option>
                  ))}
                </optgroup>
              </select>
              <ChevronDown size={14} className="ml-select-chevron" aria-hidden="true" />
            </span>
          </label>

          <button
            type="button"
            className="outline-btn ml-clear-btn"
            onClick={handleClear}
            disabled={!hasContent}
            title={
              hasContent
                ? t("mechlab.workspace.clearTitleEnabled")
                : t("mechlab.workspace.clearTitleDisabled")
            }
          >
            <Trash2 size={14} />
            {t("mechlab.workspace.clearAll")}
          </button>
        </div>
      </section>

      <section className="ml-project-bar" aria-label={t("mechlab.project.barLabel")}>
        <div className="ml-project-bar-info">
          <span className="ml-project-bar-label">{t("mechlab.project.barLabel")}</span>
          {project ? (
            <>
              <strong className="ml-project-bar-name">
                {t("mechlab.project.active", { name: project.name })}
              </strong>
              <span
                className={`ml-project-status is-${workspaceStatus}`}
                aria-live="polite"
              >
                {workspaceStatusLabel}
              </span>
            </>
          ) : (
            <span className="ml-project-bar-badge">{t("mechlab.project.standalone")}</span>
          )}
        </div>
        <div className="ml-project-bar-actions">
          {project && (
            <button
              type="button"
              className="outline-btn ml-project-save"
              onClick={handleSaveWorkspace}
              disabled={!onSaveWorkspace || (!dirty && Boolean(project.workspace))}
              aria-label={t("mechlab.project.saveAria", { name: project.name })}
            >
              <Save size={14} />
              {t("mechlab.project.save")}
            </button>
          )}
          {onOpenProjects && (
            <button
              type="button"
              className="outline-btn ml-project-open"
              onClick={onOpenProjects}
            >
              <FolderOpen size={14} />
              {t("sidebar.myProjects")}
            </button>
          )}
        </div>
      </section>

      <div className="ml-grid">
        <StaticsCanvas
          forces={forces}
          supports={supports}
          moments={moments}
          analysis={analysis}
          equilibrium={equilibrium}
          selectedId={selectedId}
          selectedSupportId={selectedSupportId}
          selectedDistributedId={selectedDistributedId}
          fitSignal={fitSignal}
          onSelect={handleSelectForce}
          onSelectSupport={handleSelectSupport}
          onSelectDistributed={handleSelectDistributed}
          onDragForce={workspace.dragUpdateForce}
          onDragSupport={workspace.dragUpdateSupport}
        />

        <div className="ml-rail">
          <div
            className="ml-rail-tabs"
            role="tablist"
            aria-label={t("mechlab.resultsRail.tabsAria")}
          >
            <button
              type="button"
              role="tab"
              id="ml-rail-tab-answer"
              ref={(node) => {
                railTabRefs.current[0] = node;
              }}
              tabIndex={railTab === "answer" ? 0 : -1}
              aria-selected={railTab === "answer"}
              aria-controls="ml-rail-panel-answer"
              className={`ml-rail-tab${railTab === "answer" ? " is-active" : ""}`}
              onClick={() => setRailTab("answer")}
              onKeyDown={handleRailTabKeyDown}
            >
              {t("mechlab.resultsRail.answerTab")}
            </button>
            <button
              type="button"
              role="tab"
              id="ml-rail-tab-resultant"
              ref={(node) => {
                railTabRefs.current[1] = node;
              }}
              tabIndex={railTab === "resultant" ? 0 : -1}
              aria-selected={railTab === "resultant"}
              aria-controls="ml-rail-panel-resultant"
              className={`ml-rail-tab${railTab === "resultant" ? " is-active" : ""}`}
              onClick={() => setRailTab("resultant")}
              onKeyDown={handleRailTabKeyDown}
            >
              {t("mechlab.resultsRail.resultantTab")}
            </button>
          </div>
          <div
            role="tabpanel"
            id="ml-rail-panel-answer"
            aria-labelledby="ml-rail-tab-answer"
            className="ml-results-stack"
            hidden={railTab !== "answer"}
          >
            <EquilibriumPanel
              supports={supports}
              moments={moments}
              equilibrium={equilibrium}
            />
          </div>
          <div
            role="tabpanel"
            id="ml-rail-panel-resultant"
            aria-labelledby="ml-rail-tab-resultant"
            className="ml-results-stack"
            hidden={railTab !== "resultant"}
          >
            <ResultsPanel
              forces={forces}
              equilibrium={equilibrium}
              analysis={analysis}
              selectedId={selectedId}
              onSelect={handleSelectForce}
            />
          </div>
        </div>

        <div className={`ml-tools-shell${toolsOpen ? " is-open" : ""}`}>
          <button
            type="button"
            className="ml-tools-toggle"
            aria-expanded={toolsOpen}
            aria-controls="ml-tools-panel"
            onClick={() => setToolsOpen((open) => !open)}
          >
            <span>{t("mechlab.tools.mobileToggle")}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>

          <ToolsPanel
            id="ml-tools-panel"
            activeTab={toolsTab}
            onTabChange={setToolsTab}
            forces={forces}
            supports={supports}
            moments={moments}
            distributedLoads={distributedLoads}
            selectedId={selectedId}
            selectedSupportId={selectedSupportId}
            selectedDistributedId={selectedDistributedId}
            editingId={editingId}
            editingSupportId={editingSupportId}
            editingDistributedId={editingDistributedId}
            onAdd={handleAddForce}
            onLiveUpdate={workspace.liveUpdateForce}
            onFinishEdit={workspace.finishEdit}
            onCancelEdit={workspace.cancelEdit}
            onStartEdit={workspace.startEdit}
            onDelete={workspace.deleteForce}
            onSelect={handleSelectForce}
            onAddSupport={handleAddSupport}
            onLiveUpdateSupport={workspace.liveUpdateSupport}
            onFinishSupportEdit={workspace.finishSupportEdit}
            onCancelSupportEdit={workspace.cancelSupportEdit}
            onStartSupportEdit={workspace.startSupportEdit}
            onDeleteSupport={workspace.deleteSupport}
            onSelectSupport={handleSelectSupport}
            onAddMoment={handleAddMoment}
            onDeleteMoment={workspace.deleteMoment}
            onAddDistributedLoad={handleAddDistributedLoad}
            onLiveUpdateDistributedLoad={workspace.liveUpdateDistributedLoad}
            onFinishDistributedEdit={workspace.finishDistributedEdit}
            onCancelDistributedEdit={workspace.cancelDistributedEdit}
            onStartDistributedEdit={workspace.startDistributedEdit}
            onDeleteDistributedLoad={workspace.deleteDistributedLoad}
            onSelectDistributedLoad={workspace.selectDistributedLoad}
            supportLimitReached={supportLimitReached}
            momentLimitReached={momentLimitReached}
            distributedLimitReached={distributedLimitReached}
          />
        </div>
      </div>

      <p className="ml-footnote">
        <span>{t("mechlab.workspace.footnoteTag")}</span>{" "}
        <IsolatedText text={t("mechlab.workspace.footnoteBody")} className="ml-footnote-body" />
      </p>
    </div>
  );
}
