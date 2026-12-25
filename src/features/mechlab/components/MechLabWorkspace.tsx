import { useCallback, useState } from "react";
import { BookOpen, ChevronDown, Trash2, Workflow } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { MAX_SUPPORTS, type AppliedMomentSpec, type SupportSpec } from "../engine/equilibrium";
import { MAX_DISTRIBUTED_LOADS, type DistributedLoadSpec } from "../engine/distributedLoads";
import type { ForceSpec } from "../engine/statics";
import { MAX_APPLIED_MOMENTS, useMechLabWorkspace } from "../hooks/useMechLabWorkspace";
import { EQUILIBRIUM_PRESETS } from "../model/equilibriumPresets";
import { FORCE_PRESETS } from "../model/presets";
import { presetNameKey } from "../lib/mechlabI18n";
import { IsolatedText, renderIsolationMarkers } from "./Ltr";
import { ResultsPanel } from "./ResultsPanel";
import { StaticsCanvas } from "./StaticsCanvas";
import { ToolsPanel, type ToolsTab } from "./ToolsPanel";

interface MechLabWorkspaceProps {
  /** Optional toast callback supplied by the application shell. */
  onNotify?: (message: string) => void;
}

/**
 * MechLab — 2D Statics & Equilibrium Workspace.
 * Three-column engineering layout: tools (left), interactive canvas (centre),
 * analysis results (right). All state is local to this module.
 */
export default function MechLabWorkspace({ onNotify }: MechLabWorkspaceProps) {
  const { t } = useI18n();
  const workspace = useMechLabWorkspace();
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
  const [toolsTab, setToolsTab] = useState<ToolsTab>("forces");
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
      if (id !== null) setToolsTab("forces");
    },
    [selectForce],
  );
  const handleSelectSupport = useCallback(
    (id: string | null) => {
      selectSupport(id);
      if (id !== null) setToolsTab("supports");
    },
    [selectSupport],
  );
  const handleSelectDistributed = useCallback(
    (id: string | null) => {
      selectDistributedLoad(id);
      if (id !== null) setToolsTab("distributed");
    },
    [selectDistributedLoad],
  );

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

      <div className="ml-grid">
        <ToolsPanel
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

        <ResultsPanel
          forces={forces}
          supports={supports}
          moments={moments}
          analysis={analysis}
          equilibrium={equilibrium}
          selectedId={selectedId}
          onSelect={handleSelectForce}
        />
      </div>

      <p className="ml-footnote">
        <span>{t("mechlab.workspace.footnoteTag")}</span>{" "}
        <IsolatedText text={t("mechlab.workspace.footnoteBody")} className="ml-footnote-body" />
      </p>
    </div>
  );
}
