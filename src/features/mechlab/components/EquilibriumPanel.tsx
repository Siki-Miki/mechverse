import {
  Check,
  Info,
  RotateCcw,
  RotateCw,
  Sigma,
  TriangleAlert,
} from "lucide-react";
import { useI18n, type Translate, type TranslationKey } from "../../../i18n/I18nContext";
import {
  type AppliedMoment,
  type EquilibriumResult,
  type SupportReaction,
  type SupportInput,
} from "../engine/equilibrium";
import { formatNumber, formatSigned } from "../lib/format";
import {
  localizeSolutionSteps,
  localizeWarnings,
  supportTypeLabel,
} from "../lib/mechlabI18n";
import { distributedColorAt } from "../lib/palette";
import { IsolatedText, Ltr } from "./Ltr";

interface EquilibriumPanelProps {
  supports: readonly SupportInput[];
  moments: readonly AppliedMoment[];
  equilibrium: EquilibriumResult;
}

type Tone = "good" | "warn" | "danger" | "idle";

interface ClassificationCopy {
  label: string;
  tone: Tone;
  badge: string;
  badgeTone: Tone;
  note: string;
  reasons: string[];
  next: string;
}

function classificationCopy(
  equilibrium: EquilibriumResult,
  supports: readonly SupportInput[],
  t: Translate,
): ClassificationCopy {
  const { classification, status, reactions } = equilibrium;
  const reason = (key: string) => t(`mechlab.equilibrium.diagnosis.reason.${key}` as TranslationKey);
  const next = (key: string) => t(`mechlab.equilibrium.diagnosis.next.${key}` as TranslationKey);

  if (supports.length === 0) {
    if (status === "inconsistent") {
      return {
        label: t("mechlab.equilibrium.classification.unsolvableNoSupports.label"),
        tone: "danger",
        badge: t("mechlab.equilibrium.classification.unsolvableNoSupports.badge"),
        badgeTone: "danger",
        note: t("mechlab.equilibrium.classification.unsolvableNoSupports.note"),
        reasons: [reason("noSupports"), reason("loadsUnbalanced")],
        next: next("addSupport"),
      };
    }
    const hasLoads =
      equilibrium.forces.length > 0 ||
      equilibrium.appliedMoments.length > 0 ||
      equilibrium.distributedLoads.length > 0;
    if (hasLoads) {
      return {
        label: t("mechlab.equilibrium.classification.unstableNoSupports.label"),
        tone: "danger",
        badge: t("mechlab.equilibrium.classification.unstableNoSupports.badge"),
        badgeTone: "danger",
        note: t("mechlab.equilibrium.classification.unstableNoSupports.note"),
        reasons: [reason("noSupports"), reason("loadsBalanced")],
        next: next("addSupport"),
      };
    }
    return {
      label: t("mechlab.equilibrium.classification.awaitingSupports.label"),
      tone: "idle",
      badge: t("mechlab.equilibrium.classification.awaitingSupports.badge"),
      badgeTone: "idle",
      note: t("mechlab.equilibrium.classification.awaitingSupports.note"),
      reasons: [],
      next: next("addLoadOrSupport"),
    };
  }

  if (classification === "determinate") {
    return {
      label: t("mechlab.equilibrium.classification.determinate.label"),
      tone: "good",
      badge: t("mechlab.equilibrium.classification.determinate.badge"),
      badgeTone: "good",
      note: t("mechlab.equilibrium.classification.determinate.note"),
      reasons: [],
      next: next("review"),
    };
  }

  if (classification === "indeterminate") {
    return {
      label: t("mechlab.equilibrium.classification.indeterminate.label"),
      tone: "warn",
      badge: t("mechlab.equilibrium.classification.indeterminate.badge"),
      badgeTone: "warn",
      note: t("mechlab.equilibrium.classification.indeterminate.note"),
      reasons: [reason("tooManyUnknowns"), reason("infinitelyMany")],
      next: next("removeSupport"),
    };
  }

  if (classification === "unsolvable") {
    return {
      label: t("mechlab.equilibrium.classification.unsolvable.label"),
      tone: "danger",
      badge: t("mechlab.equilibrium.classification.unsolvable.badge"),
      badgeTone: "danger",
      note: t("mechlab.equilibrium.classification.unsolvable.note"),
      reasons: [reason("loadsOutsideSupports"), reason("noReactionSet")],
      next: next("checkSupports"),
    };
  }

  // Unstable structure.
  if (reactions !== null) {
    return {
      label: t("mechlab.equilibrium.classification.unstableWithReactions.label"),
      tone: "danger",
      badge: t("mechlab.equilibrium.classification.unstableWithReactions.badge"),
      badgeTone: "warn",
      note: t("mechlab.equilibrium.classification.unstableWithReactions.note"),
      reasons: [reason("freeMotion"), reason("reactionsCurrentOnly")],
      next: next("addConstraint"),
    };
  }
  return {
    label: t("mechlab.equilibrium.classification.unstableNoReactions.label"),
    tone: "danger",
    badge: t("mechlab.equilibrium.classification.unstableNoReactions.badge"),
    badgeTone: "warn",
    note: t("mechlab.equilibrium.classification.unstableNoReactions.note"),
    reasons: [reason("freeMotion"), reason("noUniqueForLoads")],
    next: next("addConstraint"),
  };
}

