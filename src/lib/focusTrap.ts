/**
 * Decides where a Tab press inside a trapped container should move focus.
 * Returns null when the browser's native Tab handling should run (interior
 * moves), otherwise the index of the item to focus.
 */
export function trapTabTarget(
  currentIndex: number,
  count: number,
  shiftKey: boolean,
): number | null {
  if (count <= 0) return null;
  if (currentIndex < 0 || currentIndex >= count) return shiftKey ? count - 1 : 0;
  if (shiftKey) return currentIndex === 0 ? count - 1 : null;
  return currentIndex === count - 1 ? 0 : null;
}
