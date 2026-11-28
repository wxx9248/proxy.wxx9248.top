/*
 * Auto-launch: a packet at the start, then one every launchPeriodSeconds,
 * each from the source edge with a little random offset, tilt and momentum.
 */
import type { LatticeParams } from "@/physics/params";
import type { Packet } from "@/physics/packet";

export interface Scheduler {
  advance(seconds: number): void;
}

// Uniform in [−1, 1)
const signed = (random: () => number): number => random() * 2 - 1;

export const createScheduler = (
  params: LatticeParams,
  random: () => number,
  launch: (packet: Packet) => void
): Scheduler => {
  // Seconds since the last launch; starts due, so the first advance launches
  let elapsed = params.launchPeriodSeconds;
  const next = (): Packet => ({
    angle: signed(random) * params.maxAngle,
    k: params.k0 * (1 + signed(random) * params.momentumJitter),
    sigma: params.sigma,
    x: params.sourceX,
    y: params.height / 2 + (random() - 0.5) * params.crossBand * params.height
  });
  return {
    advance(seconds: number): void {
      elapsed += seconds;
      while (elapsed >= params.launchPeriodSeconds) {
        elapsed -= params.launchPeriodSeconds;
        launch(next());
      }
    }
  };
};
