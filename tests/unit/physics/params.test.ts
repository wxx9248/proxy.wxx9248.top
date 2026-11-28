import { describe, expect, it } from "vitest";
import { latticeParams, longCells, maxStableDt } from "@/physics/params";
import { arrivalTime } from "@/physics/packet";

describe("latticeParams", () => {
  const params = latticeParams(longCells, 288);

  it("sets the wavelength to a sixtieth of the long side", () => {
    expect(params.k0).toBeCloseTo((2 * Math.PI) / (512 / 60), 6);
    expect(params.sigma).toBeCloseTo(2 * (512 / 60), 6);
  });

  it("puts a three-cell wall at 55 % of the width", () => {
    expect(params.wallStart).toBe(282);
    expect(params.wallEnd - params.wallStart).toBe(3);
  });

  it("uses a stable time step", () => {
    expect(params.dt).toBe(0.25);
    expect(params.dt).toBeLessThan(maxStableDt(params.v0));
  });

  it("reaches the wall in four seconds", () => {
    const arrivalSteps = arrivalTime(params) / params.dt;
    expect((params.stepsPerSecond * 4) / arrivalSteps).toBeCloseTo(1, 2);
  });

  it("launches every six seconds within the stated jitter", () => {
    expect(params.launchPeriodSeconds).toBe(6);
    expect(params.crossBand).toBe(0.6);
    expect(params.maxAngle).toBeCloseTo((10 * Math.PI) / 180, 9);
    expect(params.momentumJitter).toBe(0.04);
    expect(params.sourceX).toBeCloseTo(params.edgeWidth + 2 * params.sigma, 9);
  });
});

describe("maxStableDt", () => {
  it("is 2 / (4 + v0)", () => {
    expect(maxStableDt(0)).toBe(0.5);
    expect(maxStableDt(1)).toBeCloseTo(0.4, 9);
  });
});
