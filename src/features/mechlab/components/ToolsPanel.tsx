import { SlidersHorizontal } from "lucide-react";
import {
  SUPPORT_TYPE_LABELS,
  supportLetter,
  type AppliedMoment,
  type AppliedMomentSpec,
  type SupportInput,
  type SupportSpec,
} from "../engine/equilibrium";
import type { ForceInput, ForceSpec } from "../engine/statics";
import { draftFromSpec, emptyDraft } from "../lib/forceDraft";
import { forceColorAt } from "../lib/palette";
import {
  emptySupportDraft,
  supportDraftFromSpec,
} from "../lib/supportDraft";
import { ForceForm } from "./ForceForm";
import { ForceList } from "./ForceList";
import { MomentControls } from "./MomentControls";
import { SupportForm } from "./SupportForm";
import { SupportList } from "./SupportList";

export type ToolsTab = "forces" | "supports";

interface ToolsPanelProps {
  activeTab: ToolsTab;
  onTabChange: (tab: ToolsTab) => void;
  forces: readonly ForceInput[];
  supports: readonly SupportInput[];
  moments: readonly AppliedMoment[];
  selectedId: string | null;
  selectedSupportId: string | null;
  editingId: string | null;
  editingSupportId: string | null;
  onAdd: (spec: ForceSpec) => void;
  onLiveUpdate: (id: string, spec: ForceSpec) => void;
  onFinishEdit: () => void;
  onCancelEdit: () => void;
  onStartEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onSelect: (id: string | null) => void;
  onAddSupport: (spec: SupportSpec) => void;
  onLiveUpdateSupport: (id: string, spec: SupportSpec) => void;
  onFinishSupportEdit: () => void;
  onCancelSupportEdit: () => void;
  onStartSupportEdit: (id: string) => void;
  onDeleteSupport: (id: string) => void;
  onSelectSupport: (id: string | null) => void;
  onAddMoment: (spec: AppliedMomentSpec) => void;
  onDeleteMoment: (id: string) => void;
  supportLimitReached: boolean;
  momentLimitReached: boolean;
}

/**
 * Left workspace column: tabbed force/support input forms and lists.
 * Forms are keyed by editing id so switching between add/edit always starts
 * from the correct values without extra synchronisation effects.
 */
