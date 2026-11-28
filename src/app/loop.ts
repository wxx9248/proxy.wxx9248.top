/*
 * The frame loop. The simulation runs a fixed number of steps per second,
 * whatever the display's refresh rate; after a stall (or a hidden tab) it
 * catches up at most a quarter of a second.
 */

const maxCatchUpSeconds = 0.25;
const millisecondsPerSecond = 1000;
// Absorbs rounding, so 1/60 s at 300 steps per second is 5 steps, not 4
const epsilon = 1e-9;

export interface Stepper {
  // Whole steps due for this much more time
  advance(seconds: number): number;
}

export const createStepper = (stepsPerSecond: number): Stepper => {
  let owed = 0;
  return {
    advance(seconds: number): number {
      owed += Math.min(seconds, maxCatchUpSeconds) * stepsPerSecond;
      const steps = Math.floor(owed + epsilon);
      owed = Math.max(0, owed - steps);
      return steps;
    }
  };
};

export interface LoopOptions {
  stepsPerSecond: number;
  onSteps: (count: number, seconds: number) => void;
  onFrame: () => void;
}

export const startLoop = ({
  onFrame,
  onSteps,
  stepsPerSecond
}: LoopOptions): { stop(): void } => {
  const stepper = createStepper(stepsPerSecond);
  let frame = 0;
  let last: number | null = null;

  const tick = (now: number): void => {
    const seconds =
      last === null
        ? 0
        : Math.min(maxCatchUpSeconds, (now - last) / millisecondsPerSecond);
    last = now;
    onSteps(stepper.advance(seconds), seconds);
    onFrame();
    frame = requestAnimationFrame(tick);
  };

  // Hidden time is not simulated: the clock restarts when the page is shown
  const visibility = (): void => {
    cancelAnimationFrame(frame);
    if (document.visibilityState === "visible") {
      last = null;
      frame = requestAnimationFrame(tick);
    }
  };

  document.addEventListener("visibilitychange", visibility);
  frame = requestAnimationFrame(tick);
  return {
    stop(): void {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
    }
  };
};
