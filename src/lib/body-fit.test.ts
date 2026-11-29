import { describe, expect, it } from "vitest";
import { garmentStretch, spanAt } from "./body-fit";

describe("garmentStretch", () => {
  it("leaves the garment as-is for a slim build", () => expect(garmentStretch(0.9)).toBe(1));
  it("widens the garment for a fuller build", () => expect(garmentStretch(1.33)).toBe(1.4));
  it("never widens more than 1.6x", () => expect(garmentStretch(3)).toBe(1.6));
  it("falls back to no change when the body couldn't be measured", () => expect(garmentStretch(null)).toBe(1));
});

describe("spanAt", () => {
  it("measures only the run touching the body centre, not a separate arm", () => {
    // row: arm(2) gap body(4) gap
    const row = [1, 1, 0, 1, 1, 1, 1, 0];
    expect(spanAt(row, 8, 0, 4)).toBe(4);
  });
});
