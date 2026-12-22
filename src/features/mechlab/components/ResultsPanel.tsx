import type { CSSProperties, KeyboardEvent } from "react";
import { RotateCcw, RotateCw, Sigma } from "lucide-react";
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
import { forceColorAt } from "../lib/palette";
import { EquilibriumPanel } from "./EquilibriumPanel";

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
): { label: string; tone: StatusTone; note: string } {
  if (forceCount === 0) {
    return {
      label: "Awaiting input",
      tone: "idle",
      note: "Add a force to evaluate the resultant and the moment about the origin.",
    };
  }
  if (analysis.isZeroResultant && analysis.isZeroMoment) {
    return {
      label: "Equilibrium",
      tone: "equilibrium",
      note: "Both the resultant force and the moment about the origin vanish.",
    };
  }
  if (analysis.isZeroResultant) {
    const sense = analysis.momentAboutOrigin > 0 ? "counterclockwise" : "clockwise";
    return {
      label: "Pure couple",
      tone: "couple",
      note: `Zero resultant force. The system reduces to a free couple of ${formatNumber(Math.abs(analysis.momentAboutOrigin) / 1000, 3)} kN·m ${sense}.`,
    };
  }
  return {
    label: "Resultant force",
    tone: "resultant",
    note: analysis.isZeroMoment
      ? "The resultant passes through the origin (Mz = 0)."
      : "The resultant does not pass through the origin (Mz ≠ 0). It is equivalent to R acting at O plus the couple Mz.",
  };
}

