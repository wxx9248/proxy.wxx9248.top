/*
 * The still: one default packet, run on the CPU until it has split at the
 * wall, traced as contour lines of its brightness. Computed once per build.
 */
import { arrivalTime, groupVelocity } from "@/physics/packet";
import { latticeParams, longCells } from "@/physics/params";
import { palette, rampColor, toHex } from "@/app/palette";
import { CpuSolver } from "@/physics/cpu-solver";
import { contourPath } from "@/physics/contours";

export interface Still {
  width: number;
  height: number;
  wallStart: number;
  wallEnd: number;
  layers: { d: string; color: string }[];
}

const stillHeight = 288;
// How far past the wall the transmitted packet has gone, in packet widths
const sigmasPastWall = 3;
// Brightness is |ψ|^0.64 = (|ψ|²)^0.32, as in the live renderer
const brightnessExponent = 0.32;
// Six evenly spaced brightness levels: 0.15, 0.3, … 0.9
const levelCount = 6;
const levelStep = 0.15;
const levels = Array.from(
  { length: levelCount },
  (_, index) => (index + 1) * levelStep
);
/*
 * Vertices this close (in cells) to a straight line are dropped, to keep the
 * inlined SVG small; at 512 cells across a screen it is under a pixel or two.
 */
const tolerance = 0.25;

let cached: Still | null = null;

const compute = (): Still => {
  const params = latticeParams(longCells, stillHeight);
  const { dt, height, k0, sigma, wallEnd, wallStart, width } = params;
  const solver = new CpuSolver(params);
  solver.launch({ angle: 0, k: k0, sigma, x: params.sourceX, y: height / 2 });
  solver.step(
    Math.round(
      arrivalTime(params) / dt +
        (sigmasPastWall * sigma) / groupVelocity(k0) / dt
    ) - 1
  );
  /*
   * The leapfrog keeps im half a step from re, so re² + im² ripples at half a
   * wavelength; re² + im·im_previous is the density the scheme conserves.
   */
  const previous = Float32Array.from(solver.im);
  solver.step();

  const source = new Float32Array(width * height);
  const far = new Float32Array(width * height);
  for (let index = 0; index < source.length; index += 1) {
    const density = solver.re[index] ** 2 + solver.im[index] * previous[index];
    const brightness = Math.max(0, density) ** brightnessExponent;
    (index % width < wallEnd ? source : far)[index] = brightness;
  }

  const layers = [
    { field: source, ramp: palette.source },
    { field: far, ramp: palette.far }
  ].flatMap(({ field, ramp }) =>
    levels.map((level) => ({
      color: toHex(rampColor(ramp, level)),
      d: contourPath(field, width, height, level, 1, tolerance)
    }))
  );
  return {
    height,
    layers: layers.filter(({ d }) => d !== ""),
    wallEnd,
    wallStart,
    width
  };
};

export const computeStill = (): Still => {
  cached ??= compute();
  return cached;
};