function forcePrimary(value: number): string {
  return `${formatSigned(value, 2)} N`;
}

function forceSecondary(value: number): string {
  return `${formatSigned(value / 1000, 3)} kN`;
}

function momentPrimary(value: number): string {
  return `${formatSigned(value, 2)} N·m`;
}

function momentSecondary(value: number): string {
  return `${formatSigned(value / 1000, 3)} kN·m`;
}

/** Keeps small tolerances (e.g. 1e-6 N) readable instead of rounding them to 0.0000. */
function formatTolerance(value: number, unit: string): string {
  if (value >= 0.001) return `±${formatNumber(value, 4)} ${unit}`;
  return `±${value.toExponential(1).replace("-", "−")} ${unit}`;
}

function ComponentTile({
  label,
  value,
  unit,
  secondary,
  moment = false,
}: {
  label: string;
  value: number;
  unit: string;
  secondary: string;
  moment?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="ml-rx-tile">
      <span className="ml-rx-label">
        <IsolatedText text={label} />
      </span>
      <span className="ml-rx-value" dir="ltr">
        {formatSigned(value, 2)} <small>{unit}</small>
      </span>
      <span className="ml-rx-sub">
        <Ltr>{secondary}</Ltr>
        {moment && value !== 0 ? (
          <>
            {" · "}
            <Ltr>
              {value > 0 ? t("mechlab.common.ccwPlus") : t("mechlab.common.cwMinus")}
            </Ltr>
          </>
        ) : null}
      </span>
    </div>
  );
}

