import { SlidersHorizontal } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import {
  supportLetter,
  type AppliedMoment,
  type AppliedMomentSpec,
  type SupportInput,
  type SupportSpec,
} from "../engine/equilibrium";
import type { ForceInput, ForceSpec } from "../engine/statics";
import type {
  DistributedLoadInput,
  DistributedLoadSpec,
} from "../engine/distributedLoads";
import {
  distributedLoadDraftFromSpec,
  emptyDistributedDraft,
} from "../lib/distributedLoadDraft";
import { draftFromSpec, emptyDraft } from "../lib/forceDraft";
import { supportTypeLabel } from "../lib/mechlabI18n";
import { distributedColorAt, forceColorAt } from "../lib/palette";
import {
  emptySupportDraft,
  supportDraftFromSpec,
} from "../lib/supportDraft";
import { DistributedLoadForm } from "./DistributedLoadForm";
import { DistributedLoadList } from "./DistributedLoadList";
import { ForceForm } from "./ForceForm";
import { ForceList } from "./ForceList";
import { bidiIsolate } from "./Ltr";
import { MomentControls } from "./MomentControls";
import { SupportForm } from "./SupportForm";
import { SupportList } from "./SupportList";

export type ToolsTab = "forces" | "supports" | "distributed";

interface ToolsPanelProps {
  id?: string;
  activeTab: ToolsTab;
  onTabChange: (tab: ToolsTab) => void;
  forces: readonly ForceInput[];
  supports: readonly SupportInput[];
  moments: readonly AppliedMoment[];
  distributedLoads: readonly DistributedLoadInput[];
  selectedId: string | null;
  selectedSupportId: string | null;
  selectedDistributedId: string | null;
  editingId: string | null;
  editingSupportId: string | null;
  editingDistributedId: string | null;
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
  onAddDistributedLoad: (spec: DistributedLoadSpec) => void;
  onLiveUpdateDistributedLoad: (id: string, spec: DistributedLoadSpec) => void;
  onFinishDistributedEdit: () => void;
  onCancelDistributedEdit: () => void;
  onStartDistributedEdit: (id: string) => void;
  onDeleteDistributedLoad: (id: string) => void;
  onSelectDistributedLoad: (id: string | null) => void;
  supportLimitReached: boolean;
  momentLimitReached: boolean;
  distributedLimitReached: boolean;
}

/**
 * Left workspace column: tabbed force/support input forms and lists.
 * Forms are keyed by editing id so switching between add/edit always starts
 * from the correct values without extra synchronisation effects.
 */
