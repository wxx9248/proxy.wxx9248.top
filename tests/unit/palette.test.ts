import { describe, expect, it } from "vitest";
import { palette, rampColor, toHex } from "@/app/palette";
import { resolve } from "@wxx9248/colors";

describe("palette", () => {
  it("takes its colours from @wxx9248/colors", () => {
    expect(toHex(palette.source[2])).toBe(resolve("azure.400"));
    expect(toHex(palette.background)).toBe(resolve("gray.900"));
    expect(toHex(palette.wall)).toBe(resolve("gray.800"));
    expect(toHex(palette.wallEdge)).toBe(resolve("gray.700"));
  });

  it("ends the far-side ramp at yellow.50", () => {
    expect(toHex(rampColor(palette.far, 1))).toBe(resolve("yellow.50"));
  });

  it("clamps below the ramp to its first colour", () => {
    expect(rampColor(palette.source, -1)).toEqual(palette.source[0]);
  });

  it("interpolates between stops", () => {
    const middle = rampColor(palette.source, 0.175);
    for (let channel = 0; channel < 3; channel += 1) {
      expect(middle[channel]).toBeCloseTo(
        (palette.source[0][channel] + palette.source[1][channel]) / 2,
        6
      );
    }
  });

  it("writes hex", () => {
    expect(toHex([1, 1, 1])).toBe("#ffffff");
    expect(toHex([0, 0.5, 1])).toBe("#0080ff");
  });
});
