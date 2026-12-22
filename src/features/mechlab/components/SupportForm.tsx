import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Check, Plus, RotateCcw, TriangleAlert } from "lucide-react";
import { useI18n, type TranslationKey } from "../../../i18n/I18nContext";
import {
  MAX_SUPPORTS,
  SUPPORT_TYPES,
  type SupportSpec,
  type SupportType,
} from "../engine/equilibrium";
import { normalizeDegrees } from "../engine/statics";
import { parseDraftNumber } from "../lib/forceDraft";
import { supportTypeLabel, translateValidationError } from "../lib/mechlabI18n";
import {
  emptySupportDraft,
  validateSupportDraft,
  type SupportDraft,
  type SupportDraftField,
} from "../lib/supportDraft";
import { IsolatedText, renderIsolationMarkers } from "./Ltr";

interface SupportFormProps {
  mode: "add" | "edit";
  initialDraft: SupportDraft;
  /** Add mode: appends the support. Edit mode: confirms and closes the editor. */
  onSubmit: (spec: SupportSpec) => void;
  /** Edit mode only: called with valid values so reactions update live. */
  onLiveChange?: (spec: SupportSpec) => void;
  /** Edit mode only: restores the values captured when editing began. */
  onCancel?: () => void;
  /** Add mode only: true when the workspace already holds the maximum supports. */
  limitReached?: boolean;
}

type TouchedMap = Record<SupportDraftField, boolean>;
const untouched: TouchedMap = { type: false, x: false, y: false, surfaceAngleDeg: false };

