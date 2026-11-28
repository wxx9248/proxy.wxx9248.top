import { type GpuSolver, createGpuSolver } from "@/gl/solver";
import { type Renderer, type View, createRenderer } from "@/gl/renderer";
import { type Rgb, palette } from "@/app/palette";
import { arrivalTime, groupVelocity } from "@/physics/packet";
import { describe, expect, it } from "vitest";
import { latticeParams, longCells } from "@/physics/params";
import { createContext } from "@/gl/context";

const params = latticeParams(longCells, 288);
const defaultPacket = {
  angle: 0,
  k: params.k0,
  sigma: params.sigma,
  x: params.sourceX,
  y: params.height / 2
};

interface Scene {
  gl: WebGL2RenderingContext;
  solver: GpuSolver;
  renderer: Renderer;
  view: View;
}

const scene = (width: number, height: number, portrait: boolean): Scene => {
  const gl = createContext(new OffscreenCanvas(width, height));
  if (gl === null) {
    throw new Error("no WebGL2 with float render targets");
  }
  return {
    gl,
    renderer: createRenderer(gl, palette),
    solver: createGpuSolver(gl, params),
    view: {
      gridHeight: params.height,
      gridWidth: params.width,
      portrait,
      wallEnd: params.wallEnd,
      wallStart: params.wallStart
    }
  };
};

// Draws, then reads the pixel at (x, y) counted from the top-left, as 0–1
const draw = ({
  gl,
  renderer,
  solver,
  view
}: Scene): ((x: number, y: number) => Rgb) => {
  renderer.draw(solver.texture(), view);
  const { drawingBufferHeight: height, drawingBufferWidth: width } = gl;
  const pixels = new Uint8Array(width * height * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  return (x, y) => {
    const index = ((height - 1 - y) * width + x) * 4;
    return [
      pixels[index] / 255,
      pixels[index + 1] / 255,
      pixels[index + 2] / 255
    ];
  };
};

const luminance = ([r, g, b]: Rgb): number =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

const near = (actual: Rgb, expected: Rgb, tolerance: number): void => {
  actual.forEach((channel, index) =>
    expect(Math.abs(channel - expected[index])).toBeLessThanOrEqual(tolerance)
  );
};

describe("Renderer", { timeout: 120_000 }, () => {
  it("draws the background where the field is empty", () => {
    const pixel = draw(scene(512, 288, false));
    near(pixel(5, 5), palette.background, 2 / 255);
  });

  it("draws a source-side packet in the azure ramp", () => {
    const current = scene(512, 288, false);
    current.solver.launch(defaultPacket);
    const [r, g, b] = draw(current)(Math.round(params.sourceX), 144);
    expect(b).toBeGreaterThan(r);
    expect(luminance([r, g, b])).toBeGreaterThan(
      luminance(palette.background) + 0.3
    );
  });

  it("draws transmitted waves in the yellow ramp", () => {
    const current = scene(512, 288, false);
    current.solver.launch(defaultPacket);
    current.solver.step(
      Math.round(
        arrivalTime(params) / params.dt +
          (6 * params.sigma) / groupVelocity(params.k0) / params.dt
      )
    );
    const pixel = draw(current);
    let brightest: Rgb = [0, 0, 0];
    for (let y = 0; y < 288; y += 2) {
      for (let x = params.wallEnd + 4; x < 512; x += 2) {
        if (luminance(pixel(x, y)) > luminance(brightest)) {
          brightest = pixel(x, y);
        }
      }
    }
    expect(luminance(brightest)).toBeGreaterThan(
      luminance(palette.background) + 0.1
    );
    expect(brightest[0]).toBeGreaterThan(brightest[2]);
  });

  it("draws the wall", () => {
    const pixel = draw(scene(512, 288, false));
    near(pixel(params.wallStart + 1, 100), palette.wall, 2 / 255);
    near(pixel(params.wallStart, 100), palette.wallEdge, 2 / 255);
    near(pixel(params.wallEnd - 1, 100), palette.wallEdge, 2 / 255);
  });

  it("rotates the scene in portrait", () => {
    const pixel = draw(scene(288, 512, true));
    near(pixel(100, params.wallStart + 1), palette.wall, 2 / 255);
    near(pixel(100, params.wallStart - 20), palette.background, 2 / 255);
    near(pixel(params.wallStart + 1, 100), palette.background, 2 / 255);
  });

  it("draws a portrait packet travelling down from the top", () => {
    const current = scene(288, 512, true);
    current.solver.launch(defaultPacket);
    const [r, , b] = draw(current)(144, Math.round(params.sourceX));
    expect(b).toBeGreaterThan(r);
  });
});
