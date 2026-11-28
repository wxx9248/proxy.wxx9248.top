/*
 * The reference solver: the time-dependent Schrödinger equation on the grid,
 * by Visscher's staggered leapfrog (ψ = re + i·im, re and im updated in
 * turn). The GPU solver (src/gl/solver.ts) runs the same scheme; tests compare
 * the two, and the build uses this one for the still. Float32Array keeps the
 * rounding close to the GPU's.
 */
import { type LatticeParams, maxStableDt } from "@/physics/params";
import { type Packet, packetValue } from "@/physics/packet";

export interface CpuSolverOptions {
  // Damp the field near the borders so nothing reflects off them
  absorbing?: boolean;
}

// Per-cell damping factors: 1 inside, falling to edgeMinDamping at the border
const dampingField = (params: LatticeParams): Float32Array => {
  const { edgeMinDamping, edgeWidth, height, width } = params;
  const damping = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.min(x, width - 1 - x, y, height - 1 - y);
      const depth = Math.max(0, 1 - distance / edgeWidth);
      damping[y * width + x] = 1 - (1 - edgeMinDamping) * depth ** 2;
    }
  }
  return damping;
};

const potentialField = (params: LatticeParams): Float32Array => {
  const { height, v0, wallEnd, wallStart, width } = params;
  const potential = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    potential.fill(v0, y * width + wallStart, y * width + wallEnd);
  }
  return potential;
};

export class CpuSolver {
  readonly re: Float32Array;
  readonly im: Float32Array;
  readonly #params: LatticeParams;
  readonly #potential: Float32Array;
  readonly #damping: Float32Array | null;

  constructor(params: LatticeParams, options: CpuSolverOptions = {}) {
    if (params.dt >= maxStableDt(params.v0)) {
      throw new RangeError(
        `dt ${params.dt} is not below the stability limit ${maxStableDt(params.v0)}`
      );
    }
    this.#params = params;
    this.re = new Float32Array(params.width * params.height);
    this.im = new Float32Array(params.width * params.height);
    this.#potential = potentialField(params);
    this.#damping = (options.absorbing ?? true) ? dampingField(params) : null;
  }

  step(count = 1): void {
    for (let index = 0; index < count; index += 1) {
      this.#halfStep(this.re, this.im, this.#params.dt);
      this.#halfStep(this.im, this.re, -this.#params.dt);
      this.#damp();
    }
  }

  launch(packet: Packet): void {
    const { height, width } = this.#params;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const [re, im] = packetValue(packet, x, y);
        this.re[y * width + x] += re;
        this.im[y * width + x] += im;
      }
    }
  }

  // Σ |ψ|² over the columns [fromX, toX)
  probability(fromX = 0, toX = this.#params.width): number {
    const { height, width } = this.#params;
    let total = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = fromX; x < toX; x += 1) {
        const index = y * width + x;
        total += this.re[index] ** 2 + this.im[index] ** 2;
      }
    }
    return total;
  }

  // Adds factor · Ĥ(source) to target, with Ĥf = −½∇²f + V·f and zero outside
  #halfStep(target: Float32Array, source: Float32Array, factor: number): void {
    const { height, width } = this.#params;
    const potential = this.#potential;
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      for (let x = 0; x < width; x += 1) {
        const index = row + x;
        const centre = source[index];
        const left = x > 0 ? source[index - 1] : 0;
        const right = x < width - 1 ? source[index + 1] : 0;
        const up = y > 0 ? source[index - width] : 0;
        const down = y < height - 1 ? source[index + width] : 0;
        const laplacian = left + right + up + down - 4 * centre;
        target[index] += factor * (potential[index] * centre - laplacian / 2);
      }
    }
  }

  #damp(): void {
    const damping = this.#damping;
    if (damping === null) {
      return;
    }
    for (let index = 0; index < damping.length; index += 1) {
      this.re[index] *= damping[index];
      this.im[index] *= damping[index];
    }
  }
}
