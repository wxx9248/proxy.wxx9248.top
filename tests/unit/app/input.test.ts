import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/app/input";

describe("createRateLimiter", () => {
  it("allows four per second", () => {
    const allow = createRateLimiter(4);
    expect([0, 1, 2, 3].map(allow)).toEqual([true, true, true, true]);
    expect(allow(4)).toBe(false);
    expect(allow(1001)).toBe(true);
  });

  it("does not count rejected calls", () => {
    const allow = createRateLimiter(1);
    expect(allow(0)).toBe(true);
    expect(allow(500)).toBe(false);
    expect(allow(1000)).toBe(true);
  });
});
