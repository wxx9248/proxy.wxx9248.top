/*
 * Wiring only: each module under src/ does one job; this file connects them.
 * Without WebGL2, with reduced motion, or after the GPU context is lost, the
 * page keeps showing the build-time still under the canvas.
 */
import { createContext, enableFloatTargets } from "@/gl/context";
import { launchFromPoint, layoutFor, screenToGrid } from "@/app/viewport";
import { createGpuSolver } from "@/gl/solver";
import { createRenderer } from "@/gl/renderer";
import { createScheduler } from "@/app/scheduler";
import { latticeParams } from "@/physics/params";
import { onRelease } from "@/app/input";
import { palette } from "@/app/palette";
import { startLoop } from "@/app/loop";

const resizeDelayMs = 150;
const root = document.documentElement;

// Runs the simulation on gl; returns a function that stops it
const run = (
  gl: WebGL2RenderingContext,
  canvas: HTMLCanvasElement
): (() => void) => {
  const layout = layoutFor(innerWidth, innerHeight, devicePixelRatio);
  canvas.width = layout.canvasWidth;
  canvas.height = layout.canvasHeight;
  const params = latticeParams(layout.gridWidth, layout.gridHeight);
  const solver = createGpuSolver(gl, params);
  const renderer = createRenderer(gl, palette);
  const scheduler = createScheduler(params, Math.random, (packet) => {
    solver.launch(packet);
  });
  const view = {
    gridHeight: params.height,
    gridWidth: params.width,
    portrait: layout.portrait,
    wallEnd: params.wallEnd,
    wallStart: params.wallStart
  };

  const loop = startLoop({
    onFrame: () => {
      renderer.draw(solver.texture(), view);
      root.classList.add("live");
    },
    onSteps: (count, seconds) => {
      scheduler.advance(seconds);
      solver.step(count);
    },
    stepsPerSecond: params.stepsPerSecond
  });
  const removeRelease = onRelease(canvas, (cssX, cssY) => {
    const { x, y } = screenToGrid(
      layout,
      cssX,
      cssY,
      canvas.clientWidth,
      canvas.clientHeight
    );
    solver.launch(launchFromPoint(params, x, y));
  });

  return () => {
    loop.stop();
    removeRelease();
    solver.dispose();
    renderer.dispose();
  };
};

const main = (): void => {
  root.classList.add("js");
  const canvas = document.querySelector<HTMLCanvasElement>("#field");
  if (
    canvas === null ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const gl = createContext(canvas);
  if (gl === null) {
    return;
  }

  let stop: (() => void) | null = run(gl, canvas);
  const restart = (): void => {
    stop?.();
    stop = run(gl, canvas);
  };

  let resizeTimer = 0;
  const scheduleRestart = (): void => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (stop !== null) {
        restart();
      }
    }, resizeDelayMs);
  };
  addEventListener("resize", scheduleRestart);
  addEventListener("orientationchange", scheduleRestart);

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stop?.();
    stop = null;
    root.classList.remove("live");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    // Without float targets again, the still stays
    if (enableFloatTargets(gl)) {
      stop = run(gl, canvas);
    }
  });
};

main();
