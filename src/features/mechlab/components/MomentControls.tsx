import { useId, useState, type FormEvent } from "react";
import { Plus, RotateCcw, RotateCw, Trash2, TriangleAlert } from "lucide-react";
import {
  MAX_MOMENT_NM,
  type AppliedMoment,
  type AppliedMomentSpec,
} from "../engine/equilibrium";
import { MAX_APPLIED_MOMENTS } from "../hooks/useMechLabWorkspace";
import { parseDraftNumber } from "../lib/forceDraft";
import { formatNumber } from "../lib/format";

interface MomentControlsProps {
  moments: readonly AppliedMoment[];
  onAdd: (spec: AppliedMomentSpec) => void;
  onDelete: (id: string) => void;
  /** True when the workspace already holds the maximum applied moments. */
  limitReached?: boolean;
}

function formatMomentValue(magnitudeNm: number): string {
  const magnitude = Math.abs(magnitudeNm);
  if (magnitude >= 1000) {
    return `${formatNumber(magnitude / 1000, 3)} kN·m`;
  }
  return `${formatNumber(magnitude, 2)} N·m`;
}

/** Add/remove free applied couples (N·m, CCW positive). */
export function MomentControls({
  moments,
  onAdd,
  onDelete,
  limitReached = false,
}: MomentControlsProps) {
  const id = useId();
  const [magnitude, setMagnitude] = useState("");
  const [sense, setSense] = useState<"ccw" | "cw">("ccw");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (limitReached) {
      setError(
        `Applied-moment limit reached (${MAX_APPLIED_MOMENTS}). Delete one to add another.`,
      );
      return;
    }
    const parsed = parseDraftNumber(magnitude);
    if (parsed === null) {
      setError(magnitude.trim() === "" ? "Enter a moment magnitude." : "Moment must be a number.");
      return;
    }
    if (parsed <= 0) {
      setError("Moment magnitude must be greater than zero. Use the direction toggle for sense.");
      return;
    }
    if (parsed > MAX_MOMENT_NM) {
      setError("Moment exceeds the supported range (±1e12 N·m).");
      return;
    }
    onAdd({ magnitudeNm: sense === "ccw" ? parsed : -parsed });
    setMagnitude("");
    setError(null);
  };

  return (
    <div className="ml-moment-block">
      <div className="ml-subhead">
        <span>Applied moments</span>
        <span className="ml-count" aria-label={`${moments.length} applied moments`}>
          {moments.length}
        </span>
      </div>

      <form className="ml-moment-form" onSubmit={handleSubmit} noValidate aria-label="Add applied moment">
        <div className="ml-moment-row">
          <div className="ml-moment-input-wrap">
            <label className="ml-sr-only" htmlFor={`${id}-magnitude`}>
              Applied moment magnitude in newton-metres
            </label>
            <input
              id={`${id}-magnitude`}
              className={`ml-input ${error ? "is-invalid" : ""}`}
              value={magnitude}
              onChange={(event) => {
                setMagnitude(event.target.value);
                if (error) setError(null);
              }}
              inputMode="decimal"
              placeholder="e.g. 4000"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            <span className="ml-affix ml-moment-unit" aria-hidden="true">
              N·m
            </span>
          </div>
          <div className="ml-unit-toggle" role="group" aria-label="Moment sense">
            <button
              type="button"
              className={`ml-unit-option ${sense === "ccw" ? "is-active" : ""}`}
              aria-pressed={sense === "ccw"}
              title="Counterclockwise (positive)"
              onClick={() => setSense("ccw")}
            >
              <RotateCcw size={11} aria-hidden="true" />
              CCW +
            </button>
            <button
              type="button"
              className={`ml-unit-option ${sense === "cw" ? "is-active" : ""}`}
              aria-pressed={sense === "cw"}
              title="Clockwise (negative)"
              onClick={() => setSense("cw")}
            >
              <RotateCw size={11} aria-hidden="true" />
              CW −
            </button>
          </div>
          <button
            type="submit"
            className="primary-btn ml-btn ml-moment-add"
            aria-label="Add applied moment"
            disabled={limitReached}
          >
            <Plus size={14} />
            Add
          </button>
        </div>
        {error && (
          <p className="ml-error" id={`${id}-error`} role="alert">
            {error}
          </p>
        )}
        {limitReached && (
          <div className="ml-form-warning" role="status">
            <TriangleAlert size={13} />
            <span>
              Applied-moment limit reached ({MAX_APPLIED_MOMENTS}). Delete one to add another.
            </span>
          </div>
        )}
        <p className="ml-type-hint">Free couple applied to the rigid body; CCW is positive.</p>
      </form>

      {moments.length === 0 ? (
        <p className="ml-moment-empty">No external moments applied.</p>
      ) : (
        <ul className="ml-moment-list">
          {moments.map((moment, index) => (
            <li key={moment.id} className="ml-moment-item">
              <span className="ml-moment-name">M{index + 1}</span>
              <span className="ml-moment-value">
                {formatMomentValue(moment.magnitudeNm)}{" "}
                <small>{moment.magnitudeNm >= 0 ? "CCW +" : "CW −"}</small>
              </span>
              <button
                type="button"
                className="ml-icon-action is-danger"
                aria-label={`Delete applied moment M${index + 1}`}
                title="Delete applied moment"
                onClick={() => onDelete(moment.id)}
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