function ReactionCard({ reaction }: { reaction: SupportReaction }) {
  const { t } = useI18n();
  const typeLabel = supportTypeLabel(reaction.type, t);
  return (
    <li className="ml-rx-card">
      <div className="ml-rx-card-head">
        <div className="ml-rx-card-title">
          <span className="ml-rx-letter">
            <Ltr>{reaction.letter}</Ltr>
          </span>
          <span>
            <strong>{t("mechlab.equilibrium.rxCard.typeSupport", { type: typeLabel })}</strong>
            <small dir="ltr">
              ({formatNumber(reaction.x, 2)}, {formatNumber(reaction.y, 2)}) m
            </small>
          </span>
        </div>
        {reaction.type === "roller" && reaction.normalAngleDeg !== null && (
          <span
            className="ml-rx-angle"
            title={t("mechlab.equilibrium.rxCard.normalAngleTitle")}
          >
            <Ltr>n̂ ∠ {formatNumber(reaction.normalAngleDeg, 2)}°</Ltr>
          </span>
        )}
      </div>

      <div className="ml-rx-grid">
        {reaction.type === "roller" ? (
          <>
            <ComponentTile
              label={t("mechlab.equilibrium.rxCard.normalReaction")}
              value={reaction.normalN ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.normalN ?? 0)}
            />
            <ComponentTile
              label={t("mechlab.equilibrium.rxCard.rxComponent")}
              value={reaction.rx ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.rx ?? 0)}
            />
            <ComponentTile
              label={t("mechlab.equilibrium.rxCard.ryComponent")}
              value={reaction.ry ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.ry ?? 0)}
            />
          </>
        ) : (
          <>
            <ComponentTile
              label={t("mechlab.equilibrium.rxCard.horizontal")}
              value={reaction.rx ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.rx ?? 0)}
            />
            <ComponentTile
              label={t("mechlab.equilibrium.rxCard.vertical")}
              value={reaction.ry ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.ry ?? 0)}
            />
            {reaction.type === "fixed" && reaction.momentZ !== null && (
              <ComponentTile
                label={t("mechlab.equilibrium.rxCard.reactionMoment")}
                value={reaction.momentZ}
                unit="N·m"
                secondary={momentSecondary(reaction.momentZ)}
                moment
              />
            )}
          </>
        )}
      </div>
      {reaction.type === "roller" && reaction.surfaceAngleDeg !== null && (
        <p className="ml-rx-note">
          <IsolatedText
            text={t("mechlab.equilibrium.rxCard.surfaceNote", {
              angle: formatNumber(reaction.surfaceAngleDeg, 2),
            })}
          />
        </p>
      )}
    </li>
  );
}

