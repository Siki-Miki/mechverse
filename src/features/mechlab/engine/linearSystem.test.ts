import { describe, expect, it } from "vitest";
import {
  InvalidLinearSystemError,
  analyzeLinearSystem,
} from "./linearSystem";

describe("analyzeLinearSystem", () => {
  it("solves a unique square system", () => {
    const result = analyzeLinearSystem(
      [
        [2, 1],
        [1, 3],
      ],
      [5, 10],
    );
    expect(result.status).toBe("unique");
    expect(result.isUnique).toBe(true);
    expect(result.rank).toBe(2);
    expect(result.solution?.[0]).toBeCloseTo(1, 12);
    expect(result.solution?.[1]).toBeCloseTo(3, 12);
    expect(result.residual).toBeLessThan(1e-12);
  });

  it("solves a 3x3 equilibrium-style system", () => {
    // A = [[1,0,0],[0,1,1],[0,0,6]], b = [0, 30000, 96000]
    const result = analyzeLinearSystem(
      [
        [1, 0, 0],
        [0, 1, 1],
        [0, 0, 6],
      ],
      [0, 30000, 96000],
    );
    expect(result.status).toBe("unique");
    expect(result.solution?.[0]).toBeCloseTo(0, 9);
    expect(result.solution?.[1]).toBeCloseTo(14000, 9);
    expect(result.solution?.[2]).toBeCloseTo(16000, 9);
  });

  it("reports a consistent underdetermined system as non-unique", () => {
    const result = analyzeLinearSystem(
      [
        [1, 1, 0],
        [0, 1, 1],
      ],
      [4, 3],
    );
    expect(result.status).toBe("non-unique");
    expect(result.isUnique).toBe(false);
    expect(result.rank).toBe(2);
    expect(result.freeColumns).toHaveLength(1);
    expect(result.solution).not.toBeNull();
    const x = result.solution ?? [];
    expect(x[0] + x[1]).toBeCloseTo(4, 12);
    expect(x[1] + x[2]).toBeCloseTo(3, 12);
  });

  it("detects an inconsistent system", () => {
    const result = analyzeLinearSystem(
      [
        [1, 1],
        [1, 1],
      ],
      [2, 3],
    );
    expect(result.status).toBe("inconsistent");
    expect(result.rank).toBe(1);
    expect(result.augmentedRank).toBe(2);
    expect(result.solution).toBeNull();
    expect(result.isUnique).toBe(false);
  });

  it("detects a singular square matrix", () => {
    const result = analyzeLinearSystem(
      [
        [1, 2],
        [2, 4],
      ],
      [3, 6],
    );
    expect(result.status).toBe("non-unique");
    expect(result.rank).toBe(1);
    expect(result.solution).not.toBeNull();
    expect(result.residual).toBeLessThan(1e-12);
  });

  it("treats a zero matrix with zero right-hand side as non-unique", () => {
    const result = analyzeLinearSystem(
      [
        [0, 0],
        [0, 0],
      ],
      [0, 0],
    );
    expect(result.status).toBe("non-unique");
    expect(result.rank).toBe(0);
    expect(result.solution).toEqual([0, 0]);
  });

  it("treats a zero matrix with a non-zero right-hand side as inconsistent", () => {
    const result = analyzeLinearSystem(
      [
        [0, 0],
        [0, 0],
      ],
      [0, 1],
    );
    expect(result.status).toBe("inconsistent");
    expect(result.rank).toBe(0);
    expect(result.augmentedRank).toBe(1);
  });

  it("handles an empty system", () => {
    const result = analyzeLinearSystem([], []);
    expect(result.status).toBe("unique");
    expect(result.rank).toBe(0);
    expect(result.solution).toEqual([]);
    expect(result.isUnique).toBe(true);
  });

  it("uses full pivoting when a zero leading column forces a column swap", () => {
    const result = analyzeLinearSystem(
      [
        [0, 1],
        [1, 0],
      ],
      [2, 3],
    );
    expect(result.status).toBe("unique");
    expect(result.solution?.[0]).toBeCloseTo(3, 12);
    expect(result.solution?.[1]).toBeCloseTo(2, 12);
  });

  it("classifies a numerically dependent system as rank deficient", () => {
    const result = analyzeLinearSystem(
      [
        [1, 1],
        [1, 1 + 1e-12],
      ],
      [2, 2],
    );
    expect(result.status).toBe("non-unique");
    expect(result.rank).toBe(1);
  });

  it("keeps a genuinely independent but near-dependent system full rank", () => {
    const result = analyzeLinearSystem(
      [
        [1, 1],
        [1, 1 + 1e-6],
      ],
      [2, 2 + 1e-6],
    );
    expect(result.status).toBe("unique");
    expect(result.rank).toBe(2);
    expect(result.solution?.[0]).toBeCloseTo(1, 6);
    expect(result.solution?.[1]).toBeCloseTo(1, 6);
  });

  it("normalises rows so mixed force/moment scales do not hide rank", () => {
    const result = analyzeLinearSystem(
      [
        [1, 0, 0],
        [0, 1, 1],
        [0, 0, 6e9],
      ],
      [1000, 2000, 12e12],
    );
    expect(result.status).toBe("unique");
    expect(result.solution?.[0]).toBeCloseTo(1000, 6);
    expect(result.solution?.[1]).toBeCloseTo(0, 6);
    expect(result.solution?.[2]).toBeCloseTo(2000, 6);
  });

  it("does not mutate its inputs", () => {
    const A = [
      [1, 2],
      [3, 4],
    ];
    const b = [5, 6];
    const snapshot = structuredClone({ A, b });
    analyzeLinearSystem(A, b);
    expect({ A, b }).toEqual(snapshot);
  });

  it("rejects malformed or non-finite inputs", () => {
    expect(() => analyzeLinearSystem([[1, 2]], [1, 2])).toThrow(InvalidLinearSystemError);
    expect(() => analyzeLinearSystem([[1, Number.NaN]], [1])).toThrow(InvalidLinearSystemError);
    expect(() => analyzeLinearSystem([[1]], [Number.POSITIVE_INFINITY])).toThrow(
      InvalidLinearSystemError,
    );
  });
});
