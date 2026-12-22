import type { AppliedMomentSpec, SupportSpec } from "../engine/equilibrium";
import type { ForceSpec } from "../engine/statics";

export interface EquilibriumPreset {
  id: string;
  name: string;
  description: string;
  supports: readonly SupportSpec[];
  forces: readonly ForceSpec[];
  moments: readonly AppliedMomentSpec[];
}

/**
 * Ready-made supported structures with analytically verifiable reactions.
 * Positions are in metres, forces in the declared unit, moments in N·m
 * (positive CCW).
 */
export const EQUILIBRIUM_PRESETS: readonly EquilibriumPreset[] = [
  {
    id: "simply-supported",
    name: "Simply supported beam",
    description:
      "Pin at x = 0 and roller at x = 6 m. 12 kN at 2 m and 18 kN at 4 m give A·Ry = 14 kN and B·Rn = 16 kN.",
    supports: [
      { type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
      { type: "roller", x: 6, y: 0, surfaceAngleDeg: 0 },
    ],
    forces: [
      { magnitude: 12, unit: "kN", angleDeg: 270, x: 2, y: 0 },
      { magnitude: 18, unit: "kN", angleDeg: 270, x: 4, y: 0 },
    ],
    moments: [],
  },
  {
    id: "cantilever-fixed",
    name: "Cantilever beam (fixed)",
    description:
      "Fixed support at x = 0 with a 12 kN downward load, a 3 kN leftward load at x = 4 m and a 4 kN·m clockwise applied moment. Reactions: Rx = 3 kN, Ry = 12 kN, Mz = 52 kN·m CCW.",
    supports: [{ type: "fixed", x: 0, y: 0, surfaceAngleDeg: 0 }],
    forces: [
      { magnitude: 12, unit: "kN", angleDeg: 270, x: 4, y: 0 },
      { magnitude: 3, unit: "kN", angleDeg: 180, x: 4, y: 0 },
    ],
    moments: [{ magnitudeNm: -4000 }],
  },
  {
    id: "unstable-rollers",
    name: "Unstable: two vertical rollers",
    description:
      "Two horizontal-surface rollers at x = 0 and x = 4 m cannot resist horizontal motion or provide independent moment restraint. The 10 kN load gives 5 kN per roller, but the structure is unstable.",
    supports: [
      { type: "roller", x: 0, y: 0, surfaceAngleDeg: 0 },
      { type: "roller", x: 4, y: 0, surfaceAngleDeg: 0 },
    ],
    forces: [{ magnitude: 10, unit: "kN", angleDeg: 270, x: 2, y: 0 }],
    moments: [],
  },
  {
    id: "indeterminate-beam",
    name: "Indeterminate: pin + two rollers",
    description:
      "Pin at x = 0 with rollers at x = 3 m and x = 6 m. Four unknown reactions but only three independent equilibrium equations: one redundant reaction, so reactions are not unique.",
    supports: [
      { type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
      { type: "roller", x: 3, y: 0, surfaceAngleDeg: 0 },
      { type: "roller", x: 6, y: 0, surfaceAngleDeg: 0 },
    ],
    forces: [
      { magnitude: 12, unit: "kN", angleDeg: 270, x: 2, y: 0 },
      { magnitude: 18, unit: "kN", angleDeg: 270, x: 4, y: 0 },
    ],
    moments: [],
  },
  {
    id: "inclined-roller",
    name: "Beam on an inclined roller (30°)",
    description:
      "Pin at x = 0 and a roller on a surface rising at 30° at x = 6 m. The 20 kN load at midspan gives B·Rn = 20/√3 kN along the 120° normal and A·Rx = 10/√3 kN, A·Ry = 10 kN.",
    supports: [
      { type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
      { type: "roller", x: 6, y: 0, surfaceAngleDeg: 30 },
    ],
    forces: [{ magnitude: 20, unit: "kN", angleDeg: 270, x: 3, y: 0 }],
    moments: [],
  },
  {
    id: "unstable-unsolvable",
    name: "Unstable & unsolvable: horizontal load on rollers",
    description:
      "Two horizontal-surface rollers cannot equilibrate the 5 kN horizontal load. The equations are inconsistent, so no reaction values exist.",
    supports: [
      { type: "roller", x: 0, y: 0, surfaceAngleDeg: 0 },
      { type: "roller", x: 4, y: 0, surfaceAngleDeg: 0 },
    ],
    forces: [
      { magnitude: 10, unit: "kN", angleDeg: 270, x: 2, y: 0 },
      { magnitude: 5, unit: "kN", angleDeg: 0, x: 2, y: 0 },
    ],
    moments: [],
  },
];

export const DEFAULT_EQUILIBRIUM_PRESET_ID = "simply-supported";

export function getEquilibriumPreset(id: string): EquilibriumPreset | undefined {
  return EQUILIBRIUM_PRESETS.find((preset) => preset.id === id);
}
