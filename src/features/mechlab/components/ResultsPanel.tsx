import type { CSSProperties, KeyboardEvent } from "react";
import { RotateCcw, RotateCw, Sigma } from "lucide-react";
import { useI18n, type Translate } from "../../../i18n/I18nContext";
import type {
  AppliedMoment,
  EquilibriumResult,
  SupportInput,
} from "../engine/equilibrium";
import {
  fromNewtons,
  type ForceInput,
  type StaticsResult,
} from "../engine/statics";
import {
  formatAngle,
  formatForceAuto,
  formatNumber,
  formatSigned,
  trimTrailingZeros,
} from "../lib/format";
import { distributedColorAt, forceColorAt } from "../lib/palette";
import { DistributedResultsSection } from "./DistributedResultsSection";
import { EquilibriumPanel } from "./EquilibriumPanel";
import { bidiIsolate, IsolatedText, Ltr } from "./Ltr";

interface ResultsPanelProps {
  forces: readonly ForceInput[];
  supports: readonly SupportInput[];
  moments: readonly AppliedMoment[];
  analysis: StaticsResult;
  equilibrium: EquilibriumResult;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

type StatusTone = "idle" | "resultant" | "couple" | "equilibrium";

function systemStatus(
  forceCount: number,
  analysis: StaticsResult,
  t: Translate,
): { label: string; tone: StatusTone; note: string } {
  if (forceCount === 0) {
    return {
      label: t("mechlab.systemStatus.awaitingLabel"),
      tone: "idle",
      note: t("mechlab.systemStatus.awaitingNote"),
    };
  }
  if (analysis.isZeroResultant && analysis.isZeroMoment) {
    return {
      label: t("mechlab.systemStatus.equilibriumLabel"),
      tone: "equilibrium",
      note: t("mechlab.systemStatus.equilibriumNote"),
    };
  }
  if (analysis.isZeroResultant) {
    const sense =
      analysis.momentAboutOrigin > 0
        ? t("mechlab.common.counterclockwise")
        : t("mechlab.common.clockwise");
    return {
      label: t("mechlab.systemStatus.pureCoupleLabel"),
      tone: "couple",
      note: t("mechlab.systemStatus.pureCoupleNote", {
        magnitude: `${formatNumber(Math.abs(analysis.momentAboutOrigin) / 1000, 3)} kN·m`,
        sense,
      }),
    };
  }
  return {
    label: t("mechlab.systemStatus.resultantLabel"),
    tone: "resultant",
    note: analysis.isZeroMoment
      ? t("mechlab.systemStatus.resultantZeroMomentNote")
      : t("mechlab.systemStatus.resultantMomentNote"),
  };
}

/** Compact couple magnitude for the equivalent force-couple system at O. */
function formatCoupleMagnitude(coupleNm: number): string {
  const magnitude = Math.abs(coupleNm);
  return magnitude >= 1000
    ? `${formatNumber(magnitude / 1000, 3)} kN·m`
    : `${formatNumber(magnitude, 2)} N·m`;
}

/** Right workspace column: resultant summary, component tiles, per-force table, method and equilibrium results. */
export function ResultsPanel({
  forces,
  supports,
  moments,
  analysis,
  equilibrium,
  selectedId,
  onSelect,
}: ResultsPanelProps) {
  const { t } = useI18n();
  const {
    rx,
    ry,
    resultantMagnitude,
    resultantDirectionDeg,
    momentAboutOrigin,
    isZeroResultant,
    isZeroMoment,
  } = analysis;
  const distributedLoads = equilibrium.distributedLoads;
  const forceCount = forces.length + distributedLoads.length;
  const status = systemStatus(forceCount, analysis, t);

  const momentPositive = !isZeroMoment && momentAboutOrigin > 0;
  const momentNegative = !isZeroMoment && momentAboutOrigin < 0;
  const momentSenseShort = isZeroMoment
    ? t("mechlab.results.senseZero")
    : momentPositive
      ? t("mechlab.common.ccwPlus")
      : t("mechlab.common.cwMinus");
  const momentSenseLong = isZeroMoment
    ? t("mechlab.results.senseNoNetRotation")
    : momentPositive
      ? t("mechlab.common.ccwPositive")
      : t("mechlab.common.cwNegative");
  const showLineOfAction =
    forceCount > 0 &&
    !isZeroResultant &&
    !isZeroMoment &&
    analysis.lineOfActionOffsetM !== null &&
    analysis.lineOfActionDistanceM !== null;
  const lineOffset = analysis.lineOfActionOffsetM ?? 0;
  const lineDistance = analysis.lineOfActionDistanceM ?? 0;

  const resultantPrimary = isZeroResultant
    ? { value: "0.00", unit: "N" }
    : { value: formatNumber(fromNewtons(resultantMagnitude, "kN"), 3), unit: "kN" };
  const resultantSecondary = isZeroResultant
    ? "0.000 kN"
    : fromNewtons(resultantMagnitude, "N") >= 1
      ? `${formatNumber(resultantMagnitude, 2)} N`
      : `${formatNumber(resultantMagnitude, 3)} N`;

  const handleRowKey = (event: KeyboardEvent<HTMLTableRowElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(id);
    }
  };

