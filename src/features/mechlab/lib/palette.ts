/** Colours shared by the force list, table rows and canvas vectors. */

export const FORCE_COLORS = [
  "#5bb8ff",
  "#5ce0bd",
  "#c2a8ff",
  "#f5b65c",
  "#f28fc9",
  "#8fd16a",
  "#67d8e8",
  "#ff9b7a",
] as const;

/** Distributed loads use a lime/gold family so they read apart from point forces. */
export const DISTRIBUTED_COLORS = [
  "#b7e36b",
  "#d6d267",
  "#8fe1a0",
  "#e7c777",
] as const;
export const DISTRIBUTED_COLOR = DISTRIBUTED_COLORS[0];

export const RESULTANT_COLOR = "#ff7f96";
export const MOMENT_COLOR = "#f6c453";
/** Calculated support reactions use a distinct orange/amber family and dashed shafts. */
export const REACTION_COLOR = "#ff9f43";
export const REACTION_MOMENT_COLOR = "#ffd166";
export const SUPPORT_COLOR = "#9db9d6";

/** Deterministic colour for the force at `index` in the force list. */
export function forceColorAt(index: number): string {
  const count = FORCE_COLORS.length;
  return FORCE_COLORS[((index % count) + count) % count];
}

/** Deterministic colour for the distributed load at `index` in the load list. */
export function distributedColorAt(index: number): string {
  const count = DISTRIBUTED_COLORS.length;
  return DISTRIBUTED_COLORS[((index % count) + count) % count];
}
