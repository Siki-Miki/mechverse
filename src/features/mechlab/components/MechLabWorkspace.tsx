import { useCallback, useState } from "react";
import { BookOpen, ChevronDown, Trash2, Workflow } from "lucide-react";
import { MAX_SUPPORTS, type AppliedMomentSpec, type SupportSpec } from "../engine/equilibrium";
import type { ForceSpec } from "../engine/statics";
import { MAX_APPLIED_MOMENTS, useMechLabWorkspace } from "../hooks/useMechLabWorkspace";
import { EQUILIBRIUM_PRESETS } from "../model/equilibriumPresets";
import { FORCE_PRESETS } from "../model/presets";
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
  const workspace = useMechLabWorkspace();
  const {
    forces,
    supports,
    moments,
    selectedId,
    selectedSupportId,
    editingId,
    editingSupportId,
    analysis,
    equilibrium,
    fitSignal,
  } = workspace;
  const [toolsTab, setToolsTab] = useState<ToolsTab>("forces");
  const hasContent = forces.length > 0 || supports.length > 0 || moments.length > 0;
  const supportLimitReached = supports.length >= MAX_SUPPORTS;
  const momentLimitReached = moments.length >= MAX_APPLIED_MOMENTS;

  const handleLoadPreset = (presetId: string) => {
    if (!presetId) return;
    const preset = workspace.loadPreset(presetId);
    if (preset) {
      setToolsTab(preset.kind === "equilibrium" ? "supports" : "forces");
      onNotify?.(`Loaded example: ${preset.name}`);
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

  const handleClear = () => {
    if (!hasContent) return;
    workspace.clearAll();
    onNotify?.("MechLab workspace cleared.");
  };

  const { selectForce, selectSupport } = workspace;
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

  return (
    <div className="ml-page">
      <section className="ml-header">
        <div className="ml-header-copy">
          <div className="eyebrow">
            <Workflow size={13} />
            MECHANICS LABORATORY · STATICS 2D
          </div>
          <h1>2D Statics &amp; Equilibrium Workspace</h1>
          <p className="muted">
            Add planar forces, pin, roller or fixed supports and applied moments. MechLab locates
            the resultant and solves support reactions from rigid-body equilibrium (ΣFx = 0, ΣFy =
            0, ΣMz = 0) in SI units with counterclockwise-positive angles.
          </p>
        </div>

        <div className="ml-header-actions">
          <label className="ml-example">
            <span className="ml-example-label">EXAMPLE SYSTEM</span>
            <span className="ml-select-wrap">
              <BookOpen size={14} className="ml-select-icon" aria-hidden="true" />
              <select
                aria-label="Load an example system"
                value=""
                onChange={(event) => {
                  const presetId = event.target.value;
                  event.target.value = "";
                  handleLoadPreset(presetId);
                }}
              >
                <option value="" disabled>
                  Load an example…
                </option>
                <optgroup label="Supported structures — equilibrium">
                  {EQUILIBRIUM_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Force systems — resultant">
                  {FORCE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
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
                ? "Remove every force, support and applied moment from the workspace"
                : "Workspace is already empty"
            }
          >
            <Trash2 size={14} />
            Clear all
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
          selectedId={selectedId}
          selectedSupportId={selectedSupportId}
          editingId={editingId}
          editingSupportId={editingSupportId}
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
          supportLimitReached={supportLimitReached}
          momentLimitReached={momentLimitReached}
        />

        <StaticsCanvas
          forces={forces}
          supports={supports}
          moments={moments}
          analysis={analysis}
          equilibrium={equilibrium}
          selectedId={selectedId}
          selectedSupportId={selectedSupportId}
          fitSignal={fitSignal}
          onSelect={handleSelectForce}
          onSelectSupport={handleSelectSupport}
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
        <span>COMPUTED LOCALLY</span>
        MechLab evaluates forces in newtons (N), positions in metres (m) and moments in N·m.
        Supports are ideal rigid-body constraints; stability is first-order rank-based and excludes
        member self-weight, deformation, buckling and multi-body mechanisms. Unstable, singular or
        indeterminate systems never receive fabricated reactions.
      </p>
    </div>
  );
}
