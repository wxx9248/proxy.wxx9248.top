/*
 * Every tunable value of the simulation. The scene is defined relative to the
 * grid (wavelength, wall position, timing); latticeParams derives the values
 * the solvers use. Units: ħ = m = 1, cell size 1. The x axis is always the
 * direction of travel; the renderer rotates the scene for portrait screens.
 */
import { arrivalTime } from "@/physics/packet";

export interface LatticeParams {
  // Grid size in cells; x is the travel axis
  width: number;
  height: number;
  dt: number;
  // Carrier wavenumber and Gaussian width of a default packet
  k0: number;
  sigma: number;
  // Barrier height and the columns [wallStart, wallEnd) it occupies
  v0: number;
  wallStart: number;
  wallEnd: number;
  // Absorbing band along every border, and its strongest damping per step
  edgeWidth: number;
  edgeMinDamping: number;
  // Where auto-launched packets start
  sourceX: number;
  stepsPerSecond: number;
  launchPeriodSeconds: number;
  // Fraction of the cross axis auto-launched packets start within
  crossBand: number;
  // Largest auto-launch angle off the travel axis, in radians
  maxAngle: number;
  // Largest relative change of an auto-launched packet's momentum
  momentumJitter: number;
}

// Cells along the long side of the screen
export const longCells = 512;

const wavelengthsPerWidth = 60;
const sigmaWavelengths = 2;
const timeStep = 0.25;
const wallPosition = 0.55;
const wallThickness = 3;
/*
 * Tuned with the CPU solver (tests/unit/physics/cpu-solver.test.ts) for about
 * 18 % transmission of a default packet (measured: 17.7 % at 0.37).
 */
const barrierHeight = 0.37;
const edgeCells = 16;
const edgeDamping = 0.94;
const secondsToWall = 4;
const launchPeriod = 6;
const crossBandFraction = 0.6;
const maxAngleDegrees = 10;
const degreesPerHalfTurn = 180;
const jitter = 0.04;

export const maxStableDt = (v0: number): number => 2 / (4 + v0);

export const latticeParams = (width: number, height: number): LatticeParams => {
  const wavelength = width / wavelengthsPerWidth;
  const sigma = sigmaWavelengths * wavelength;
  const wallStart = Math.round(wallPosition * width);
  const params: LatticeParams = {
    crossBand: crossBandFraction,
    dt: timeStep,
    edgeMinDamping: edgeDamping,
    edgeWidth: edgeCells,
    height,
    k0: (2 * Math.PI) / wavelength,
    launchPeriodSeconds: launchPeriod,
    maxAngle: (maxAngleDegrees * Math.PI) / degreesPerHalfTurn,
    momentumJitter: jitter,
    sigma,
    sourceX: edgeCells + 2 * sigma,
    stepsPerSecond: 0,
    v0: barrierHeight,
    wallEnd: wallStart + wallThickness,
    wallStart,
    width
  };
  params.stepsPerSecond = arrivalTime(params) / params.dt / secondsToWall;
  return params;
};
