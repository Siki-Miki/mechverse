import type {
  EquilibriumResult,
  SupportType,
  UnknownComponent,
} from "../engine/equilibrium";
import { supportLetter } from "../engine/equilibrium";
import type { DistributedLoadKind } from "../engine/distributedLoads";
import {
  selectCountKey,
  type Translate,
  type TranslationKey,
} from "../../../i18n/I18nContext";

const SUPPORT_TYPE_KEYS: Record<SupportType, TranslationKey> = {
  pin: "mechlab.supportTypes.pin",
  roller: "mechlab.supportTypes.roller",
  fixed: "mechlab.supportTypes.fixed",
};

export function supportTypeLabel(type: SupportType, t: Translate): string {
  return t(SUPPORT_TYPE_KEYS[type]);
}

const DISTRIBUTED_KIND_KEYS: Record<DistributedLoadKind, TranslationKey> = {
  uniform: "mechlab.distributedKinds.uniform",
  triangular: "mechlab.distributedKinds.triangular",
  trapezoidal: "mechlab.distributedKinds.trapezoidal",
};

export function distributedKindLabel(kind: DistributedLoadKind, t: Translate): string {
  return t(DISTRIBUTED_KIND_KEYS[kind]);
}

const VALIDATION_ERROR_KEYS: Record<string, TranslationKey> = {
  "Enter a magnitude.": "mechlab.errors.enterMagnitude",
  "Magnitude must be a number.": "mechlab.errors.magnitudeNumber",
  "Magnitude must be greater than 0.": "mechlab.errors.magnitudeNotPositive",
  "Enter an angle.": "mechlab.errors.enterAngle",
  "Angle must be a number.": "mechlab.errors.angleNumber",
  "Enter an x coordinate.": "mechlab.errors.enterX",
  "x must be a number.": "mechlab.errors.xNumber",
  "Enter a y coordinate.": "mechlab.errors.enterY",
  "y must be a number.": "mechlab.errors.yNumber",
  "Enter a surface angle.": "mechlab.errors.enterSurfaceAngle",
  "Surface angle must be a number.": "mechlab.errors.surfaceAngleNumber",
  "Unit must be N or kN.": "mechlab.errors.unitInvalid",
  "Magnitude must be a finite number.": "mechlab.errors.magnitudeFinite",
  "Magnitude cannot be negative.": "mechlab.errors.magnitudeNegative",
  "Magnitude exceeds the supported range (max 1 TN).": "mechlab.errors.magnitudeRange",
  "Angle must be a finite number.": "mechlab.errors.angleFinite",
  "x must be a finite number.": "mechlab.errors.xFinite",
  "x is outside the supported range (±1e9 m).": "mechlab.errors.xRange",
  "y must be a finite number.": "mechlab.errors.yFinite",
  "y is outside the supported range (±1e9 m).": "mechlab.errors.yRange",
  "Support type must be pin, roller or fixed.": "mechlab.errors.supportTypeInvalid",
  "Surface angle must be a finite number.": "mechlab.errors.surfaceAngleFinite",
  "Unit must be N/m or kN/m.": "mechlab.errors.intensityUnitInvalid",
  "x2 must be greater than x1.": "mechlab.errors.x2GreaterThanX1",
  "Intensity must be a finite number.": "mechlab.errors.intensityFinite",
  "Intensity cannot be negative.": "mechlab.errors.intensityNegative",
  "Intensity exceeds the supported range (max 1e12 N/m).": "mechlab.errors.intensityRange",
  "Total distributed load must be greater than zero.": "mechlab.errors.totalZero",
  "Total distributed load exceeds the supported range (max 1e12 N).":
    "mechlab.errors.totalRange",
  "Enter x1.": "mechlab.errors.enterX1",
  "x1 must be a number.": "mechlab.errors.x1Number",
  "Enter x2.": "mechlab.errors.enterX2",
  "x2 must be a number.": "mechlab.errors.x2Number",
  "Enter the intensity at x1.": "mechlab.errors.enterW1",
  "Intensity must be a number.": "mechlab.errors.wNumber",
  "Enter the intensity at x2.": "mechlab.errors.enterW2",
  "Triangular load: set one end intensity to zero.": "mechlab.errors.triangularOneZero",
  "Trapezoidal load: both end intensities must be greater than zero.":
    "mechlab.errors.trapezoidalBothPositive",
  "Trapezoidal load: w1 and w2 must differ.": "mechlab.errors.trapezoidalDiffer",
};

export function translateValidationError(message: string, t: Translate): string {
  const key = VALIDATION_ERROR_KEYS[message];
  return key ? t(key) : message;
}

export function presetNameKey(id: string): TranslationKey {
  return `mechlab.presets.${id}.name` as TranslationKey;
}

export function presetDescriptionKey(id: string): TranslationKey {
  return `mechlab.presets.${id}.description` as TranslationKey;
}

/** Mirrors the engine's presentation-only number formatting for localized solver text. */
function formatEngineNumber(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) return "—";
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude >= 1e7 || magnitude < 1e-4)) {
    return value.toExponential(3).replace("-", "−");
  }
  let text = value.toFixed(decimals);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  if (text === "-0") text = "0";
  return text.replace("-", "−");
}

