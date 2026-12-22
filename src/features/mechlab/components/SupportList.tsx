import type { CSSProperties } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { supportLetter, type SupportInput } from "../engine/equilibrium";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import { supportTypeLabel } from "../lib/mechlabI18n";
import { SUPPORT_COLOR } from "../lib/palette";
import { bidiIsolate, IsolatedText, Ltr } from "./Ltr";

interface SupportListProps {
  supports: readonly SupportInput[];
  selectedId: string | null;
  editingId: string | null;
  onSelect: (id: string | null) => void;
  onStartEdit: (id: string) => void;
  onFinishEdit: () => void;
  onDelete: (id: string) => void;
}

/** List of supports with their letter, type, position and edit/delete controls. */
export function SupportList({
  supports,
  selectedId,
  editingId,
  onSelect,
  onStartEdit,
  onFinishEdit,
  onDelete,
}: SupportListProps) {
  const { t } = useI18n();
  return (
    <div className="ml-force-list ml-support-list">
      <div className="ml-subhead">
        <span>{t("mechlab.supportList.title")}</span>
        <span
          className="ml-count"
          aria-label={t("mechlab.supportList.countAria", { count: supports.length })}
        >
          {supports.length}
        </span>
      </div>

      {supports.length === 0 ? (
        <div className="ml-list-empty">
          <p>{t("mechlab.supportList.emptyTitle")}</p>
          <span>{t("mechlab.supportList.emptyHint")}</span>
        </div>
      ) : (
        <ul className="ml-force-items">
          {supports.map((support, index) => {
            const letter = supportLetter(index);
            const selected = support.id === selectedId;
            const editing = support.id === editingId;
            const typeLabel = supportTypeLabel(support.type, t);
            const angleSuffix =
              support.type === "roller"
                ? t("mechlab.supportList.surfaceSuffix", {
                    angle: trimTrailingZeros(formatNumber(support.surfaceAngleDeg, 1)),
                  })
                : "";

            return (
              <li
                key={support.id}
                className={`ml-force-item ml-support-item ${selected ? "is-selected" : ""} ${editing ? "is-editing" : ""}`}
                style={{ "--force-color": SUPPORT_COLOR } as CSSProperties}
              >
                <button
                  type="button"
                  className="ml-force-main"
                  aria-pressed={selected}
                  title={
                    editing
                      ? t("mechlab.supportList.currentlyEditing")
                      : selected
                        ? t("mechlab.supportList.clickToDeselect")
                        : t("mechlab.supportList.selectSupport")
                  }
                  onClick={() => {
                    if (editing) return;
                    onSelect(selected ? null : support.id);
                  }}
                >
                  <span className="ml-force-swatch ml-support-swatch" aria-hidden="true" />
                  <span className="ml-force-copy">
                    <span className="ml-force-line">
                      <strong>
                        <Ltr>{letter}</Ltr>
                      </strong>
                      <span>{typeLabel}</span>
                      <span className="ml-sep" aria-hidden="true">
                        ·
                      </span>
                      <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
                        ({formatNumber(support.x, 2)}, {formatNumber(support.y, 2)}) m
                      </span>
                    </span>
                    <span className="ml-force-meta">
                      {support.type === "pin" && (
                        <IsolatedText text={t("mechlab.supportList.metaPin")} />
                      )}
                      {support.type === "roller" && (
                        <>
                          <IsolatedText text={t("mechlab.supportList.metaRoller")} />
                          {angleSuffix && <IsolatedText text={angleSuffix} />}
                        </>
                      )}
                      {support.type === "fixed" && (
                        <IsolatedText text={t("mechlab.supportList.metaFixed")} />
                      )}
                    </span>
                  </span>
                </button>

                <div className="ml-force-actions">
                  <button
                    type="button"
                    className={`ml-icon-action ${editing ? "is-active" : ""}`}
                    aria-label={
                      editing
                        ? t("mechlab.supportList.finishEditAria", {
                            label: bidiIsolate(letter),
                          })
                        : t("mechlab.supportList.editAria", { label: bidiIsolate(letter) })
                    }
                    title={
                      editing
                        ? t("mechlab.supportList.finishEditing")
                        : t("mechlab.supportList.editSupport")
                    }
                    onClick={() => (editing ? onFinishEdit() : onStartEdit(support.id))}
                  >
                    {editing ? <Check size={14} /> : <Pencil size={13} />}
                  </button>
                  <button
                    type="button"
                    className="ml-icon-action is-danger"
                    aria-label={t("mechlab.supportList.deleteAria", {
                      label: bidiIsolate(letter),
                    })}
                    title={t("mechlab.supportList.deleteSupport")}
                    onClick={() => onDelete(support.id)}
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