/** Equilibrium results: classification, verification, reactions, equations and limitations. */
export function EquilibriumPanel({ supports, moments, equilibrium }: EquilibriumPanelProps) {
  const { t } = useI18n();
  const copy = classificationCopy(equilibrium, supports, t);
  const { reactions, verification, equations } = equilibrium;
  const rollerWarnings = localizeWarnings(
    equilibrium.warnings.filter((warning) => /^Roller /.test(warning)),
    equilibrium,
    t,
  );
  const detailWarnings = localizeWarnings(
    equilibrium.warnings.filter((warning) => !/^Roller /.test(warning)),
    equilibrium,
    t,
  );
  const localizedSteps = localizeSolutionSteps(equilibrium, t);
  const hasReactions = reactions !== null && reactions.length > 0;
  const hasAppliedLoads =
    equilibrium.forces.length > 0 ||
    equilibrium.appliedMoments.length > 0 ||
    equilibrium.distributedLoads.length > 0;
  const showVerification = verification !== null && (supports.length > 0 || hasAppliedLoads);
  const headBadgeText =
    supports.length === 0
      ? equilibrium.status === "inconsistent"
        ? t("mechlab.equilibrium.headBadges.noSolution")
        : t("mechlab.equilibrium.headBadges.noSupports")
      : equilibrium.isUnique
        ? t("mechlab.equilibrium.headBadges.uniqueSolution")
        : t("mechlab.equilibrium.headBadges.rankDeficient");

  return (
    <section className="ml-panel ml-equilibrium" aria-labelledby="ml-equilibrium-heading">
      <header className="ml-panel-head">
        <div>
          <div className="section-kicker">
            <Sigma size={12} />
            {t("mechlab.equilibrium.kicker")}
          </div>
          <h3 id="ml-equilibrium-heading">{t("mechlab.equilibrium.heading")}</h3>
        </div>
        <span className={`ml-badge ml-eq-head-badge is-${copy.tone}`}>{headBadgeText}</span>
      </header>

      <div className={`ml-eq-hero is-${copy.tone}`}>
        <div className="ml-eq-hero-top">
          <span className="ml-result-label">{t("mechlab.equilibrium.classificationLabel")}</span>
          <span className={`ml-status is-${copy.badgeTone}`}>{copy.badge}</span>
        </div>
        <div className="ml-eq-hero-title">{copy.label}</div>
        <p className="ml-eq-hero-note">
          <IsolatedText text={copy.note} />
        </p>
        {copy.reasons.length > 0 && (
          <ul className="ml-eq-reasons">
            {copy.reasons.map((reasonText) => (
              <li key={reasonText}>
                <IsolatedText text={reasonText} />
              </li>
            ))}
          </ul>
        )}
        <p className="ml-eq-next">
          <span className="ml-eq-next-label">{t("mechlab.equilibrium.diagnosis.nextLabel")}</span>
          <IsolatedText text={copy.next} />
        </p>
      </div>

      <div className="ml-eq-reactions">
        <div className="ml-eq-section-head">
          <span>{t("mechlab.equilibrium.reactions.title")}</span>
          <span className="ml-table-hint">
            <IsolatedText text={t("mechlab.equilibrium.reactions.siHint")} />
          </span>
        </div>

        {supports.length === 0 ? (
          <div className="ml-table-empty">
            {t("mechlab.equilibrium.reactions.emptyNoSupports")}
          </div>
        ) : hasReactions ? (
          <ul className="ml-rx-list">
            {reactions.map((reaction) => (
              <ReactionCard key={reaction.supportId} reaction={reaction} />
            ))}
          </ul>
        ) : (
          <div className="ml-table-empty">
            {t("mechlab.equilibrium.reactions.hiddenNoUnique")}
          </div>
        )}
      </div>

      {showVerification && verification && (
        <div className="ml-eq-verify">
          <div className="ml-eq-section-head">
            <span>{t("mechlab.equilibrium.verification.title")}</span>
            <span className={`ml-eq-pass ${verification.passes ? "is-pass" : "is-fail"}`}>
              {verification.passes ? <Check size={11} /> : <TriangleAlert size={11} />}
              {verification.passes
                ? t("mechlab.equilibrium.verification.balanced")
                : t("mechlab.equilibrium.verification.outsideTolerance")}
            </span>
          </div>
          <div className="ml-eq-verify-grid">
            <div className="ml-eq-verify-row">
              <span>
                <IsolatedText text={t("mechlab.equilibrium.verification.fx")} />
              </span>
              <strong dir="ltr">{forcePrimary(verification.sumFx)}</strong>
              <small>
                <IsolatedText
                  text={t("mechlab.equilibrium.verification.tolerance", {
                    value: formatTolerance(verification.forceToleranceN, "N"),
                  })}
                />
              </small>
            </div>
            <div className="ml-eq-verify-row">
              <span>
                <IsolatedText text={t("mechlab.equilibrium.verification.fy")} />
              </span>
              <strong dir="ltr">{forcePrimary(verification.sumFy)}</strong>
              <small>
                <IsolatedText
                  text={t("mechlab.equilibrium.verification.tolerance", {
                    value: formatTolerance(verification.forceToleranceN, "N"),
                  })}
                />
              </small>
            </div>
            <div className="ml-eq-verify-row">
              <span>
                <IsolatedText text={t("mechlab.equilibrium.verification.mz")} />
              </span>
              <strong dir="ltr">{momentPrimary(verification.sumMz)}</strong>
              <small>
                <IsolatedText
                  text={t("mechlab.equilibrium.verification.tolerance", {
                    value: formatTolerance(verification.momentToleranceNm, "N·m"),
                  })}
                />
              </small>
            </div>
          </div>
        </div>
      )}

      {moments.length > 0 && (
        <div className="ml-eq-moment-summary">
          <span className="ml-eq-moment-title">
            {t("mechlab.equilibrium.appliedMomentsTitle")}
          </span>
          <div className="ml-eq-moment-chips">
            {moments.map((moment, index) => (
              <span key={moment.id} className="ml-eq-moment-chip">
                {moment.magnitudeNm >= 0 ? <RotateCcw size={11} /> : <RotateCw size={11} />}
                <Ltr>
                  M{index + 1} = {formatNumber(Math.abs(moment.magnitudeNm) / 1000, 3)} kN·m
                </Ltr>{" "}
                <Ltr>
                  {moment.magnitudeNm >= 0
                    ? t("mechlab.common.ccwPlus")
                    : t("mechlab.common.cwMinus")}
                </Ltr>
              </span>
            ))}
          </div>
        </div>
      )}

      {equilibrium.distributedLoads.length > 0 && (
        <div className="ml-eq-moment-summary ml-eq-dl-summary">
          <span className="ml-eq-moment-title">
            {t("mechlab.equilibrium.distributedLoadsTitle")}
          </span>
          <div className="ml-eq-moment-chips">
            {equilibrium.distributedLoads.map((load, index) => (
              <span key={load.id} className="ml-eq-moment-chip ml-eq-dl-chip">
                <i
                  className="ml-eq-dl-chip-dot"
                  style={{ background: distributedColorAt(index) }}
                  aria-hidden="true"
                />
                <Ltr>
                  D{index + 1} = {formatNumber(load.magnitudeN / 1000, 3)} kN @ x̄ ={" "}
                  {formatNumber(load.centroidX, 3)} m
                </Ltr>
              </span>
            ))}
          </div>
        </div>
      )}

      {rollerWarnings.length > 0 && (
        <ul className="ml-eq-warnings" aria-label={t("mechlab.equilibrium.warningsAria")}>
          {rollerWarnings.map((warning, index) => (
            <li key={index}>
              <TriangleAlert size={13} aria-hidden="true" />
              <span>
                <IsolatedText text={warning} />
              </span>
            </li>
          ))}
        </ul>
      )}

      <details className="ml-method ml-eq-working">
        <summary>{t("mechlab.equilibrium.working.summary")}</summary>
        <div className="ml-eq-working-body">
          <div className="ml-eq-stats" aria-label={t("mechlab.equilibrium.statsAria")}>
            <div className="ml-eq-stat">
              <span>{t("mechlab.equilibrium.unknowns")}</span>
              <strong>{equilibrium.unknowns.length}</strong>
            </div>
            <div className="ml-eq-stat">
              <span>
                <IsolatedText text={t("mechlab.equilibrium.rank")} />
              </span>
              <strong>{equilibrium.rank}</strong>
            </div>
            <div className="ml-eq-stat">
              <span>
                <IsolatedText text={t("mechlab.equilibrium.augmentedRank")} />
              </span>
              <strong>{equilibrium.augmentedRank}</strong>
            </div>
            <div className="ml-eq-stat">
              <span>{t("mechlab.equilibrium.redundant")}</span>
              <strong>{equilibrium.redundancy}</strong>
            </div>
            <div className="ml-eq-stat is-wide">
              <span>
                <IsolatedText text={t("mechlab.equilibrium.freeDof")} />
              </span>
              <strong>{equilibrium.freeDegrees}</strong>
            </div>
          </div>

          {detailWarnings.length > 0 && (
            <ul className="ml-eq-warnings ml-eq-working-warnings">
              {detailWarnings.map((warning, index) => (
                <li key={index}>
                  <TriangleAlert size={13} aria-hidden="true" />
                  <span>
                    <IsolatedText text={warning} />
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="ml-eq-breakdown">
            <div className="ml-eq-section-head">
              <span>{t("mechlab.equilibrium.breakdown.title")}</span>
              <span className="ml-loa-formula">
                <IsolatedText text={t("mechlab.equilibrium.breakdown.formula")} />
              </span>
            </div>
            <div className="ml-eq-equations">
              {equations.map((equation) => (
                <code key={equation.id} dir="ltr">
                  {equation.text}
                </code>
              ))}
            </div>
            <ol className="ml-eq-steps">
              {localizedSteps.map((step, index) => (
                <li key={index}>
                  <IsolatedText text={step} />
                </li>
              ))}
            </ol>
          </div>
        </div>
      </details>

      <details className="ml-method ml-eq-assumptions">
        <summary>{t("mechlab.equilibrium.assumptions.summary")}</summary>
        <div className="ml-method-body">
          <p>
            <IsolatedText text={t("mechlab.equilibrium.assumptions.p1")} />
          </p>
          <p>
            <IsolatedText text={t("mechlab.equilibrium.assumptions.p2")} />
          </p>
          <p>
            <Info size={11} aria-hidden="true" />
            <IsolatedText text={t("mechlab.equilibrium.assumptions.p3")} />
          </p>
        </div>
      </details>
    </section>
  );
}