export function ToolsPanel({
  activeTab,
  onTabChange,
  forces,
  supports,
  moments,
  selectedId,
  selectedSupportId,
  editingId,
  editingSupportId,
  onAdd,
  onLiveUpdate,
  onFinishEdit,
  onCancelEdit,
  onStartEdit,
  onDelete,
  onSelect,
  onAddSupport,
  onLiveUpdateSupport,
  onFinishSupportEdit,
  onCancelSupportEdit,
  onStartSupportEdit,
  onDeleteSupport,
  onSelectSupport,
  onAddMoment,
  onDeleteMoment,
  supportLimitReached,
  momentLimitReached,
}: ToolsPanelProps) {
  const editingIndex = editingId
    ? forces.findIndex((force) => force.id === editingId)
    : -1;
  const editingForce = editingIndex >= 0 ? forces[editingIndex] : null;
  const editingLabel = editingForce ? `F${editingIndex + 1}` : "";

  const editingSupportIndex = editingSupportId
    ? supports.findIndex((support) => support.id === editingSupportId)
    : -1;
  const editingSupport = editingSupportIndex >= 0 ? supports[editingSupportIndex] : null;
  const editingSupportLabel = editingSupport
    ? `${supportLetter(editingSupportIndex)} (${SUPPORT_TYPE_LABELS[editingSupport.type]})`
    : "";

  const handleForceSubmit = (spec: ForceSpec) => {
    if (editingForce) {
      onFinishEdit();
    } else {
      onAdd(spec);
    }
  };

  const handleSupportSubmit = (spec: SupportSpec) => {
    if (editingSupport) {
      onFinishSupportEdit();
    } else {
      onAddSupport(spec);
    }
  };

  const kicker =
    activeTab === "forces"
      ? editingForce
        ? "EDIT FORCE"
        : "FORCE INPUT"
      : editingSupport
        ? "EDIT SUPPORT"
        : "SUPPORT INPUT";
  const heading =
    activeTab === "forces"
      ? editingForce
        ? `Edit ${editingLabel}`
        : "Add a force"
      : editingSupport
        ? `Edit support ${editingSupportLabel}`
        : "Add a support";
  const liveEditing =
    (activeTab === "forces" && editingForce !== null) ||
    (activeTab === "supports" && editingSupport !== null);

  return (
    <section className="ml-panel ml-tools" aria-labelledby="ml-tools-heading">
      <header className="ml-panel-head">
        <div>
          <div className="section-kicker">
            <SlidersHorizontal size={12} />
            {kicker}
          </div>
          <h3 id="ml-tools-heading">{heading}</h3>
        </div>
        {liveEditing ? (
          <span className="ml-badge is-live">
            <span className="ml-badge-dot" />
            Live edit
          </span>
        ) : (
          <span className="ml-badge">SI units</span>
        )}
      </header>

      <div className="ml-tool-tabs" role="tablist" aria-label="Workspace inputs">
        <button
          type="button"
          role="tab"
          id="ml-tab-forces"
          aria-selected={activeTab === "forces"}
          aria-controls="ml-tabpanel-forces"
          className={`ml-tool-tab ${activeTab === "forces" ? "is-active" : ""}`}
          onClick={() => onTabChange("forces")}
        >
          <span>Forces</span>
          <span className="ml-tool-tab-count">{forces.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="ml-tab-supports"
          aria-selected={activeTab === "supports"}
          aria-controls="ml-tabpanel-supports"
          className={`ml-tool-tab ${activeTab === "supports" ? "is-active" : ""}`}
          onClick={() => onTabChange("supports")}
        >
          <span>Supports &amp; moments</span>
          <span className="ml-tool-tab-count">{supports.length}</span>
        </button>
      </div>

      {activeTab === "forces" ? (
        <div
          className="ml-tabpanel"
          role="tabpanel"
          id="ml-tabpanel-forces"
          aria-labelledby="ml-tab-forces"
        >
          <ForceForm
            key={editingForce ? editingForce.id : "new"}
            mode={editingForce ? "edit" : "add"}
            initialDraft={editingForce ? draftFromSpec(editingForce) : emptyDraft("kN")}
            accentColor={editingForce ? forceColorAt(editingIndex) : undefined}
            onSubmit={handleForceSubmit}
            onLiveChange={
              editingForce
                ? (spec) => onLiveUpdate(editingForce.id, spec)
                : undefined
            }
            onCancel={editingForce ? onCancelEdit : undefined}
          />

          <ForceList
            forces={forces}
            selectedId={selectedId}
            editingId={editingId}
            onSelect={onSelect}
            onStartEdit={onStartEdit}
            onFinishEdit={onFinishEdit}
            onDelete={onDelete}
          />
        </div>
      ) : (
        <div
          className="ml-tabpanel"
          role="tabpanel"
          id="ml-tabpanel-supports"
          aria-labelledby="ml-tab-supports"
        >
          <SupportForm
            key={editingSupport ? editingSupport.id : "new-support"}
            mode={editingSupport ? "edit" : "add"}
            initialDraft={
              editingSupport ? supportDraftFromSpec(editingSupport) : emptySupportDraft("pin")
            }
            onSubmit={handleSupportSubmit}
            onLiveChange={
              editingSupport
                ? (spec) => onLiveUpdateSupport(editingSupport.id, spec)
                : undefined
            }
            onCancel={editingSupport ? onCancelSupportEdit : undefined}
            limitReached={supportLimitReached}
          />

          <SupportList
            supports={supports}
            selectedId={selectedSupportId}
            editingId={editingSupportId}
            onSelect={onSelectSupport}
            onStartEdit={onStartSupportEdit}
            onFinishEdit={onFinishSupportEdit}
            onDelete={onDeleteSupport}
          />

          <MomentControls
            moments={moments}
            onAdd={onAddMoment}
            onDelete={onDeleteMoment}
            limitReached={momentLimitReached}
          />
        </div>
      )}
    </section>
  );
}
