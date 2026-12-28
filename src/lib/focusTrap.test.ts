import { describe, expect, it } from "vitest";
import { trapTabTarget } from "./focusTrap";

describe("trapTabTarget", () => {
  it("leaves interior forward and backward moves to the browser", () => {
    expect(trapTabTarget(1, 4, false)).toBeNull();
    expect(trapTabTarget(2, 4, true)).toBeNull();
  });

  it("wraps from the last item forward to the first", () => {
    expect(trapTabTarget(3, 4, false)).toBe(0);
  });

  it("wraps from the first item backward to the last", () => {
    expect(trapTabTarget(0, 4, true)).toBe(3);
  });

  it("redirects focus outside the list to the first or last item", () => {
    expect(trapTabTarget(-1, 4, false)).toBe(0);
    expect(trapTabTarget(-1, 4, true)).toBe(3);
    expect(trapTabTarget(9, 4, false)).toBe(0);
    expect(trapTabTarget(9, 4, true)).toBe(3);
  });

  it("keeps a single item focused on itself", () => {
    expect(trapTabTarget(0, 1, false)).toBe(0);
    expect(trapTabTarget(0, 1, true)).toBe(0);
    expect(trapTabTarget(-1, 1, false)).toBe(0);
  });

  it("does nothing when there are no focusable items", () => {
    expect(trapTabTarget(-1, 0, false)).toBeNull();
    expect(trapTabTarget(0, 0, true)).toBeNull();
  });
});
