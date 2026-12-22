import {
  Check,
  Info,
  RotateCcw,
  RotateCw,
  Sigma,
  TriangleAlert,
} from "lucide-react";
import {
  SUPPORT_TYPE_LABELS,
  type AppliedMoment,
  type EquilibriumResult,
  type SupportReaction,
  type SupportInput,
} from "../engine/equilibrium";
import { formatNumber, formatSigned } from "../lib/format";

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
}

function classificationCopy(
  equilibrium: EquilibriumResult,
  supports: readonly SupportInput[],
): ClassificationCopy {
  const { classification, status, reactions, rank, augmentedRank, redundancy, freeDegrees, unknowns } =
    equilibrium;

  if (supports.length === 0) {
    if (status === "inconsistent") {
      return {
        label: "Unsolvable · no supports",
        tone: "danger",
        badge: "No solution",
        badgeTone: "danger",
        note: "Loads are applied but there are no supports to react against them, so equilibrium cannot be satisfied.",
      };
    }
    const hasLoads = equilibrium.forces.length > 0 || equilibrium.appliedMoments.length > 0;
    if (hasLoads) {
      return {
        label: "Unstable · no supports",
        tone: "danger",
        badge: "No constraints",
        badgeTone: "danger",
        note: "The applied loads happen to balance each other, but no supports are defined. The body is unconstrained and unstable, and no reaction forces exist.",
      };
    }
    return {
      label: "Awaiting supports",
      tone: "idle",
      badge: "No supports",
      badgeTone: "idle",
      note: "Add a pin, roller or fixed support to formulate the equilibrium equations and solve reactions.",
    };
  }

  if (classification === "determinate") {
    return {
      label: "Statically determinate",
      tone: "good",
      badge: "Reactions solved",
      badgeTone: "good",
      note: `${unknowns.length} unknowns, rank(A) = ${rank}. The equilibrium equations give one unique reaction set, verified below.`,
    };
  }

  if (classification === "indeterminate") {
    return {
      label: "Statically indeterminate",
      tone: "warn",
      badge: "No unique solution",
      badgeTone: "warn",
      note: `rank(A) = ${rank} with ${unknowns.length} unknowns — ${redundancy} redundant reaction${redundancy === 1 ? "" : "s"}. Infinitely many reaction distributions satisfy equilibrium; statics alone cannot select one.`,
    };
  }

  if (classification === "unsolvable") {
    return {
      label: "Unsolvable / singular",
      tone: "danger",
      badge: "No solution",
      badgeTone: "danger",
      note: `rank(A) = ${rank}, rank([A|b]) = ${augmentedRank}. The applied loads lie outside the loads these supports can balance, so no reaction set exists.`,
    };
  }

  // Unstable structure.
  if (reactions !== null) {
    return {
      label: "Unstable structure",
      tone: "danger",
      badge: "Reactions solved · unstable",
      badgeTone: "warn",
      note: `rank(A) = ${rank} < 3: ${freeDegrees} rigid-body degree${freeDegrees === 1 ? "" : "s"} of freedom remain unconstrained. The reactions shown balance these particular loads, but they do not make the structure stable.`,
    };
  }
  return {
    label: "Unstable structure",
    tone: "danger",
    badge: "No unique solution",
    badgeTone: "warn",
    note: `rank(A) = ${rank} < 3: the structure is unstable, and the equilibrium equations have infinitely many reaction solutions for these loads. No unique reactions are shown.`,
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
  return (
    <div className="ml-rx-tile">
      <span className="ml-rx-label">{label}</span>
      <span className="ml-rx-value">
        {formatSigned(value, 2)} <small>{unit}</small>
      </span>
      <span className="ml-rx-sub">
        {secondary}
        {moment && value !== 0 ? (value > 0 ? " · CCW" : " · CW") : ""}
      </span>
    </div>
  );
}

function ReactionCard({ reaction }: { reaction: SupportReaction }) {
  const typeLabel = SUPPORT_TYPE_LABELS[reaction.type];
  return (
    <li className="ml-rx-card">
      <div className="ml-rx-card-head">
        <div className="ml-rx-card-title">
          <span className="ml-rx-letter">{reaction.letter}</span>
          <span>
            <strong>{typeLabel} support</strong>
            <small>
              ({formatNumber(reaction.x, 2)}, {formatNumber(reaction.y, 2)}) m
            </small>
          </span>
        </div>
        {reaction.type === "roller" && reaction.normalAngleDeg !== null && (
          <span className="ml-rx-angle" title="Outward normal direction for the roller reaction">
            n̂ ∠ {formatNumber(reaction.normalAngleDeg, 2)}°
          </span>
        )}
      </div>

      <div className="ml-rx-grid">
        {reaction.type === "roller" ? (
          <>
            <ComponentTile
              label="Normal reaction · Rn"
              value={reaction.normalN ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.normalN ?? 0)}
            />
            <ComponentTile
              label="Rx component"
              value={reaction.rx ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.rx ?? 0)}
            />
            <ComponentTile
              label="Ry component"
              value={reaction.ry ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.ry ?? 0)}
            />
          </>
        ) : (
          <>
            <ComponentTile
              label="Horizontal · Rx"
              value={reaction.rx ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.rx ?? 0)}
            />
            <ComponentTile
              label="Vertical · Ry"
              value={reaction.ry ?? 0}
              unit="N"
              secondary={forceSecondary(reaction.ry ?? 0)}
            />
            {reaction.type === "fixed" && reaction.momentZ !== null && (
              <ComponentTile
                label="Reaction moment · Mz"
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
          Surface at {formatNumber(reaction.surfaceAngleDeg, 2)}°; reaction acts along the normal
          (+90°). A negative Rn means the roller would have to pull.
        </p>
      )}
    </li>
  );
}

