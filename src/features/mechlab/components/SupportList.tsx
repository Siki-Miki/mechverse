import type { CSSProperties } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import {
  SUPPORT_TYPE_LABELS,
  supportLetter,
  type SupportInput,
} from "../engine/equilibrium";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import { SUPPORT_COLOR } from "../lib/palette";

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
  return (
    <div className="ml-force-list ml-support-list">
      <div className="ml-subhead">
        <span>Supports</span>
        <span className="ml-count" aria-label={`${supports.length} supports`}>
          {supports.length}
        </span>
      </div>

      {supports.length === 0 ? (
        <div className="ml-list-empty">
          <p>No supports defined yet.</p>
          <span>Add a pin, roller or fixed support above to calculate reactions.</span>
        </div>
      ) : (
        <ul className="ml-force-items">
          {supports.map((support, index) => {
            const letter = supportLetter(index);
            const selected = support.id === selectedId;
            const editing = support.id === editingId;
            const typeLabel = SUPPORT_TYPE_LABELS[support.type];
            const angleText =
              support.type === "roller"
                ? ` · surface ${trimTrailingZeros(formatNumber(support.surfaceAngleDeg, 1))}°`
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
                      ? "Currently editing"
                      : selected
                        ? "Click to deselect"
                        : "Select support"
                  }
                  onClick={() => {
                    if (editing) return;
                    onSelect(selected ? null : support.id);
                  }}
                >
                  <span className="ml-force-swatch ml-support-swatch" aria-hidden="true" />
                  <span className="ml-force-copy">
                    <span className="ml-force-line">
                      <strong>{letter}</strong>
                      <span>{typeLabel}</span>
                      <span className="ml-sep" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        ({formatNumber(support.x, 2)}, {formatNumber(support.y, 2)}) m
                      </span>
                    </span>
                    <span className="ml-force-meta">
                      {support.type === "pin" && "Reactions: Rx, Ry"}
                      {support.type === "roller" && `Reaction ⟂ surface${angleText}`}
                      {support.type === "fixed" && "Reactions: Rx, Ry, Mz"}
                    </span>
                  </span>
                </button>

                <div className="ml-force-actions">
                  <button
                    type="button"
                    className={`ml-icon-action ${editing ? "is-active" : ""}`}
                    aria-label={editing ? `Finish editing support ${letter}` : `Edit support ${letter}`}
                    title={editing ? "Finish editing" : "Edit support"}
                    onClick={() => (editing ? onFinishEdit() : onStartEdit(support.id))}
                  >
                    {editing ? <Check size={14} /> : <Pencil size={13} />}
                  </button>
                  <button
                    type="button"
                    className="ml-icon-action is-danger"
                    aria-label={`Delete support ${letter}`}
                    title="Delete support"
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
