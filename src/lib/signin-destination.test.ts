import { describe, expect, it } from "vitest";
import { signInDestination } from "./signin-destination";

describe("sign-in destinations", () => {
  it("sends Google users to their shopper dashboard even with an admin role or return URL", () => {
    expect(signInDestination("google", "/admin", true)).toBe("/account");
    expect(signInDestination("google")).toBe("/account");
  });
  it("preserves staff email access", () => {
    expect(signInDestination("email", undefined, true)).toBe("/admin");
    expect(signInDestination("email", undefined, false)).toBe("/account");
  });
});