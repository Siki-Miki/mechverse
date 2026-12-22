/**
 * Small, dependency-free linear-system solver used by the equilibrium engine.
 *
 * The solver performs Gaussian elimination with full (row and column)
 * pivoting after normalising each row by its largest coefficient. Row
 * normalisation makes the rank tolerance meaningful even when the rows mix
 * force (N) and moment (N·m) coefficients.
 *
 * It distinguishes three outcomes:
 * - `unique`:      consistent and full column rank (one solution).
 * - `non-unique`:  consistent but rank-deficient (infinitely many solutions).
 * - `inconsistent`: no solution exists (rank([A|b]) > rank(A)).
 *
 * A particular solution with free variables set to zero is returned for
 * non-unique systems; callers must not present it as a unique result.
 */

export const LINEAR_SYSTEM_ABS_TOLERANCE = 1e-10;
export const LINEAR_SYSTEM_REL_TOLERANCE = 1e-9;

export interface LinearSystemOptions {
  absoluteTolerance?: number;
  relativeTolerance?: number;
}

export type LinearSystemStatus = "unique" | "non-unique" | "inconsistent";

export interface LinearSystemResult {
  status: LinearSystemStatus;
  /** Rank of the coefficient matrix A. */
  rank: number;
  /** Rank of the augmented matrix [A|b]. */
  augmentedRank: number;
  /** A particular solution, or null when inconsistent. */
  solution: number[] | null;
  isUnique: boolean;
  /** Original column indices that became pivot columns. */
  pivotColumns: number[];
  /** Original column indices that remain free. */
  freeColumns: number[];
  /** Effective rank tolerance applied to the normalised matrix. */
  tolerance: number;
  /** Largest normalised residual (or inconsistency magnitude). */
  residual: number;
}

export class InvalidLinearSystemError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidLinearSystemError";
  }
}

function assertFiniteMatrix(A: readonly (readonly number[])[], b: readonly number[]): number {
  if (!Array.isArray(A) || !Array.isArray(b)) {
    throw new InvalidLinearSystemError("A and b must be arrays.");
  }
  if (A.length !== b.length) {
    throw new InvalidLinearSystemError("A and b must have the same number of rows.");
  }
  const n = A.length > 0 ? A[0].length : 0;
  for (let i = 0; i < A.length; i += 1) {
    if (!Array.isArray(A[i]) || A[i].length !== n) {
      throw new InvalidLinearSystemError("Every row of A must have the same length.");
    }
    for (const value of A[i]) {
      if (!Number.isFinite(value)) {
        throw new InvalidLinearSystemError("A contains a non-finite value.");
      }
    }
  }
  for (const value of b) {
    if (!Number.isFinite(value)) {
      throw new InvalidLinearSystemError("b contains a non-finite value.");
    }
  }
  return n;
}

/**
 * Analyses and solves A·x = b. Inputs are never mutated.
 */
export function analyzeLinearSystem(
  A: readonly (readonly number[])[],
  b: readonly number[],
  options: LinearSystemOptions = {},
): LinearSystemResult {
  const n = assertFiniteMatrix(A, b);
  const m = A.length;
  const absoluteTolerance = Math.max(
    0,
    options.absoluteTolerance ?? LINEAR_SYSTEM_ABS_TOLERANCE,
  );
  const relativeTolerance = Math.max(
    0,
    options.relativeTolerance ?? LINEAR_SYSTEM_REL_TOLERANCE,
  );

  // Normalise every row by its largest coefficient in A. Scaling an equation
  // by a positive constant leaves its solution unchanged but balances the
  // units of force and moment rows for rank detection.
  const augmented: number[][] = A.map((row, index) => {
    const scale = row.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    const divisor = scale > 0 ? scale : 1;
    return [...row.map((value) => value / divisor), b[index] / divisor];
  });

  const tolerance = Math.max(absoluteTolerance, relativeTolerance);
  const columnOrder = Array.from({ length: n }, (_, index) => index);
  const pivotColumns: number[] = [];
  let pivotRow = 0;

  const limit = Math.min(m, n);
  for (let step = 0; step < limit; step += 1) {
    // Full pivoting: find the largest magnitude in the active submatrix.
    let bestRow = -1;
    let bestCol = -1;
    let bestValue = 0;
    for (let row = pivotRow; row < m; row += 1) {
      for (let col = step; col < n; col += 1) {
        const value = Math.abs(augmented[row][col]);
        if (value > bestValue) {
          bestValue = value;
          bestRow = row;
          bestCol = col;
        }
      }
    }
    if (bestRow < 0 || bestValue <= tolerance) break;

    if (bestRow !== pivotRow) {
      const temp = augmented[pivotRow];
      augmented[pivotRow] = augmented[bestRow];
      augmented[bestRow] = temp;
    }
    if (bestCol !== step) {
      for (const row of augmented) {
        const temp = row[step];
        row[step] = row[bestCol];
        row[bestCol] = temp;
      }
      const temp = columnOrder[step];
      columnOrder[step] = columnOrder[bestCol];
      columnOrder[bestCol] = temp;
    }

    const pivot = augmented[pivotRow][step];
    for (let row = pivotRow + 1; row < m; row += 1) {
      const factor = augmented[row][step] / pivot;
      if (factor === 0) continue;
      for (let col = step; col <= n; col += 1) {
        augmented[row][col] -= factor * augmented[pivotRow][col];
      }
      augmented[row][step] = 0;
    }

    pivotColumns.push(columnOrder[step]);
    pivotRow += 1;
  }

  const rank = pivotRow;

  // Any row below the rank must be 0 = 0. A non-zero right-hand side means
  // the equations are inconsistent.
  let inconsistent = false;
  let inconsistency = 0;
  for (let row = rank; row < m; row += 1) {
    const value = Math.abs(augmented[row][n]);
    if (value > tolerance) {
      inconsistent = true;
      inconsistency = Math.max(inconsistency, value);
    }
  }

  if (inconsistent) {
    return {
      status: "inconsistent",
      rank,
      augmentedRank: rank + 1,
      solution: null,
      isUnique: false,
      pivotColumns,
      freeColumns: columnOrder.slice(rank),
      tolerance,
      residual: inconsistency,
    };
  }

  // Back-substitute with free variables fixed to zero.
  const permuted = new Array<number>(n).fill(0);
  for (let row = rank - 1; row >= 0; row -= 1) {
    let sum = augmented[row][n];
    for (let col = row + 1; col < n; col += 1) {
      sum -= augmented[row][col] * permuted[col];
    }
    permuted[row] = sum / augmented[row][row];
  }

  const solution = new Array<number>(n).fill(0);
  for (let index = 0; index < n; index += 1) {
    solution[columnOrder[index]] = permuted[index];
  }

  let residual = 0;
  for (let row = 0; row < m; row += 1) {
    let sum = 0;
    for (let col = 0; col < n; col += 1) sum += A[row][col] * solution[col];
    residual = Math.max(residual, Math.abs(sum - b[row]));
  }

  const isUnique = rank === n;
  return {
    status: isUnique ? "unique" : "non-unique",
    rank,
    augmentedRank: rank,
    solution,
    isUnique,
    pivotColumns,
    freeColumns: columnOrder.slice(rank),
    tolerance,
    residual,
  };
}
