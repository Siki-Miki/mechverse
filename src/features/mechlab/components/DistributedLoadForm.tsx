import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { Check, Plus, RotateCcw, TriangleAlert } from "lucide-react";
import { useI18n, type TranslationKey } from "../../../i18n/I18nContext";
import {
  DISTRIBUTED_LOAD_UNITS,
  MAX_DISTRIBUTED_LOADS,
  type DistributedLoadKind,
  type DistributedLoadSpec,
  type DistributedLoadUnit,
} from "../engine/distributedLoads";
import {
  convertDistributedDraftUnit,
  emptyDistributedDraft,
  switchDistributedDraftKind,
  validateDistributedLoadDraft,
  type DistributedLoadDraft,
  type DistributedLoadDraftField,
} from "../lib/distributedLoadDraft";
import { distributedKindLabel, translateValidationError } from "../lib/mechlabI18n";
import { IsolatedText, renderIsolationMarkers } from "./Ltr";

interface DistributedLoadFormProps {
  mode: "add" | "edit";
  initialDraft: DistributedLoadDraft;
  accentColor?: string;
  /** Add mode: appends the load. Edit mode: confirms and closes the editor. */
  onSubmit: (spec: DistributedLoadSpec) => void;
  /** Edit mode only: called with valid values so results update live. */
  onLiveChange?: (spec: DistributedLoadSpec) => void;
  /** Edit mode only: restores the values captured when editing began. */
  onCancel?: () => void;
  /** Add mode only: true when the workspace already holds the maximum loads. */
  limitReached?: boolean;
}

type TouchedMap = Record<DistributedLoadDraftField, boolean>;

const untouched: TouchedMap = {
  x1: false,
  x2: false,
  w1: false,
  w2: false,
  angleDeg: false,
};

const KINDS: readonly DistributedLoadKind[] = ["uniform", "triangular", "trapezoidal"];

const KIND_HINT_KEYS: Record<DistributedLoadKind, TranslationKey> = {
  uniform: "mechlab.distributedForm.kindHintUniform",
  triangular: "mechlab.distributedForm.kindHintTriangular",
  trapezoidal: "mechlab.distributedForm.kindHintTrapezoidal",
};

