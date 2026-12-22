import type { ForceSpec } from "../engine/statics";

export interface ForcePreset {
  id: string;
  name: string;
  description: string;
  forces: readonly ForceSpec[];
}

/** Ready-made force systems that exercise the main analysis paths. */
export const FORCE_PRESETS: readonly ForcePreset[] = [
  {
    id: "three-force",
    name: "Three-force system",
    description: "A general, non-concurrent system with a non-zero resultant and moment.",
    forces: [
      { magnitude: 5, unit: "kN", angleDeg: 0, x: 0, y: 0 },
      { magnitude: 4, unit: "kN", angleDeg: 90, x: 2, y: 0 },
      { magnitude: 3, unit: "kN", angleDeg: 210, x: 1, y: 2 },
    ],
  },
  {
    id: "couple",
    name: "Pure couple (R = 0, Mz ≠ 0)",
    description: "Two opposite 2 kN forces 2 m apart form a clockwise couple of 4 kN·m.",
    forces: [
      { magnitude: 2, unit: "kN", angleDeg: 0, x: 0, y: 1 },
      { magnitude: 2, unit: "kN", angleDeg: 180, x: 0, y: -1 },
    ],
  },
  {
    id: "concurrent",
    name: "Concurrent forces at the origin",
    description: "Two forces acting at the origin produce a resultant but no moment.",
    forces: [
      { magnitude: 6, unit: "kN", angleDeg: 30, x: 0, y: 0 },
      { magnitude: 4, unit: "kN", angleDeg: 150, x: 0, y: 0 },
    ],
  },
  {
    id: "equilibrium",
    name: "Equilibrium pair (R = 0, Mz = 0)",
    description: "Equal and opposite forces with the same line of action cancel completely.",
    forces: [
      { magnitude: 10, unit: "kN", angleDeg: 60, x: 1, y: 1 },
      { magnitude: 10, unit: "kN", angleDeg: 240, x: 1, y: 1 },
    ],
  },
  {
    id: "cantilever",
    name: "Cantilever tip loads",
    description: "A 12 kN downward load and a 3 kN leftward load at x = 4 m give Mz = −48 kN·m.",
    forces: [
      { magnitude: 12, unit: "kN", angleDeg: 270, x: 4, y: 0 },
      { magnitude: 3, unit: "kN", angleDeg: 180, x: 4, y: 0 },
    ],
  },
];

export const DEFAULT_PRESET_ID = "three-force";

export function getPreset(id: string): ForcePreset | undefined {
  return FORCE_PRESETS.find((preset) => preset.id === id);
}
