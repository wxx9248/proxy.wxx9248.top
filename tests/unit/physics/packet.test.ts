import { describe, expect, it } from "vitest";
import { groupVelocity, packetValue } from "@/physics/packet";

const packet = { angle: 0, k: 0.8, sigma: 10, x: 50, y: 40 };

describe("packetValue", () => {
  it("is 1 + 0i at the centre", () => {
    const [re, im] = packetValue(packet, 50, 40);
    expect(re).toBeCloseTo(1, 9);
    expect(im).toBeCloseTo(0, 9);
  });

  it("falls to exp(−1) at a distance of 2σ", () => {
    const [re, im] = packetValue(packet, 50, 60);
    expect(Math.hypot(re, im)).toBeCloseTo(Math.exp(-1), 6);
  });

  it("winds its phase along the direction of travel", () => {
    const [re, im] = packetValue({ ...packet, angle: Math.PI / 2 }, 50, 41);
    expect(Math.atan2(im, re)).toBeCloseTo(0.8, 6);
  });
});

describe("groupVelocity", () => {
  it("follows the lattice dispersion 1 − cos k", () => {
    expect(groupVelocity(0.736)).toBeCloseTo(Math.sin(0.736), 9);
  });
});