export function DistributedLoadForm({
  mode,
  initialDraft,
  accentColor,
  onSubmit,
  onLiveChange,
  onCancel,
  limitReached = false,
}: DistributedLoadFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const [draft, setDraft] = useState<DistributedLoadDraft>(initialDraft);
  const [touched, setTouched] = useState<TouchedMap>(untouched);
  const [attempted, setAttempted] = useState(false);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const lastLiveRef = useRef<string | null>(null);

  const validation = validateDistributedLoadDraft(draft);

  // Edit mode: push every valid keystroke to the workspace for live analysis.
  useEffect(() => {
    if (mode !== "edit" || !onLiveChange) return;
    const result = validateDistributedLoadDraft(draft);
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
    x1: `${formId}-x1`,
    x2: `${formId}-x2`,
    w1: `${formId}-w1`,
    w2: `${formId}-w2`,
    angleDeg: `${formId}-angle`,
    segmentLabel: `${formId}-segment-label`,
    intensityLabel: `${formId}-intensity-label`,
  } as const;

  const errorFor = (field: DistributedLoadDraftField): string | undefined =>
    touched[field] || attempted ? validation.errors[field] : undefined;

  const markTouched = (field: DistributedLoadDraftField) => {
    setTouched((previous) =>
      previous[field] ? previous : { ...previous, [field]: true },
    );
  };

  const handleFieldChange = (field: DistributedLoadDraftField, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const handleIntensityChange = (
    field: "w1" | "w2",
    value: string,
  ) => {
    setDraft((previous) => {
      if (previous.kind === "uniform") {
        return { ...previous, w1: value, w2: value };
      }
      return { ...previous, [field]: value };
    });
  };

  const handleKindChange = (kind: DistributedLoadKind) => {
    setDraft((previous) => switchDistributedDraftKind(previous, kind));
  };

  const handleUnitChange = (unit: DistributedLoadUnit) => {
    setDraft((previous) => convertDistributedDraftUnit(previous, unit));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "add" && limitReached) return;
    setAttempted(true);
    const result = validateDistributedLoadDraft(draft);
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
    // Keep the chosen unit and shape for rapid entry; clear the rest.
    setDraft({ ...emptyDistributedDraft(draft.unit), kind: draft.kind });
    setTouched(untouched);
    setAttempted(false);
    firstInputRef.current?.focus();
  };

  const bannerStyle = accentColor
    ? ({ "--force-color": accentColor } as CSSProperties)
    : undefined;

  const renderError = (field: DistributedLoadDraftField) => {
    const message = errorFor(field);
    if (!message) return null;
    return (
      <p className="ml-error" id={`${formId}-${field}-error`} role="alert">
        <IsolatedText text={translateValidationError(message, t)} />
      </p>
    );
  };

  const renderIntensityInput = (
    field: "w1" | "w2",
    id: string,
    labelKey: TranslationKey,
  ) => (
    <div className="ml-subfield">
      <label htmlFor={id}>
        <IsolatedText text={t(labelKey)} />
      </label>
      <input
        id={id}
        className={`ml-input ${errorFor(field) ? "is-invalid" : ""}`}
        value={draft[field]}
        onChange={(event) => handleIntensityChange(field, event.target.value)}
        onBlur={() => markTouched(field)}
        inputMode="decimal"
        placeholder={renderIsolationMarkers(
          t("mechlab.distributedForm.intensityPlaceholder", { value: "4" }),
        )}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={errorFor(field) ? true : undefined}
        aria-describedby={errorFor(field) ? `${formId}-${field}-error` : undefined}
      />
      {renderError(field)}
    </div>
  );

  return (
    <form
      className="ml-form ml-dl-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label={
        mode === "edit"
          ? t("mechlab.distributedForm.editAria")
          : t("mechlab.distributedForm.addAria")
      }
    >
      {mode === "edit" && (
        <div className="ml-edit-banner ml-dl-edit-banner" style={bannerStyle}>
          <span className="ml-edit-banner-dot" />
          {t("mechlab.distributedForm.editBanner")}
        </div>
      )}

      <div className="ml-field">
        <div className="ml-label-row">
          <span className="ml-label-text" id={`${formId}-kind-label`}>
            {t("mechlab.distributedForm.kindLabel")}
          </span>
          <span className="ml-hint">{t("mechlab.distributedForm.kindsHint")}</span>
        </div>
        <div
          className="ml-type-toggle"
          role="group"
          aria-labelledby={`${formId}-kind-label`}
        >
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              className={`ml-type-option ${draft.kind === kind ? "is-active" : ""}`}
              aria-pressed={draft.kind === kind}
              onClick={() => handleKindChange(kind)}
            >
              {distributedKindLabel(kind, t)}
            </button>
          ))}
        </div>
        <p className="ml-type-hint">
          <IsolatedText text={t(KIND_HINT_KEYS[draft.kind])} />
        </p>
      </div>

      <div className="ml-field">
        <div className="ml-label-row">
          <span className="ml-label-text" id={ids.segmentLabel}>
            {t("mechlab.distributedForm.segmentLabel")}
          </span>
          <span className="ml-hint">
            <IsolatedText text={t("mechlab.distributedForm.segmentHint")} />
          </span>
        </div>
        <div
          className="ml-point-grid"
          role="group"
          aria-labelledby={ids.segmentLabel}
        >
          <div className="ml-subfield">
            <label htmlFor={ids.x1}>
              <IsolatedText text={t("mechlab.distributedForm.x1Label")} />
            </label>
            <input
              id={ids.x1}
              ref={firstInputRef}
              className={`ml-input ${errorFor("x1") ? "is-invalid" : ""}`}
              value={draft.x1}
              onChange={(event) => handleFieldChange("x1", event.target.value)}
              onBlur={() => markTouched("x1")}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errorFor("x1") ? true : undefined}
              aria-describedby={errorFor("x1") ? `${formId}-x1-error` : undefined}
            />
            {renderError("x1")}
          </div>
          <div className="ml-subfield">
            <label htmlFor={ids.x2}>
              <IsolatedText text={t("mechlab.distributedForm.x2Label")} />
            </label>
            <input
              id={ids.x2}
              className={`ml-input ${errorFor("x2") ? "is-invalid" : ""}`}
              value={draft.x2}
              onChange={(event) => handleFieldChange("x2", event.target.value)}
              onBlur={() => markTouched("x2")}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errorFor("x2") ? true : undefined}
              aria-describedby={errorFor("x2") ? `${formId}-x2-error` : undefined}
            />
            {renderError("x2")}
          </div>
        </div>
      </div>

      <div className="ml-field">
        <div className="ml-label-row">
          <span className="ml-label-text" id={ids.intensityLabel}>
            {t("mechlab.distributedForm.intensityLabel")}
          </span>
          <div
            className="ml-unit-toggle"
            role="group"
            aria-label={t("mechlab.distributedForm.intensityUnitAria")}
          >
            {DISTRIBUTED_LOAD_UNITS.map((unit) => (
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
        {draft.kind === "uniform" ? (
          renderIntensityInput("w1", ids.w1, "mechlab.distributedForm.wLabel")
        ) : (
          <div
            className="ml-point-grid"
            role="group"
            aria-labelledby={ids.intensityLabel}
          >
            {renderIntensityInput("w1", ids.w1, "mechlab.distributedForm.w1Label")}
            {renderIntensityInput("w2", ids.w2, "mechlab.distributedForm.w2Label")}
          </div>
        )}
      </div>

      <div className="ml-field">
        <div className="ml-label-row">
          <label htmlFor={ids.angleDeg}>
            {t("mechlab.distributedForm.directionAngle")}
          </label>
          <span className="ml-hint">
            <IsolatedText text={t("mechlab.distributedForm.ccwFromX")} />
          </span>
        </div>
        <div className={`ml-input-affix ${errorFor("angleDeg") ? "is-invalid" : ""}`}>
          <input
            id={ids.angleDeg}
            value={draft.angleDeg}
            onChange={(event) => handleFieldChange("angleDeg", event.target.value)}
            onBlur={() => markTouched("angleDeg")}
            inputMode="decimal"
            placeholder={renderIsolationMarkers(
              t("mechlab.distributedForm.anglePlaceholder", { value: "270" }),
            )}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={errorFor("angleDeg") ? true : undefined}
            aria-describedby={
              errorFor("angleDeg") ? `${formId}-angleDeg-error` : undefined
            }
          />
          <span className="ml-affix" aria-hidden="true">
            °
          </span>
        </div>
        {renderError("angleDeg")}
      </div>

      {mode === "edit" && !validation.valid && (
        <div className="ml-form-warning" role="status">
          <TriangleAlert size={13} />
          <span>{t("mechlab.distributedForm.invalidWarning")}</span>
        </div>
      )}

      {mode === "add" && limitReached && (
        <div className="ml-form-warning" role="status">
          <TriangleAlert size={13} />
          <span>
            <IsolatedText
              text={t("mechlab.distributedForm.limitWarning", {
                max: MAX_DISTRIBUTED_LOADS,
              })}
            />
          </span>
        </div>
      )}

      <div className="ml-form-actions">
        {mode === "edit" && (
          <button type="button" className="outline-btn ml-btn" onClick={onCancel}>
            <RotateCcw size={13} />
            {t("mechlab.distributedForm.cancel")}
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
              {t("mechlab.distributedForm.done")}
            </>
          ) : (
            <>
              <Plus size={15} />
              {t("mechlab.distributedForm.add")}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
