import { type GpuSolver, createGpuSolver } from "@/gl/solver";
import { describe, expect, it } from "vitest";
import { latticeParams, longCells } from "@/physics/params";
import { CpuSolver } from "@/physics/cpu-solver";
import type { Packet } from "@/physics/packet";
import { createContext } from "@/gl/context";

const params = latticeParams(longCells, 288);
const defaultPacket: Packet = {
  angle: 0,
  k: params.k0,
  sigma: params.sigma,
  x: params.sourceX,
  y: params.height / 2
};

const gpuSolver = (): GpuSolver => {
  const gl = createContext(new OffscreenCanvas(1, 1));
  if (gl === null) {
    throw new Error("no WebGL2 with float render targets");
  }
  return createGpuSolver(gl, params);
};

const maxDifference = (a: Float32Array, b: Float32Array): number =>
  a.reduce((max, value, index) => Math.max(max, Math.abs(value - b[index])), 0);

const compare = (packet: Packet, steps: number): number => {
  const gpu = gpuSolver();
  const cpu = new CpuSolver(params);
  gpu.launch(packet);
  cpu.launch(packet);
  gpu.step(steps);
  cpu.step(steps);
  const { im, re } = gpu.readField();
  gpu.dispose();
  return Math.max(maxDifference(re, cpu.re), maxDifference(im, cpu.im));
};

describe("GpuSolver", { timeout: 120_000 }, () => {
  it("creates a context with float render targets", () => {
    expect(createContext(new OffscreenCanvas(1, 1))).not.toBeNull();
  });

  it("matches the CPU solver after 300 steps", () => {
    expect(compare(defaultPacket, 300)).toBeLessThan(1e-3);
  });

  it("matches the CPU solver across the wall and edges", () => {
    const packet = { ...defaultPacket, angle: 0.15, y: params.height * 0.25 };
    expect(compare(packet, 1500)).toBeLessThan(1e-3);
  });

  it("superposes launches", () => {
    const once = gpuSolver();
    once.launch(defaultPacket);
    const single = once.readField();
    const twice = gpuSolver();
    twice.launch(defaultPacket);
    twice.launch(defaultPacket);
    const double = twice.readField();
    expect(
      maxDifference(
        double.re,
        single.re.map((value) => 2 * value)
      )
    ).toBeLessThan(1e-6);
    expect(
      maxDifference(
        double.im,
        single.im.map((value) => 2 * value)
      )
    ).toBeLessThan(1e-6);
  });
});
