import { arrivalTime, groupVelocity } from "@/physics/packet";
import { describe, expect, it } from "vitest";
import { latticeParams, longCells, maxStableDt } from "@/physics/params";
import { CpuSolver } from "@/physics/cpu-solver";

const params = latticeParams(longCells, 288);
const defaultPacket = {
  angle: 0,
  k: params.k0,
  sigma: params.sigma,
  x: params.sourceX,
  y: params.height / 2
};

const centroidX = (solver: CpuSolver): number => {
  let mass = 0;
  let moment = 0;
  for (let y = 0; y < params.height; y += 1) {
    for (let x = 0; x < params.width; x += 1) {
      const index = y * params.width + x;
      const p = solver.re[index] ** 2 + solver.im[index] ** 2;
      mass += p;
      moment += p * x;
    }
  }
  return moment / mass;
};

// Deterministic, so the superposition test is reproducible
const seeded = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return state / 2 ** 32;
  };
};

describe("CpuSolver", { timeout: 60_000 }, () => {
  it("conserves probability without absorbing edges", () => {
    const solver = new CpuSolver(params, { absorbing: false });
    solver.launch(defaultPacket);
    const before = solver.probability();
    solver.step(1000);
    expect(Math.abs(solver.probability() / before - 1)).toBeLessThan(0.005);
  });

  it("transmits 15–22 % of a default packet", () => {
    const solver = new CpuSolver(params);
    solver.launch(defaultPacket);
    const steps =
      arrivalTime(params) / params.dt +
      (6 * params.sigma) / groupVelocity(params.k0) / params.dt;
    solver.step(Math.round(steps));
    const transmitted =
      solver.probability(params.wallEnd) / solver.probability();
    expect(transmitted).toBeGreaterThanOrEqual(0.15);
    expect(transmitted).toBeLessThanOrEqual(0.22);
  });

  it("moves at the group velocity", () => {
    const free = { ...params, v0: 0 };
    const solver = new CpuSolver(free);
    solver.launch(defaultPacket);
    solver.step(200);
    const from = centroidX(solver);
    solver.step(600);
    const speed = (centroidX(solver) - from) / (600 * params.dt);
    expect(speed / groupVelocity(params.k0)).toBeCloseTo(1, 1);
    expect(Math.abs(speed / groupVelocity(params.k0) - 1)).toBeLessThan(0.03);
  });

  it("rejects an unstable dt", () => {
    expect(
      () => new CpuSolver({ ...params, dt: maxStableDt(params.v0) })
    ).toThrow(RangeError);
  });

  it("stays finite with many packets superposed", () => {
    const random = seeded(7);
    const solver = new CpuSolver(params);
    for (let count = 0; count < 8; count += 1) {
      solver.launch({
        ...defaultPacket,
        angle: (random() - 0.5) * 0.4,
        x: params.sourceX + random() * (params.wallStart - 3 * params.sigma),
        y: params.height * (0.25 + random() * 0.5)
      });
    }
    solver.step(2000);
    expect(solver.re.every(Number.isFinite)).toBe(true);
    expect(solver.im.every(Number.isFinite)).toBe(true);
  });
});
