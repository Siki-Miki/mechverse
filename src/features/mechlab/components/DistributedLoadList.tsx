import type { CSSProperties } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import {
  distributedLoadKind,
  type DistributedLoadInput,
} from "../engine/distributedLoads";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import { distributedKindLabel } from "../lib/mechlabI18n";
import { distributedColorAt } from "../lib/palette";
import { bidiIsolate, Ltr } from "./Ltr";

interface DistributedLoadListProps {
  loads: readonly DistributedLoadInput[];
  selectedId: string | null;
  editingId: string | null;
  onSelect: (id: string | null) => void;
  onStartEdit: (id: string) => void;
  onFinishEdit: () => void;
  onDelete: (id: string) => void;
}

/** List of distributed loads with selection, edit and delete controls. */
export function DistributedLoadList({
  loads,
  selectedId,
  editingId,
  onSelect,
  onStartEdit,
  onFinishEdit,
  onDelete,
}: DistributedLoadListProps) {
  const { t } = useI18n();
  return (
    <div className="ml-force-list ml-dl-list">
      <div className="ml-subhead">
        <span>{t("mechlab.distributedList.title")}</span>
        <span
          className="ml-count"
          aria-label={t("mechlab.distributedList.countAria", { count: loads.length })}
        >
          {loads.length}
        </span>
      </div>

      {loads.length === 0 ? (
        <div className="ml-list-empty">
          <p>{t("mechlab.distributedList.emptyTitle")}</p>
          <span>{t("mechlab.distributedList.emptyHint")}</span>
        </div>
      ) : (
        <ul className="ml-force-items">
          {loads.map((load, index) => {
            const label = `D${index + 1}`;
            const color = distributedColorAt(index);
            const selected = load.id === selectedId;
            const editing = load.id === editingId;
            const kind = distributedLoadKind(load) ?? "uniform";
            const w1Text = trimTrailingZeros(formatNumber(load.w1, 2));
            const w2Text = trimTrailingZeros(formatNumber(load.w2, 2));
            const intensityText =
              kind === "uniform"
                ? `${w1Text} ${load.unit}`
                : `${w1Text} → ${w2Text} ${load.unit}`;
            const angleText = `${trimTrailingZeros(formatNumber(load.angleDeg, 1))}°`;

            return (
              <li
                key={load.id}
                className={`ml-force-item ml-dl-item ${selected ? "is-selected" : ""} ${editing ? "is-editing" : ""}`}
                style={{ "--force-color": color } as CSSProperties}
              >
                <button
                  type="button"
                  className="ml-force-main"
                  aria-pressed={selected}
                  title={
                    editing
                      ? t("mechlab.distributedList.currentlyEditing")
                      : selected
                        ? t("mechlab.distributedList.clickToDeselect")
                        : t("mechlab.distributedList.selectLoad")
                  }
                  onClick={() => {
                    if (editing) return;
                    onSelect(selected ? null : load.id);
                  }}
                >
                  <span className="ml-force-swatch ml-dl-swatch" aria-hidden="true" />
                  <span className="ml-force-copy">
                    <span className="ml-force-line">
                      <strong>
                        <Ltr>{label}</Ltr>
                      </strong>
                      <span>{distributedKindLabel(kind, t)}</span>
                      <span className="ml-sep" aria-hidden="true">
                        ·
                      </span>
                      <Ltr>{intensityText}</Ltr>
                    </span>
                    <span className="ml-force-meta">
                      <Ltr>
                        ({formatNumber(load.x1, 2)} → {formatNumber(load.x2, 2)}) m
                      </Ltr>
                      <span className="ml-sep" aria-hidden="true">
                        ·
                      </span>
                      <Ltr>
                        ∠ {angleText}
                      </Ltr>
                    </span>
                  </span>
                </button>

                <div className="ml-force-actions">
                  <button
                    type="button"
                    className={`ml-icon-action ${editing ? "is-active" : ""}`}
                    aria-label={
                      editing
                        ? t("mechlab.distributedList.finishEditAria", {
                            label: bidiIsolate(label),
                          })
                        : t("mechlab.distributedList.editAria", {
                            label: bidiIsolate(label),
                          })
                    }
                    title={
                      editing
                        ? t("mechlab.distributedList.finishEditing")
                        : t("mechlab.distributedList.editLoad")
                    }
                    onClick={() => (editing ? onFinishEdit() : onStartEdit(load.id))}
                  >
                    {editing ? <Check size={14} /> : <Pencil size={13} />}
                  </button>
                  <button
                    type="button"
                    className="ml-icon-action is-danger"
                    aria-label={t("mechlab.distributedList.deleteAria", {
                      label: bidiIsolate(label),
                    })}
                    title={t("mechlab.distributedList.deleteLoad")}
                    onClick={() => onDelete(load.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
