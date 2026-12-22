import type { CSSProperties } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { normalizeDegrees, type ForceInput } from "../engine/statics";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import { forceColorAt } from "../lib/palette";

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
  return (
    <div className="ml-force-list">
      <div className="ml-subhead">
        <span>Force system</span>
        <span className="ml-count" aria-label={`${forces.length} forces`}>
          {forces.length}
        </span>
      </div>

      {forces.length === 0 ? (
        <div className="ml-list-empty">
          <p>No forces defined yet.</p>
          <span>Add a force above or load an example system.</span>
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
                  title={editing ? "Currently editing" : selected ? "Click to deselect" : "Select force"}
                  onClick={() => {
                    if (editing) return;
                    onSelect(selected ? null : force.id);
                  }}
                >
                  <span className="ml-force-swatch" aria-hidden="true" />
                  <span className="ml-force-copy">
                    <span className="ml-force-line">
                      <strong>{label}</strong>
                      <span>{magnitudeText}</span>
                      <span className="ml-sep" aria-hidden="true">∠</span>
                      <span>{angleText}</span>
                    </span>
                    <span className="ml-force-meta">
                      at ({formatNumber(force.x, 2)}, {formatNumber(force.y, 2)}) m
                    </span>
                  </span>
                </button>

                <div className="ml-force-actions">
                  <button
                    type="button"
                    className={`ml-icon-action ${editing ? "is-active" : ""}`}
                    aria-label={editing ? `Finish editing ${label}` : `Edit ${label}`}
                    title={editing ? "Finish editing" : "Edit force"}
                    onClick={() => (editing ? onFinishEdit() : onStartEdit(force.id))}
                  >
                    {editing ? <Check size={14} /> : <Pencil size={13} />}
                  </button>
                  <button
                    type="button"
                    className="ml-icon-action is-danger"
                    aria-label={`Delete ${label}`}
                    title="Delete force"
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