/** Equilibrium results: classification, verification, reactions, equations and limitations. */
export function EquilibriumPanel({ supports, moments, equilibrium }: EquilibriumPanelProps) {
  const copy = classificationCopy(equilibrium, supports);
  const { reactions, verification, warnings, solutionSteps, equations } = equilibrium;
  const hasReactions = reactions !== null && reactions.length > 0;
  const noSolution = reactions === null;
  const hasAppliedLoads = equilibrium.forces.length > 0 || equilibrium.appliedMoments.length > 0;
  const showVerification = verification !== null && (supports.length > 0 || hasAppliedLoads);
  const headBadgeText =
    supports.length === 0
      ? equilibrium.status === "inconsistent"
        ? "No solution"
        : "No supports"
      : equilibrium.isUnique
        ? "Unique solution"
        : "Rank deficient";

  return (
    <section className="ml-panel ml-equilibrium" aria-labelledby="ml-equilibrium-heading">
      <header className="ml-panel-head">
        <div>
          <div className="section-kicker">
            <Sigma size={12} />
            EQUILIBRIUM
          </div>
          <h3 id="ml-equilibrium-heading">Reactions &amp; stability</h3>
        </div>
        <span className={`ml-badge ml-eq-head-badge is-${copy.tone}`}>{headBadgeText}</span>
      </header>

      <div className={`ml-eq-hero is-${copy.tone}`}>
        <div className="ml-eq-hero-top">
          <span className="ml-result-label">Structural classification</span>
          <span className={`ml-status is-${copy.badgeTone}`}>{copy.badge}</span>
        </div>
        <div className="ml-eq-hero-title">{copy.label}</div>
        <p className="ml-eq-hero-note">{copy.note}</p>
      </div>

      <div className="ml-eq-stats" aria-label="System rank and determinacy">
        <div className="ml-eq-stat">
          <span>Unknowns</span>
          <strong>{equilibrium.unknowns.length}</strong>
        </div>
        <div className="ml-eq-stat">
          <span>rank(A)</span>
          <strong>{equilibrium.rank}</strong>
        </div>
        <div className="ml-eq-stat">
          <span>rank([A|b])</span>
          <strong>{equilibrium.augmentedRank}</strong>
        </div>
        <div className="ml-eq-stat">
          <span>Redundant</span>
          <strong>{equilibrium.redundancy}</strong>
        </div>
        <div className="ml-eq-stat is-wide">
          <span>Free rigid-body DOF (3 − rank A)</span>
          <strong>{equilibrium.freeDegrees}</strong>
        </div>
      </div>

      {noSolution && (
        <div
          className={`ml-eq-callout ${equilibrium.status === "inconsistent" ? "is-danger" : "is-warn"}`}
          role="status"
        >
          <TriangleAlert size={15} aria-hidden="true" />
          <div>
            <strong>
              {equilibrium.status === "inconsistent"
                ? "No reaction solution exists"
                : "No unique reaction solution"}
            </strong>
            <p>
              {equilibrium.status === "inconsistent"
                ? "The equilibrium equations are inconsistent (rank([A|b]) > rank(A)). Reactions are not fabricated; verification is unavailable."
                : "The equilibrium equations are consistent but rank-deficient or over-constrained. Infinitely many reaction sets exist, so no reaction values are reported or verified."}
            </p>
          </div>
        </div>
      )}

      {showVerification && verification && (
        <div className="ml-eq-verify">
          <div className="ml-eq-section-head">
            <span>Equilibrium verification</span>
            <span className={`ml-eq-pass ${verification.passes ? "is-pass" : "is-fail"}`}>
              {verification.passes ? <Check size={11} /> : <TriangleAlert size={11} />}
              {verification.passes ? "Balanced" : "Outside tolerance"}
            </span>
          </div>
          <div className="ml-eq-verify-grid">
            <div className="ml-eq-verify-row">
              <span>ΣFx</span>
              <strong>{forcePrimary(verification.sumFx)}</strong>
              <small>tol {formatTolerance(verification.forceToleranceN, "N")}</small>
            </div>
            <div className="ml-eq-verify-row">
              <span>ΣFy</span>
              <strong>{forcePrimary(verification.sumFy)}</strong>
              <small>tol {formatTolerance(verification.forceToleranceN, "N")}</small>
            </div>
            <div className="ml-eq-verify-row">
              <span>ΣMz</span>
              <strong>{momentPrimary(verification.sumMz)}</strong>
              <small>tol {formatTolerance(verification.momentToleranceNm, "N·m")}</small>
            </div>
          </div>
        </div>
      )}

      <div className="ml-eq-reactions">
        <div className="ml-eq-section-head">
          <span>Support reactions</span>
          <span className="ml-table-hint">SI: N, m, N·m · CCW +</span>
        </div>

        {supports.length === 0 ? (
          <div className="ml-table-empty">
            No supports defined. Add a support in the tools panel or load a supported example.
          </div>
        ) : hasReactions ? (
          <ul className="ml-rx-list">
            {reactions.map((reaction) => (
              <ReactionCard key={reaction.supportId} reaction={reaction} />
            ))}
          </ul>
        ) : (
          <div className="ml-table-empty">
            Per-support reactions are hidden because no unique reaction set exists for this
            structure and load case.
          </div>
        )}
      </div>

      {moments.length > 0 && (
        <div className="ml-eq-moment-summary">
          <span className="ml-eq-moment-title">Applied free moments</span>
          <div className="ml-eq-moment-chips">
            {moments.map((moment, index) => (
              <span key={moment.id} className="ml-eq-moment-chip">
                {moment.magnitudeNm >= 0 ? <RotateCcw size={11} /> : <RotateCw size={11} />}
                M{index + 1} = {formatNumber(Math.abs(moment.magnitudeNm) / 1000, 3)} kN·m{" "}
                {moment.magnitudeNm >= 0 ? "CCW +" : "CW −"}
              </span>
            ))}
          </div>
        </div>
      )}

      {warnings.length > 0 && (
        <ul className="ml-eq-warnings" aria-label="Solver warnings">
          {warnings.map((warning, index) => (
            <li key={index}>
              <TriangleAlert size={13} aria-hidden="true" />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="ml-eq-breakdown">
        <div className="ml-eq-section-head">
          <span>Equations &amp; solution</span>
          <span className="ml-loa-formula">A·u = b</span>
        </div>
        <div className="ml-eq-equations">
          {equations.map((equation) => (
            <code key={equation.id}>{equation.text}</code>
          ))}
        </div>
        <ol className="ml-eq-steps">
          {solutionSteps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      </div>

      <details className="ml-method ml-eq-assumptions">
        <summary>Assumptions &amp; limitations</summary>
        <div className="ml-method-body">
          <p>
            The body is treated as a single rigid body in planar static equilibrium. Supports are
            ideal: frictionless pins and rollers, and perfectly rigid fixed supports. Member
            self-weight, internal forces, deformation compatibility, buckling and multi-body
            mechanisms are not modelled; add self-weight or other loads explicitly as forces or
            moments.
          </p>
          <p>
            Stability is first-order rigid-body stability from rank(A) = 3. A solvable load case on
            an unstable structure still has reactions, but they do not prove stability. Negative
            roller reactions indicate that an ideal bilateral constraint would need to pull; a
            physical unilateral roller cannot.
          </p>
          <p>
            <Info size={11} aria-hidden="true" /> Linear solver: Gaussian elimination with full
            pivoting after row normalisation, relative rank tolerance 1e−9. Equilibrium residuals
            are checked against absolute and relative tolerances in N and N·m.
          </p>
        </div>
      </details>
    </section>
  );
}