const COMPONENT_LABELS: Record<UnknownComponent, string> = {
  rx: "Rx",
  ry: "Ry",
  moment: "Mz",
  normal: "Rn",
};

/**
 * Localizes engine-generated solver warnings for display without touching the
 * solver. Unknown messages fall back to the original English text.
 */
export function localizeWarnings(warnings: readonly string[], equilibrium: EquilibriumResult, t: Translate): string[] {
  return warnings.map((warning) => {
    if (warning === "No supports are defined, so the body has no reaction constraints.") {
      return t("mechlab.equilibrium.warning.noSupports");
    }
    if (warning.startsWith("Rank(A) =") && warning.includes("< 3:")) {
      return t("mechlab.equilibrium.warning.rank", { rank: equilibrium.rank });
    }
    if (warning.includes("redundant reaction") && warning.includes("statics alone")) {
      return t(
        selectCountKey(
          equilibrium.redundancy,
          "mechlab.equilibrium.warning.indeterminateOne",
          "mechlab.equilibrium.warning.indeterminateOther",
        ),
        { redundancy: equilibrium.redundancy },
      );
    }
    if (warning.startsWith("The applied loads lie outside the space of loads")) {
      return t("mechlab.equilibrium.warning.inconsistent");
    }
    if (warning.startsWith("The equilibrium equations have infinitely many reaction solutions")) {
      return t("mechlab.equilibrium.warning.nonUniqueUnstable");
    }
    const rollerMatch = /^Roller (.+) would need to pull with (.+?) N;/.exec(warning);
    if (rollerMatch) {
      return t("mechlab.equilibrium.warning.rollerPull", {
        letter: rollerMatch[1],
        force: `${rollerMatch[2]} N`,
      });
    }
    return warning;
  });
}

/**
 * Rebuilds the solver's solution steps in the active language from the
 * equilibrium result fields. The math stays identical to the engine output;
 * only the surrounding prose is localized.
 */
export function localizeSolutionSteps(equilibrium: EquilibriumResult, t: Translate): string[] {
  const {
    referencePoint,
    loadSums,
    unknowns,
    rank,
    augmentedRank,
    status,
    reactions,
    verification,
    supports,
    forces,
    appliedMoments,
    distributedLoads,
    matrix,
  } = equilibrium;
  const steps: string[] = [
    t("mechlab.equilibrium.solution.reference", {
      x: formatEngineNumber(referencePoint.x),
      y: formatEngineNumber(referencePoint.y),
    }),
    t("mechlab.equilibrium.solution.appliedLoads", {
      fx: formatEngineNumber(loadSums.fx),
      fy: formatEngineNumber(loadSums.fy),
      mz: formatEngineNumber(loadSums.mz),
    }),
    t("mechlab.equilibrium.solution.unknowns", {
      count: unknowns.length,
      list:
        unknowns
          .map(
            (unknown) =>
              `${supportLetter(unknown.supportIndex)}·${COMPONENT_LABELS[unknown.component]}`,
          )
          .join(", ") || t("mechlab.equilibrium.solution.none"),
    }),
    t("mechlab.equilibrium.solution.assemble", {
      b: matrix.b.map((value) => formatEngineNumber(value)).join(", "),
    }),
    t("mechlab.equilibrium.solution.elimination", { rank, augmentedRank }),
    t("mechlab.equilibrium.solution.status", {
      status:
        status === "inconsistent"
          ? t("mechlab.equilibrium.solution.statusInconsistent")
          : status === "non-unique"
            ? t("mechlab.equilibrium.solution.statusNonUnique")
            : t("mechlab.equilibrium.solution.statusUnique"),
    }),
  ];
  if (supports.length === 0) {
    steps.push(t("mechlab.equilibrium.solution.noSupports"));
  }
  if (reactions && reactions.length > 0) {
    const reactionText = reactions
      .map((reaction) => {
        const parts: string[] = [];
        if (reaction.rx !== null) parts.push(`Rx = ${formatEngineNumber(reaction.rx)} N`);
        if (reaction.ry !== null) parts.push(`Ry = ${formatEngineNumber(reaction.ry)} N`);
        if (reaction.normalN !== null) parts.push(`Rn = ${formatEngineNumber(reaction.normalN)} N`);
        if (reaction.momentZ !== null) parts.push(`Mz = ${formatEngineNumber(reaction.momentZ)} N·m`);
        return `${reaction.letter}: ${parts.join(", ")}`;
      })
      .join("; ");
    steps.push(t("mechlab.equilibrium.solution.reactions", { reactions: reactionText }));
  }
  if (distributedLoads.length > 0) {
    steps.push(
      t("mechlab.equilibrium.solution.distributedLoads", {
        count: distributedLoads.length,
      }),
    );
  }
  if (
    verification &&
    (supports.length > 0 ||
      forces.length > 0 ||
      appliedMoments.length > 0 ||
      distributedLoads.length > 0)
  ) {
    steps.push(
      t("mechlab.equilibrium.solution.verification", {
        fx: formatEngineNumber(verification.sumFx),
        fy: formatEngineNumber(verification.sumFy),
        mz: formatEngineNumber(verification.sumMz),
        result: verification.passes
          ? t("mechlab.equilibrium.solution.verified")
          : t("mechlab.equilibrium.solution.outsideTolerance"),
      }),
    );
  }
  return steps;
}
