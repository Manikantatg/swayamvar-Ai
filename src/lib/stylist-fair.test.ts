import { describe, expect, it } from "vitest";
import { SKIN_TONES, shuffled } from "./stylist";

describe("stylist fairness", () => {
  it("offers five skin tones", () => {
    expect([...SKIN_TONES]).toEqual(["Fair", "Wheatish", "Medium", "Dusky", "Deep"]);
  });
  it("shuffle keeps every item exactly once", () => {
    expect(shuffled([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it("shuffle changes order", () => {
    expect(shuffled([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
  });
});
