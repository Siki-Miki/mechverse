import type { CSSProperties } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { normalizeDegrees, type ForceInput } from "../engine/statics";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import { forceColorAt } from "../lib/palette";
import { bidiIsolate, Ltr } from "./Ltr";

interface ForceListProps {
  forces: readonly ForceInput[];
  selectedId: string | null;
  editingId: string | null;
  onSelect: (id: string | null) => void;
  onStartEdit: (id: string) => void;
  onFinishEdit: () => void;
  onDelete: (id: string) => void;
}

/** List of defined forces with selection, edit and delete controls. */
export function ForceList({
  forces,
  selectedId,
  editingId,
  onSelect,
  onStartEdit,
  onFinishEdit,
  onDelete,
}: ForceListProps) {
  const { t } = useI18n();
  return (
    <div className="ml-force-list">
      <div className="ml-subhead">
        <span>{t("mechlab.forceList.title")}</span>
        <span
          className="ml-count"
          aria-label={t("mechlab.forceList.countAria", { count: forces.length })}
        >
          {forces.length}
        </span>
      </div>

      {forces.length === 0 ? (
        <div className="ml-list-empty">
          <p>{t("mechlab.forceList.emptyTitle")}</p>
          <span>{t("mechlab.forceList.emptyHint")}</span>
        </div>
      ) : (
        <ul className="ml-force-items">
          {forces.map((force, index) => {
            const label = `F${index + 1}`;
            const color = forceColorAt(index);
            const selected = force.id === selectedId;
            const editing = force.id === editingId;
            const magnitudeText = `${trimTrailingZeros(formatNumber(force.magnitude, 2))} ${force.unit}`;
            const angleText = `${trimTrailingZeros(formatNumber(normalizeDegrees(force.angleDeg), 1))}°`;

            return (
              <li
                key={force.id}
                className={`ml-force-item ${selected ? "is-selected" : ""} ${editing ? "is-editing" : ""}`}
                style={{ "--force-color": color } as CSSProperties}
              >
                <button
                  type="button"
                  className="ml-force-main"
                  aria-pressed={selected}
                  title={
                    editing
                      ? t("mechlab.forceList.currentlyEditing")
                      : selected
                        ? t("mechlab.forceList.clickToDeselect")
                        : t("mechlab.forceList.selectForce")
                  }
                  onClick={() => {
                    if (editing) return;
                    onSelect(selected ? null : force.id);
                  }}
                >
                  <span className="ml-force-swatch" aria-hidden="true" />
                  <span className="ml-force-copy">
                    <span className="ml-force-line">
                      <strong>
                        <Ltr>{label}</Ltr>
                      </strong>
                      <Ltr>{magnitudeText}</Ltr>
                      <span className="ml-sep" aria-hidden="true">∠</span>
                      <Ltr>{angleText}</Ltr>
                    </span>
                    <span className="ml-force-meta">
                      {t("mechlab.forceList.at")}{" "}
                      <Ltr>
                        ({formatNumber(force.x, 2)}, {formatNumber(force.y, 2)}) m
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
                        ? t("mechlab.forceList.finishEditAria", { label: bidiIsolate(label) })
                        : t("mechlab.forceList.editAria", { label: bidiIsolate(label) })
                    }
                    title={
                      editing
                        ? t("mechlab.forceList.finishEditing")
                        : t("mechlab.forceList.editForce")
                    }
                    onClick={() => (editing ? onFinishEdit() : onStartEdit(force.id))}
                  >
                    {editing ? <Check size={14} /> : <Pencil size={13} />}
                  </button>
                  <button
                    type="button"
                    className="ml-icon-action is-danger"
                    aria-label={t("mechlab.forceList.deleteAria", { label: bidiIsolate(label) })}
                    title={t("mechlab.forceList.deleteForce")}
                    onClick={() => onDelete(force.id)}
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
