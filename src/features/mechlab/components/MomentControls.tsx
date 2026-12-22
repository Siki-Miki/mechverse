import { useId, useState, type FormEvent } from "react";
import { Plus, RotateCcw, RotateCw, Trash2, TriangleAlert } from "lucide-react";
import { useI18n, type TranslationKey } from "../../../i18n/I18nContext";
import {
  MAX_MOMENT_NM,
  type AppliedMoment,
  type AppliedMomentSpec,
} from "../engine/equilibrium";
import { MAX_APPLIED_MOMENTS } from "../hooks/useMechLabWorkspace";
import { parseDraftNumber } from "../lib/forceDraft";
import { formatNumber } from "../lib/format";
import { bidiIsolate, IsolatedText, Ltr, renderIsolationMarkers } from "./Ltr";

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
  const { t } = useI18n();
  const id = useId();
  const [magnitude, setMagnitude] = useState("");
  const [sense, setSense] = useState<"ccw" | "cw">("ccw");
  const [error, setError] = useState<TranslationKey | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (limitReached) {
      setError("mechlab.moments.limitWarning");
      return;
    }
    const parsed = parseDraftNumber(magnitude);
    if (parsed === null) {
      setError(
        magnitude.trim() === "" ? "mechlab.moments.errorEmpty" : "mechlab.moments.errorNan",
      );
      return;
    }
    if (parsed <= 0) {
      setError("mechlab.moments.errorNotPositive");
      return;
    }
    if (parsed > MAX_MOMENT_NM) {
      setError("mechlab.moments.errorRange");
      return;
    }
    onAdd({ magnitudeNm: sense === "ccw" ? parsed : -parsed });
    setMagnitude("");
    setError(null);
  };

  return (
    <div className="ml-moment-block">
      <div className="ml-subhead">
        <span>{t("mechlab.moments.title")}</span>
        <span
          className="ml-count"
          aria-label={t("mechlab.moments.countAria", { count: moments.length })}
        >
          {moments.length}
        </span>
      </div>

      <form
        className="ml-moment-form"
        onSubmit={handleSubmit}
        noValidate
        aria-label={t("mechlab.moments.formAria")}
      >
        <div className="ml-moment-row">
          <div className="ml-moment-input-wrap">
            <label className="ml-sr-only" htmlFor={`${id}-magnitude`}>
              {t("mechlab.moments.magnitudeLabel")}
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
              placeholder={renderIsolationMarkers(
                t("mechlab.moments.magnitudePlaceholder", { value: "4000" }),
              )}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            <span className="ml-affix ml-moment-unit" aria-hidden="true" dir="ltr">
              N·m
            </span>
          </div>
          <div
            className="ml-unit-toggle"
            role="group"
            aria-label={t("mechlab.moments.senseAria")}
          >
            <button
              type="button"
              className={`ml-unit-option ${sense === "ccw" ? "is-active" : ""}`}
              aria-pressed={sense === "ccw"}
              title={t("mechlab.moments.ccwTitle")}
              onClick={() => setSense("ccw")}
            >
              <RotateCcw size={11} aria-hidden="true" />
              <Ltr>{t("mechlab.common.ccwPlus")}</Ltr>
            </button>
            <button
              type="button"
              className={`ml-unit-option ${sense === "cw" ? "is-active" : ""}`}
              aria-pressed={sense === "cw"}
              title={t("mechlab.moments.cwTitle")}
              onClick={() => setSense("cw")}
            >
              <RotateCw size={11} aria-hidden="true" />
              <Ltr>{t("mechlab.common.cwMinus")}</Ltr>
            </button>
          </div>
          <button
            type="submit"
            className="primary-btn ml-btn ml-moment-add"
            aria-label={t("mechlab.moments.addAria")}
            disabled={limitReached}
          >
            <Plus size={14} />
            {t("mechlab.moments.add")}
          </button>
        </div>
        {error && (
          <p className="ml-error" id={`${id}-error`} role="alert">
            <IsolatedText text={t(error, { max: MAX_APPLIED_MOMENTS })} />
          </p>
        )}
        {limitReached && (
          <div className="ml-form-warning" role="status">
            <TriangleAlert size={13} />
            <span>
              <IsolatedText
                text={t("mechlab.moments.limitWarning", { max: MAX_APPLIED_MOMENTS })}
              />
            </span>
          </div>
        )}
        <p className="ml-type-hint">{t("mechlab.moments.hint")}</p>
      </form>

      {moments.length === 0 ? (
        <p className="ml-moment-empty">{t("mechlab.moments.empty")}</p>
      ) : (
        <ul className="ml-moment-list">
          {moments.map((moment, index) => (
            <li key={moment.id} className="ml-moment-item">
              <span className="ml-moment-name">
                <Ltr>M{index + 1}</Ltr>
              </span>
              <span className="ml-moment-value">
                <Ltr>{formatMomentValue(moment.magnitudeNm)}</Ltr>{" "}
                <small>
                  <Ltr>
                    {moment.magnitudeNm >= 0
                      ? t("mechlab.common.ccwPlus")
                      : t("mechlab.common.cwMinus")}
                  </Ltr>
                </small>
              </span>
              <button
                type="button"
                className="ml-icon-action is-danger"
                aria-label={t("mechlab.moments.deleteAria", {
                  label: bidiIsolate(`M${index + 1}`),
                })}
                title={t("mechlab.moments.deleteTitle")}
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
