import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { Check, Plus, RotateCcw, TriangleAlert } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import {
  FORCE_UNITS,
  type ForceSpec,
  type ForceUnit,
} from "../engine/statics";
import {
  convertDraftUnit,
  emptyDraft,
  validateDraft,
  type DraftField,
  type ForceDraft,
} from "../lib/forceDraft";
import { translateValidationError } from "../lib/mechlabI18n";
import { IsolatedText, renderIsolationMarkers } from "./Ltr";

interface ForceFormProps {
  mode: "add" | "edit";
  initialDraft: ForceDraft;
  accentColor?: string;
  /** Add mode: appends the force. Edit mode: confirms and closes the editor. */
  onSubmit: (spec: ForceSpec) => void;
  /** Edit mode only: called with valid values so results update live. */
  onLiveChange?: (spec: ForceSpec) => void;
  /** Edit mode only: restores the values captured when editing began. */
  onCancel?: () => void;
}

type TouchedMap = Record<DraftField, boolean>;

const untouched: TouchedMap = { magnitude: false, angleDeg: false, x: false, y: false };

export function ForceForm({
  mode,
  initialDraft,
  accentColor,
  onSubmit,
  onLiveChange,
  onCancel,
}: ForceFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const [draft, setDraft] = useState<ForceDraft>(initialDraft);
  const [touched, setTouched] = useState<TouchedMap>(untouched);
  const [attempted, setAttempted] = useState(false);
  const magnitudeInputRef = useRef<HTMLInputElement | null>(null);
  const lastLiveRef = useRef<string | null>(null);

  const validation = validateDraft(draft);

  // Edit mode: push every valid keystroke to the workspace for live analysis.
  useEffect(() => {
    if (mode !== "edit" || !onLiveChange) return;
    const result = validateDraft(draft);
    if (!result.valid) return;
    const serialized = JSON.stringify(result.values);
    if (lastLiveRef.current === null) {
      // Skip the initial mount: the workspace already holds these values.
      lastLiveRef.current = serialized;
      return;
    }
    if (lastLiveRef.current === serialized) return;
    lastLiveRef.current = serialized;
    onLiveChange(result.values);
  }, [draft, mode, onLiveChange]);

  const ids = {
    magnitude: `${formId}-magnitude`,
    angleDeg: `${formId}-angle`,
    x: `${formId}-x`,
    y: `${formId}-y`,
    pointLabel: `${formId}-point-label`,
  } as const;

  const errorFor = (field: DraftField): string | undefined => {
    if (touched[field] || attempted) return validation.errors[field];
    if (draft[field].trim() === "") return undefined;
    return validation.errors[field];
  };

  const handleChange = (field: DraftField, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const markTouched = (field: DraftField) => {
    setTouched((previous) => (previous[field] ? previous : { ...previous, [field]: true }));
  };

  const handleUnitChange = (unit: ForceUnit) => {
    setDraft((previous) => convertDraftUnit(previous, unit));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    const result = validateDraft(draft);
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
    // Keep the chosen unit for rapid entry; clear the rest.
    setDraft(emptyDraft(draft.unit));
    setTouched(untouched);
    setAttempted(false);
    magnitudeInputRef.current?.focus();
  };

  const bannerStyle = accentColor
    ? ({ "--force-color": accentColor } as CSSProperties)
    : undefined;

  const renderError = (field: DraftField) => {
    const message = errorFor(field);
    if (!message) return null;
    return (
      <p className="ml-error" id={`${formId}-${field}-error`} role="alert">
        <IsolatedText text={translateValidationError(message, t)} />
      </p>
    );
  };

  return (
    <form
      className="ml-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label={mode === "edit" ? t("mechlab.forceForm.editAria") : t("mechlab.forceForm.addAria")}
    >
      {mode === "edit" && (
        <div className="ml-edit-banner" style={bannerStyle}>
          <span className="ml-edit-banner-dot" />
          {t("mechlab.forceForm.editBanner")}
        </div>
      )}

      <div className="ml-field">
        <div className="ml-label-row">
          <label htmlFor={ids.magnitude}>{t("mechlab.forceForm.magnitude")}</label>
          <div
            className="ml-unit-toggle"
            role="group"
            aria-label={t("mechlab.forceForm.magnitudeUnitAria")}
          >
            {FORCE_UNITS.map((unit) => (
              <button
                key={unit}
                type="button"
                className={`ml-unit-option ${draft.unit === unit ? "is-active" : ""}`}
                aria-pressed={draft.unit === unit}
                onClick={() => handleUnitChange(unit)}
              >
                {unit}
              </button>
            ))}
          </div>
        </div>
        <input
          id={ids.magnitude}
          ref={magnitudeInputRef}
          className={`ml-input ${errorFor("magnitude") ? "is-invalid" : ""}`}
          value={draft.magnitude}
          onChange={(event) => handleChange("magnitude", event.target.value)}
          onBlur={() => markTouched("magnitude")}
          inputMode="decimal"
          placeholder={renderIsolationMarkers(
            t("mechlab.forceForm.magnitudePlaceholder", { value: "5" }),
          )}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={errorFor("magnitude") ? true : undefined}
          aria-describedby={errorFor("magnitude") ? `${formId}-magnitude-error` : undefined}
        />
        {renderError("magnitude")}
      </div>

      <div className="ml-field">
        <div className="ml-label-row">
          <label htmlFor={ids.angleDeg}>{t("mechlab.forceForm.directionAngle")}</label>
          <span className="ml-hint">
            <IsolatedText text={t("mechlab.forceForm.ccwFromX")} />
          </span>
        </div>
        <div className={`ml-input-affix ${errorFor("angleDeg") ? "is-invalid" : ""}`}>
          <input
            id={ids.angleDeg}
            value={draft.angleDeg}
            onChange={(event) => handleChange("angleDeg", event.target.value)}
            onBlur={() => markTouched("angleDeg")}
            inputMode="decimal"
            placeholder={renderIsolationMarkers(
              t("mechlab.forceForm.anglePlaceholder", { value: "30" }),
            )}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={errorFor("angleDeg") ? true : undefined}
            aria-describedby={errorFor("angleDeg") ? `${formId}-angleDeg-error` : undefined}
          />
          <span className="ml-affix" aria-hidden="true">
            °
          </span>
        </div>
        {renderError("angleDeg")}
      </div>

      <div className="ml-field">
        <div className="ml-label-row">
          <span className="ml-label-text" id={ids.pointLabel}>
            {t("mechlab.forceForm.applicationPoint")}
          </span>
          <span className="ml-hint">
            <IsolatedText text={t("mechlab.forceForm.xyInMetres")} />
          </span>
        </div>
        <div className="ml-point-grid" role="group" aria-labelledby={ids.pointLabel}>
          <div className="ml-subfield">
            <label htmlFor={ids.x}>
              <IsolatedText text={t("mechlab.forceForm.xLabel")} />
            </label>
            <input
              id={ids.x}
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
              <IsolatedText text={t("mechlab.forceForm.yLabel")} />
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

      {mode === "edit" && !validation.valid && (
        <div className="ml-form-warning" role="status">
          <TriangleAlert size={13} />
          <span>{t("mechlab.forceForm.invalidWarning")}</span>
        </div>
      )}

      <div className="ml-form-actions">
        {mode === "edit" && (
          <button type="button" className="outline-btn ml-btn" onClick={onCancel}>
            <RotateCcw size={13} />
            {t("mechlab.forceForm.cancel")}
          </button>
        )}
        <button type="submit" className="primary-btn ml-btn ml-btn-primary">
          {mode === "edit" ? (
            <>
              <Check size={15} />
              {t("mechlab.forceForm.done")}
            </>
          ) : (
            <>
              <Plus size={15} />
              {t("mechlab.forceForm.add")}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