export function ToolsPanel({
  id,
  activeTab,
  onTabChange,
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
  onAddDistributedLoad,
  onLiveUpdateDistributedLoad,
  onFinishDistributedEdit,
  onCancelDistributedEdit,
  onStartDistributedEdit,
  onDeleteDistributedLoad,
  onSelectDistributedLoad,
  supportLimitReached,
  momentLimitReached,
  distributedLimitReached,
}: ToolsPanelProps) {
  const { t } = useI18n();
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
    ? bidiIsolate(
        `${supportLetter(editingSupportIndex)} (${supportTypeLabel(editingSupport.type, t)})`,
      )
    : "";

  const editingDistributedIndex = editingDistributedId
    ? distributedLoads.findIndex((load) => load.id === editingDistributedId)
    : -1;
  const editingDistributed =
    editingDistributedIndex >= 0 ? distributedLoads[editingDistributedIndex] : null;
  const editingDistributedLabel = editingDistributed
    ? `D${editingDistributedIndex + 1}`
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

  const handleDistributedSubmit = (spec: DistributedLoadSpec) => {
    if (editingDistributed) {
      onFinishDistributedEdit();
    } else {
      onAddDistributedLoad(spec);
    }
  };

  let kicker: string;
  let heading: string;
  if (activeTab === "forces") {
    kicker = editingForce
      ? t("mechlab.tools.editForceKicker")
      : t("mechlab.tools.forceInputKicker");
    heading = editingForce
      ? t("mechlab.tools.editForceHeading", { label: bidiIsolate(editingLabel) })
      : t("mechlab.tools.addForceHeading");
  } else if (activeTab === "supports") {
    kicker = editingSupport
      ? t("mechlab.tools.editSupportKicker")
      : t("mechlab.tools.supportInputKicker");
    heading = editingSupport
      ? t("mechlab.tools.editSupportHeading", { label: editingSupportLabel })
      : t("mechlab.tools.addSupportHeading");
  } else {
    kicker = editingDistributed
      ? t("mechlab.tools.editDistributedKicker")
      : t("mechlab.tools.distributedInputKicker");
    heading = editingDistributed
      ? t("mechlab.tools.editDistributedHeading", {
          label: bidiIsolate(editingDistributedLabel),
        })
      : t("mechlab.tools.addDistributedHeading");
  }
  const liveEditing =
    (activeTab === "forces" && editingForce !== null) ||
    (activeTab === "supports" && editingSupport !== null) ||
    (activeTab === "distributed" && editingDistributed !== null);

  return (
    <section id={id} className="ml-panel ml-tools" aria-labelledby="ml-tools-heading">
      <header className="ml-panel-head">
        <div>
          <div className="section-kicker">
            <SlidersHorizontal size={12} />
            {kicker}
          </div>
          <h2 id="ml-tools-heading">{heading}</h2>
        </div>
        {liveEditing ? (
          <span className="ml-badge is-live">
            <span className="ml-badge-dot" />
            {t("mechlab.tools.liveEdit")}
          </span>
        ) : (
          <span className="ml-badge">{t("mechlab.common.siUnits")}</span>
        )}
      </header>

      <div className="ml-tool-tabs" role="tablist" aria-label={t("mechlab.tools.inputsAria")}>
        <button
          type="button"
          role="tab"
          id="ml-tab-forces"
          aria-selected={activeTab === "forces"}
          aria-controls="ml-tabpanel-forces"
          className={`ml-tool-tab ${activeTab === "forces" ? "is-active" : ""}`}
          onClick={() => onTabChange("forces")}
        >
          <span>{t("mechlab.tools.tabForces")}</span>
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
          <span>{t("mechlab.tools.tabSupports")}</span>
          <span className="ml-tool-tab-count">{supports.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="ml-tab-distributed"
          aria-selected={activeTab === "distributed"}
          aria-controls="ml-tabpanel-distributed"
          className={`ml-tool-tab ${activeTab === "distributed" ? "is-active" : ""}`}
          onClick={() => onTabChange("distributed")}
        >
          <span>{t("mechlab.tools.tabDistributed")}</span>
          <span className="ml-tool-tab-count">{distributedLoads.length}</span>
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
      ) : activeTab === "supports" ? (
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
      ) : (
        <div
          className="ml-tabpanel"
          role="tabpanel"
          id="ml-tabpanel-distributed"
          aria-labelledby="ml-tab-distributed"
        >
          <DistributedLoadForm
            key={editingDistributed ? editingDistributed.id : "new-distributed"}
            mode={editingDistributed ? "edit" : "add"}
            initialDraft={
              editingDistributed
                ? distributedLoadDraftFromSpec(editingDistributed)
                : emptyDistributedDraft("kN/m")
            }
            accentColor={
              editingDistributed
                ? distributedColorAt(editingDistributedIndex)
                : undefined
            }
            onSubmit={handleDistributedSubmit}
            onLiveChange={
              editingDistributed
                ? (spec) => onLiveUpdateDistributedLoad(editingDistributed.id, spec)
                : undefined
            }
            onCancel={editingDistributed ? onCancelDistributedEdit : undefined}
            limitReached={distributedLimitReached}
          />

          <DistributedLoadList
            loads={distributedLoads}
            selectedId={selectedDistributedId}
            editingId={editingDistributedId}
            onSelect={onSelectDistributedLoad}
            onStartEdit={onStartDistributedEdit}
            onFinishEdit={onFinishDistributedEdit}
            onDelete={onDeleteDistributedLoad}
          />
        </div>
      )}
    </section>
  );
}