  return (
    <div className="ml-results ml-results-stack">
      <section className="ml-panel ml-results" aria-labelledby="ml-results-heading">
        <header className="ml-panel-head">
          <div>
            <div className="section-kicker">
              <Sigma size={12} />
              {t("mechlab.results.kicker")}
            </div>
            <h3 id="ml-results-heading">{t("mechlab.results.heading")}</h3>
          </div>
          <span className="ml-badge">{t("mechlab.common.live")}</span>
        </header>

        <div className={`ml-result-hero ${forceCount === 0 ? "is-idle" : ""} ${isZeroResultant && forceCount > 0 ? "is-zero" : ""}`}>
          <div className="ml-result-hero-top">
            <span className="ml-result-label">
              <IsolatedText text={t("mechlab.results.heroLabel")} />
            </span>
            <span className={`ml-status is-${status.tone}`}>{status.label}</span>
          </div>

          {forceCount === 0 ? (
            <div className="ml-result-value">
              —<small>{t("mechlab.results.noForces")}</small>
            </div>
          ) : (
            <div className="ml-result-value" dir="ltr">
              {resultantPrimary.value}
              <small>{resultantPrimary.unit}</small>
            </div>
          )}

          {forceCount === 0 ? (
            <div className="ml-result-sub">{t("mechlab.results.awaitingSystem")}</div>
          ) : isZeroResultant ? (
            <div className="ml-result-sub">
              <Ltr>
                {resultantPrimary.value} {resultantPrimary.unit} · {resultantSecondary} ·{" "}
              </Ltr>
              {t("mechlab.results.directionUndefined")}
            </div>
          ) : (
            <>
              <div className="ml-result-sub">
                <Ltr>{resultantSecondary}</Ltr>
              </div>
              <div className="ml-result-direction">
                <span className="ml-dir-chip" dir="ltr">
                  θ = {formatAngle(resultantDirectionDeg ?? 0, 2)}
                </span>
                <span>
                  <IsolatedText text={t("mechlab.results.ccwFromXAxis")} />
                </span>
              </div>
            </>
          )}

          <p className="ml-result-note">
            <IsolatedText text={status.note} />
          </p>
        </div>

        {showLineOfAction && (
          <div
            className="ml-loa"
            role="note"
            aria-label={t("mechlab.results.lineOfActionAria")}
          >
            <div className="ml-loa-head">
              <span className="ml-loa-title">{t("mechlab.results.lineOfActionTitle")}</span>
              <span className="ml-loa-formula" dir="ltr">
                d = Mz / R
              </span>
            </div>
            <div className="ml-loa-value-row">
              <strong className="ml-loa-value" dir="ltr">
                {formatSigned(lineOffset, 3)} <small>m</small>
              </strong>
              <span className="ml-loa-distance">
                <IsolatedText
                  text={t("mechlab.results.lineDistanceFromOrigin", {
                    distance: `${formatNumber(lineDistance, 3)} m`,
                  })}
                />
              </span>
            </div>
            <p className="ml-loa-note">
              <IsolatedText
                text={t("mechlab.results.lineOfActionNote", {
                  force: formatForceAuto(resultantMagnitude),
                  angle: formatAngle(resultantDirectionDeg ?? 0, 2),
                  couple: formatCoupleMagnitude(momentAboutOrigin),
                  sense:
                    momentAboutOrigin > 0
                      ? t("mechlab.common.counterclockwise")
                      : t("mechlab.common.clockwise"),
                })}
              />
            </p>
          </div>
        )}

        <div className="ml-stat-grid">
          <div className="ml-stat">
            <div className="ml-stat-label">
              <IsolatedText text={t("mechlab.results.statFx")} />
            </div>
            <div className="ml-stat-value" dir="ltr">
              {formatSigned(rx, 2)} <small>N</small>
            </div>
            <div className="ml-stat-sub" dir="ltr">
              {formatSigned(fromNewtons(rx, "kN"), 3)} kN
            </div>
          </div>

          <div className="ml-stat">
            <div className="ml-stat-label">
              <IsolatedText text={t("mechlab.results.statFy")} />
            </div>
            <div className="ml-stat-value" dir="ltr">
              {formatSigned(ry, 2)} <small>N</small>
            </div>
            <div className="ml-stat-sub" dir="ltr">
              {formatSigned(fromNewtons(ry, "kN"), 3)} kN
            </div>
          </div>

          <div className="ml-stat is-wide">
            <div className="ml-stat-head">
              <span className="ml-stat-label">
                <IsolatedText text={t("mechlab.results.statMoment")} />
              </span>
              <span
                className={`ml-sense-chip ${momentPositive ? "is-ccw" : momentNegative ? "is-cw" : "is-zero"}`}
              >
                {momentPositive && <RotateCcw size={11} />}
                {momentNegative && <RotateCw size={11} />}
                <Ltr>{momentSenseShort}</Ltr>
              </span>
            </div>
            <div className="ml-stat-value" dir="ltr">
              {formatSigned(momentAboutOrigin, 2)} <small>N·m</small>
            </div>
            <div className="ml-stat-sub">
              <Ltr>{formatSigned(fromNewtons(momentAboutOrigin, "kN"), 3)} kN·m</Ltr> ·{" "}
              <IsolatedText text={momentSenseLong} />
            </div>
          </div>
        </div>

        <div className="ml-table-block">
          <div className="ml-subhead">
            <span>{t("mechlab.results.breakdownTitle")}</span>
            <span className="ml-table-hint">
              <IsolatedText text={t("mechlab.results.siHint")} />
            </span>
          </div>

          {analysis.forces.length === 0 && distributedLoads.length === 0 ? (
            <div className="ml-table-empty">
              <IsolatedText text={t("mechlab.results.breakdownEmpty")} />
            </div>
          ) : (
            <div className="ml-table-scroll">
              <table className="ml-table">
                <thead>
                  <tr>
                    <th scope="col">{t("mechlab.results.columnForce")}</th>
                    <th scope="col">
                      <IsolatedText text={t("mechlab.results.columnTheta")} />
                    </th>
                    <th scope="col">
                      <IsolatedText text={t("mechlab.results.columnFx")} />
                    </th>
                    <th scope="col">
                      <IsolatedText text={t("mechlab.results.columnFy")} />
                    </th>
                    <th scope="col">
                      <IsolatedText text={t("mechlab.results.columnMz")} />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.forces.map((force, index) => {
                    const input = forces[index];
                    const label = `F${index + 1}`;
                    const selected = input?.id === selectedId;
                    const magnitudeText = input
                      ? `${trimTrailingZeros(formatNumber(input.magnitude, 2))} ${input.unit}`
                      : formatForceAuto(force.magnitudeN);

                    return (
                      <tr
                        key={force.id}
                        className={selected ? "is-selected" : ""}
                        style={{ "--force-color": forceColorAt(index) } as CSSProperties}
                        tabIndex={0}
                        aria-selected={selected}
                        title={t("mechlab.results.selectRow", { label: bidiIsolate(label) })}
                        onClick={() => onSelect(force.id)}
                        onKeyDown={(event) => handleRowKey(event, force.id)}
                      >
                        <td>
                          <div className="ml-cell-force">
                            <span className="ml-cell-dot" aria-hidden="true" />
                            <span className="ml-cell-force-text">
                              <strong>
                                <Ltr>{label}</Ltr>
                              </strong>
                              <small>
                                <Ltr>{magnitudeText}</Ltr>
                              </small>
                            </span>
                          </div>
                        </td>
                        <td dir="ltr">{formatNumber(force.angleDeg, 1)}</td>
                        <td dir="ltr">{formatSigned(force.fx, 2)}</td>
                        <td dir="ltr">{formatSigned(force.fy, 2)}</td>
                        <td dir="ltr">{formatSigned(force.momentZ, 2)}</td>
                      </tr>
                    );
                  })}
                  {distributedLoads.map((load, index) => {
                    const label = `D${index + 1}`;
                    const intensityText =
                      load.kind === "uniform"
                        ? `${trimTrailingZeros(formatNumber(load.w1, 2))} ${load.unit}`
                        : `${trimTrailingZeros(formatNumber(load.w1, 2))} → ${trimTrailingZeros(formatNumber(load.w2, 2))} ${load.unit}`;

                    return (
                      <tr
                        key={load.id}
                        className="ml-row-distributed"
                        style={{ "--force-color": distributedColorAt(index) } as CSSProperties}
                      >
                        <td>
                          <div className="ml-cell-force">
                            <span className="ml-cell-dot" aria-hidden="true" />
                            <span className="ml-cell-force-text">
                              <strong>
                                <Ltr>{label}</Ltr>
                              </strong>
                              <small>
                                <Ltr>{intensityText}</Ltr>
                              </small>
                            </span>
                          </div>
                        </td>
                        <td dir="ltr">{formatNumber(load.directionDeg, 1)}</td>
                        <td dir="ltr">{formatSigned(load.fx, 2)}</td>
                        <td dir="ltr">{formatSigned(load.fy, 2)}</td>
                        <td dir="ltr">{formatSigned(load.momentZ, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="ml-table-total">
                    <td>
                      <IsolatedText text={t("mechlab.results.total")} />
                    </td>
                    <td>—</td>
                    <td dir="ltr">{formatSigned(rx, 2)}</td>
                    <td dir="ltr">{formatSigned(ry, 2)}</td>
                    <td dir="ltr">{formatSigned(momentAboutOrigin, 2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        <DistributedResultsSection loads={distributedLoads} />

        <details className="ml-method">
          <summary>{t("mechlab.results.methodSummary")}</summary>
          <div className="ml-method-body">
            <code dir="ltr">Fx = F · cos θ</code>
            <code dir="ltr">Fy = F · sin θ</code>
            <code dir="ltr">Rx = ΣFx</code>
            <code dir="ltr">Ry = ΣFy</code>
            <code dir="ltr">R = √(Rx² + Ry²)</code>
            <code dir="ltr">θR = atan2(Ry, Rx)</code>
            <code className="is-wide" dir="ltr">Mz = Σ(x·Fy − y·Fx)</code>
            <code className="is-wide" dir="ltr">W = (w1 + w2) · L / 2</code>
            <code className="is-wide" dir="ltr">x̄ = x1 + L · (w1 + 2·w2) / (3 · (w1 + w2))</code>
            <code dir="ltr">Mz = x̄ · Fy</code>
            <code className="is-wide" dir="ltr">
              <IsolatedText text={t("mechlab.results.methodOffsetFormula")} />
            </code>
            <p>
              <IsolatedText text={t("mechlab.results.methodParagraph")} />
            </p>
            <p>
              <IsolatedText text={t("mechlab.results.methodDistributed")} />
            </p>
          </div>
        </details>
      </section>

      <EquilibriumPanel supports={supports} moments={moments} equilibrium={equilibrium} />
    </div>
  );
}