export function SupportForm({
  mode,
  initialDraft,
  onSubmit,
  onLiveChange,
  onCancel,
  limitReached = false,
}: SupportFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const typeDetail = (type: SupportType): string =>
    t(`mechlab.supportForm.typeDetails.${type}` as TranslationKey);
  const [draft, setDraft] = useState<SupportDraft>(initialDraft);
  const [touched, setTouched] = useState<TouchedMap>(untouched);
  const [attempted, setAttempted] = useState(false);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const lastLiveRef = useRef<string | null>(null);

  const validation = validateSupportDraft(draft);

  useEffect(() => {
    if (mode !== "edit" || !onLiveChange) return;
    const result = validateSupportDraft(draft);
    if (!result.valid) return;
    const serialized = JSON.stringify(result.values);
    if (lastLiveRef.current === null) {
      lastLiveRef.current = serialized;
      return;
    }
    if (lastLiveRef.current === serialized) return;
    lastLiveRef.current = serialized;
    onLiveChange(result.values);
  }, [draft, mode, onLiveChange]);

  const ids = {
    x: `${formId}-x`,
    y: `${formId}-y`,
    angle: `${formId}-surface-angle`,
    positionLabel: `${formId}-position-label`,
  } as const;

  const errorFor = (field: SupportDraftField): string | undefined =>
    touched[field] || attempted ? validation.errors[field] : undefined;

  const handleChange = (field: SupportDraftField, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const markTouched = (field: SupportDraftField) => {
    setTouched((previous) => (previous[field] ? previous : { ...previous, [field]: true }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "add" && limitReached) return;
    setAttempted(true);
    const result = validateSupportDraft(draft);
    if (!result.valid) return;

    if (mode === "edit") {
      const serialized = JSON.stringify(result.values);
      if (onLiveChange && lastLiveRef.current !== serialized) {
        lastLiveRef.current = serialized;
        onLiveChange(result.values);
      }
      onSubmit(result.values);
      return;
    }

    onSubmit(result.values);
    setDraft(emptySupportDraft(draft.type));
    setTouched(untouched);
    setAttempted(false);
    firstInputRef.current?.focus();
  };

  const renderError = (field: SupportDraftField) => {
    const message = errorFor(field);
    if (!message) return null;
    return (
      <p className="ml-error" id={`${formId}-${field}-error`} role="alert">
        <IsolatedText text={translateValidationError(message, t)} />
      </p>
    );
  };

  const parsedAngle = parseDraftNumber(draft.surfaceAngleDeg);
  const normalAngle =
    parsedAngle === null ? null : normalizeDegrees(parsedAngle + 90);

  return (
    <form
      className="ml-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label={
        mode === "edit" ? t("mechlab.supportForm.editAria") : t("mechlab.supportForm.addAria")
      }
    >
      {mode === "edit" && (
        <div className="ml-edit-banner ml-edit-banner-support">
          <span className="ml-edit-banner-dot" />
          {t("mechlab.supportForm.editBanner")}
        </div>
      )}

      <div className="ml-field">
        <div className="ml-label-row">
          <span className="ml-label-text" id={`${formId}-type-label`}>
            {t("mechlab.supportForm.typeLabel")}
          </span>
          <span className="ml-hint">{t("mechlab.supportForm.typesHint")}</span>
        </div>
        <div
          className="ml-type-toggle"
          role="group"
          aria-labelledby={`${formId}-type-label`}
        >
          {SUPPORT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`ml-type-option ${draft.type === type ? "is-active" : ""}`}
              aria-pressed={draft.type === type}
              title={renderIsolationMarkers(typeDetail(type))}
              onClick={() => handleChange("type", type)}
            >
              {supportTypeLabel(type, t)}
            </button>
          ))}
        </div>
        <p className="ml-type-hint">
          <IsolatedText text={typeDetail(draft.type)} />
        </p>
      </div>

      <div className="ml-field">
        <div className="ml-label-row">
          <span className="ml-label-text" id={ids.positionLabel}>
            {t("mechlab.supportForm.positionLabel")}
          </span>
          <span className="ml-hint">
            <IsolatedText text={t("mechlab.supportForm.xyInMetres")} />
          </span>
        </div>
        <div className="ml-point-grid" role="group" aria-labelledby={ids.positionLabel}>
          <div className="ml-subfield">
            <label htmlFor={ids.x}>
              <IsolatedText text={t("mechlab.supportForm.xLabel")} />
            </label>
            <input
              id={ids.x}
              ref={firstInputRef}
              className={`ml-input ${errorFor("x") ? "is-invalid" : ""}`}
              value={draft.x}
              onChange={(event) => handleChange("x", event.target.value)}
              onBlur={() => markTouched("x")}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errorFor("x") ? true : undefined}
              aria-describedby={errorFor("x") ? `${formId}-x-error` : undefined}
            />
            {renderError("x")}
          </div>
          <div className="ml-subfield">
            <label htmlFor={ids.y}>
              <IsolatedText text={t("mechlab.supportForm.yLabel")} />
            </label>
            <input
              id={ids.y}
              className={`ml-input ${errorFor("y") ? "is-invalid" : ""}`}
              value={draft.y}
              onChange={(event) => handleChange("y", event.target.value)}
              onBlur={() => markTouched("y")}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errorFor("y") ? true : undefined}
              aria-describedby={errorFor("y") ? `${formId}-y-error` : undefined}
            />
            {renderError("y")}
          </div>
        </div>
      </div>

      {draft.type === "roller" && (
        <div className="ml-field">
          <div className="ml-label-row">
            <label htmlFor={ids.angle}>{t("mechlab.supportForm.surfaceAngle")}</label>
            <span className="ml-hint">
              <IsolatedText text={t("mechlab.supportForm.ccwFromX")} />
            </span>
          </div>
          <div className={`ml-input-affix ${errorFor("surfaceAngleDeg") ? "is-invalid" : ""}`}>
            <input
              id={ids.angle}
              value={draft.surfaceAngleDeg}
              onChange={(event) => handleChange("surfaceAngleDeg", event.target.value)}
              onBlur={() => markTouched("surfaceAngleDeg")}
              inputMode="decimal"
              placeholder={renderIsolationMarkers(
                t("mechlab.supportForm.anglePlaceholder", { value: "30" }),
              )}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errorFor("surfaceAngleDeg") ? true : undefined}
              aria-describedby={
                errorFor("surfaceAngleDeg") ? `${formId}-surfaceAngleDeg-error` : undefined
              }
            />
            <span className="ml-affix" aria-hidden="true">
              °
            </span>
          </div>
          {renderError("surfaceAngleDeg")}
          <p className="ml-type-hint">
            <IsolatedText
              text={
                normalAngle === null
                  ? t("mechlab.supportForm.normalHintDefault")
                  : t("mechlab.supportForm.normalHintAt", {
                      angle: Number(normalAngle.toFixed(2)),
                    })
              }
            />
          </p>
        </div>
      )}

      {mode === "edit" && !validation.valid && (
        <div className="ml-form-warning" role="status">
          <TriangleAlert size={13} />
          <span>{t("mechlab.supportForm.invalidWarning")}</span>
        </div>
      )}

      {mode === "add" && limitReached && (
        <div className="ml-form-warning" role="status">
          <TriangleAlert size={13} />
          <span>
            <IsolatedText
              text={t("mechlab.supportForm.limitWarning", { max: MAX_SUPPORTS })}
            />
          </span>
        </div>
      )}

      <div className="ml-form-actions">
        {mode === "edit" && (
          <button type="button" className="outline-btn ml-btn" onClick={onCancel}>
            <RotateCcw size={13} />
            {t("mechlab.supportForm.cancel")}
          </button>
        )}
        <button
          type="submit"
          className="primary-btn ml-btn ml-btn-primary"
          disabled={mode === "add" && limitReached}
        >
          {mode === "edit" ? (
            <>
              <Check size={15} />
              {t("mechlab.supportForm.done")}
            </>
          ) : (
            <>
              <Plus size={15} />
              {t("mechlab.supportForm.add")}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
