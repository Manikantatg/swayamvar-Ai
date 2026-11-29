import { describe, expect, it } from "vitest";
import { productImage, tryOnImage } from "./images";
import ivory from "../assets/garment-ivory.jpg.asset.json";
import sage from "../assets/garment-sage.jpg.asset.json";
import maroon from "../assets/garment-maroon.jpg.asset.json";
import navy from "../assets/garment-navy.jpg.asset.json";
import black from "../assets/garment-black.jpg.asset.json";
import mayurEditorial from "../assets/mayur-ivory-editorial.png.asset.json";
import mayurGarment from "../assets/mayur-ivory-garment.jpg.asset.json";

describe("shared garment pictures", () => {
  it("shows the supplied editorial jacket photo to shoppers", () => {
    expect(productImage("mayur-ivory-jacket")).toBe(mayurEditorial.url);
  });
  it("sends the supplied white-background jacket photo to AI", () => {
    expect(tryOnImage("mayur-ivory-jacket")).toBe(mayurGarment.url);
    expect(tryOnImage("mayur-ivory-jacket")).not.toBe(productImage("mayur-ivory-jacket"));
  });
  it.each([
    ["kurta-ivory", ivory.url],
    ["kurta-sage", sage.url],
    ["sherwani-maroon", maroon.url],
    ["sherwani-navy", navy.url],
    ["bandhgala-black", black.url],
  ])("shows and sends the same new garment picture for %s", (key, url) => {
    expect(productImage(key)).toBe(url);
    expect(tryOnImage(key)).toBe(url);
  });
});