/** Compact couple description for the equivalent force-couple system at O. */
function formatCouple(coupleNm: number): string {
  const magnitude = Math.abs(coupleNm);
  const value =
    magnitude >= 1000
      ? `${formatNumber(magnitude / 1000, 3)} kN·m`
      : `${formatNumber(magnitude, 2)} N·m`;
  return `${value} ${coupleNm > 0 ? "CCW" : "CW"}`;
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
  const {
    rx,
    ry,
    resultantMagnitude,
    resultantDirectionDeg,
    momentAboutOrigin,
    isZeroResultant,
    isZeroMoment,
  } = analysis;
  const forceCount = forces.length;
  const status = systemStatus(forceCount, analysis);

  const momentPositive = !isZeroMoment && momentAboutOrigin > 0;
  const momentNegative = !isZeroMoment && momentAboutOrigin < 0;
  const momentSenseShort = isZeroMoment ? "Zero" : momentPositive ? "CCW +" : "CW −";
  const momentSenseLong = isZeroMoment
    ? "No net rotation about O"
    : momentPositive
      ? "Counterclockwise (positive)"
      : "Clockwise (negative)";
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
              ANALYSIS
            </div>
            <h3 id="ml-results-heading">Resultant &amp; moment</h3>
          </div>
          <span className="ml-badge">Live</span>
        </header>

        <div className={`ml-result-hero ${forceCount === 0 ? "is-idle" : ""} ${isZeroResultant && forceCount > 0 ? "is-zero" : ""}`}>
          <div className="ml-result-hero-top">
            <span className="ml-result-label">Resultant force · R</span>
            <span className={`ml-status is-${status.tone}`}>{status.label}</span>
          </div>

          {forceCount === 0 ? (
            <div className="ml-result-value">
              —<small>no forces</small>
            </div>
          ) : (
            <div className="ml-result-value">
              {resultantPrimary.value}
              <small>{resultantPrimary.unit}</small>
            </div>
          )}

          {forceCount === 0 ? (
            <div className="ml-result-sub">Awaiting force system</div>
          ) : isZeroResultant ? (
            <div className="ml-result-sub">
              {resultantPrimary.value} {resultantPrimary.unit} · {resultantSecondary} · direction undefined
            </div>
          ) : (
            <>
              <div className="ml-result-sub">{resultantSecondary}</div>
              <div className="ml-result-direction">
                <span className="ml-dir-chip">θ = {formatAngle(resultantDirectionDeg ?? 0, 2)}</span>
                <span>CCW from +x axis</span>
              </div>
            </>
          )}

          <p className="ml-result-note">{status.note}</p>
        </div>

        {showLineOfAction && (
          <div className="ml-loa" role="note" aria-label="Resultant line of action">
            <div className="ml-loa-head">
              <span className="ml-loa-title">Resultant line of action</span>
              <span className="ml-loa-formula">d = Mz / R</span>
            </div>
            <div className="ml-loa-value-row">
              <strong className="ml-loa-value">
                {formatSigned(lineOffset, 3)} <small>m</small>
              </strong>
              <span className="ml-loa-distance">{formatNumber(lineDistance, 3)} m from O</span>
            </div>
            <p className="ml-loa-note">
              Equivalent force–couple at O: R = {formatForceAuto(resultantMagnitude)} ∠{" "}
              {formatAngle(resultantDirectionDeg ?? 0, 2)} acting at O plus the couple{" "}
              {formatCouple(momentAboutOrigin)}.
            </p>
          </div>
        )}

        <div className="ml-stat-grid">
          <div className="ml-stat">
            <div className="ml-stat-label">ΣFx · Rx</div>
            <div className="ml-stat-value">
              {formatSigned(rx, 2)} <small>N</small>
            </div>
            <div className="ml-stat-sub">{formatSigned(fromNewtons(rx, "kN"), 3)} kN</div>
          </div>

          <div className="ml-stat">
            <div className="ml-stat-label">ΣFy · Ry</div>
            <div className="ml-stat-value">
              {formatSigned(ry, 2)} <small>N</small>
            </div>
            <div className="ml-stat-sub">{formatSigned(fromNewtons(ry, "kN"), 3)} kN</div>
          </div>

          <div className="ml-stat is-wide">
            <div className="ml-stat-head">
              <span className="ml-stat-label">Moment about origin · Mz</span>
              <span
                className={`ml-sense-chip ${momentPositive ? "is-ccw" : momentNegative ? "is-cw" : "is-zero"}`}
              >
                {momentPositive && <RotateCcw size={11} />}
                {momentNegative && <RotateCw size={11} />}
                {momentSenseShort}
              </span>
            </div>
            <div className="ml-stat-value">
              {formatSigned(momentAboutOrigin, 2)} <small>N·m</small>
            </div>
            <div className="ml-stat-sub">
              {formatSigned(fromNewtons(momentAboutOrigin, "kN"), 3)} kN·m · {momentSenseLong}
            </div>
          </div>
        </div>

        <div className="ml-table-block">
          <div className="ml-subhead">
            <span>Force breakdown</span>
            <span className="ml-table-hint">SI: N, m, N·m</span>
          </div>

          {analysis.forces.length === 0 ? (
            <div className="ml-table-empty">
              Per-force components (Fx, Fy) and moment contributions appear here.
            </div>
          ) : (
            <div className="ml-table-scroll">
              <table className="ml-table">
                <thead>
                  <tr>
                    <th scope="col">Force</th>
                    <th scope="col">θ (°)</th>
                    <th scope="col">Fx (N)</th>
                    <th scope="col">Fy (N)</th>
                    <th scope="col">Mz (N·m)</th>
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
                        title={`Select ${label}`}
                        onClick={() => onSelect(force.id)}
                        onKeyDown={(event) => handleRowKey(event, force.id)}
                      >
                        <td>
                          <div className="ml-cell-force">
                            <span className="ml-cell-dot" aria-hidden="true" />
                            <span className="ml-cell-force-text">
                              <strong>{label}</strong>
                              <small>{magnitudeText}</small>
                            </span>
                          </div>
                        </td>
                        <td>{formatNumber(force.angleDeg, 1)}</td>
                        <td>{formatSigned(force.fx, 2)}</td>
                        <td>{formatSigned(force.fy, 2)}</td>
                        <td>{formatSigned(force.momentZ, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="ml-table-total">
                    <td>Σ Total</td>
                    <td>—</td>
                    <td>{formatSigned(rx, 2)}</td>
                    <td>{formatSigned(ry, 2)}</td>
                    <td>{formatSigned(momentAboutOrigin, 2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        <details className="ml-method">
          <summary>Method, units &amp; sign conventions</summary>
          <div className="ml-method-body">
            <code>Fx = F · cos θ</code>
            <code>Fy = F · sin θ</code>
            <code>Rx = ΣFx</code>
            <code>Ry = ΣFy</code>
            <code>R = √(Rx² + Ry²)</code>
            <code>θR = atan2(Ry, Rx)</code>
            <code className="is-wide">Mz = Σ(x·Fy − y·Fx)</code>
            <code className="is-wide">d = Mz / R (offset from O)</code>
            <p>
              SI units are used throughout: force in newtons (N, entered as N or kN), coordinates in
              metres (m) and moments in newton-metres (N·m). Angles are measured counterclockwise
              from the +x axis. A positive Mz acts counterclockwise about the origin. When the
              resultant is zero within numerical tolerance, its direction is reported as undefined.
              When R is non-zero and Mz is outside tolerance, the resultant line of action is offset
              from the origin by d = Mz / R; equivalently, the system reduces to R acting at O plus a
              couple Mz. Applied free couples are handled separately in the equilibrium panel: they
              add directly to ΣMz without changing the force resultant.
            </p>
          </div>
        </details>
      </section>

      <EquilibriumPanel supports={supports} moments={moments} equilibrium={equilibrium} />
    </div>
  );
}
