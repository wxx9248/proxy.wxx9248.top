/*
 * The live solver: the same leapfrog as src/physics/cpu-solver.ts, on the
 * GPU. The field lives in an RG32F texture (re, im); each half step renders
 * from one texture into the other. tests/browser/solver.test.ts checks it
 * against the CPU solver.
 */
import { createProgram, drawFullscreen } from "@/gl/context";
import type { LatticeParams } from "@/physics/params";
import type { Packet } from "@/physics/packet";
import fullscreenSource from "@/gl/shaders/fullscreen.vert?raw";
import launchSource from "@/gl/shaders/launch.frag?raw";
import stepSource from "@/gl/shaders/step.frag?raw";

export interface GpuSolver {
  // The current field: RG32F, width × height, re in .r and im in .g
  texture(): WebGLTexture;
  step(count: number): void;
  launch(packet: Packet): void;
  // Reads the field back to the CPU; for tests, as it stalls the GPU
  readField(): { re: Float32Array; im: Float32Array };
  dispose(): void;
}

interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
}

const channels = 4;

const createTarget = (
  gl: WebGL2RenderingContext,
  width: number,
  height: number
): Target => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0
  );
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { framebuffer, texture };
};

const uniforms = (
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: string[]
): Record<string, WebGLUniformLocation | null> =>
  Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, name)])
  );

export const createGpuSolver = (
  gl: WebGL2RenderingContext,
  params: LatticeParams
): GpuSolver => {
  const { height, width } = params;
  const targets = [
    createTarget(gl, width, height),
    createTarget(gl, width, height)
  ];
  // Index of the target holding the current field
  let current = 0;

  const stepProgram = createProgram(gl, fullscreenSource, stepSource);
  const step = uniforms(gl, stepProgram, [
    "u_field",
    "u_pass",
    "u_dt",
    "u_v0",
    "u_wall",
    "u_size",
    "u_edgeWidth",
    "u_edgeMinDamping"
  ]);
  gl.useProgram(stepProgram);
  gl.uniform1i(step.u_field, 0);
  gl.uniform1f(step.u_dt, params.dt);
  gl.uniform1f(step.u_v0, params.v0);
  gl.uniform2f(step.u_wall, params.wallStart, params.wallEnd);
  gl.uniform2i(step.u_size, width, height);
  gl.uniform1f(step.u_edgeWidth, params.edgeWidth);
  gl.uniform1f(step.u_edgeMinDamping, params.edgeMinDamping);

  const launchProgram = createProgram(gl, fullscreenSource, launchSource);
  const launch = uniforms(gl, launchProgram, [
    "u_field",
    "u_centre",
    "u_wavevector",
    "u_sigma"
  ]);
  gl.useProgram(launchProgram);
  gl.uniform1i(launch.u_field, 0);

  // Renders the current field through the bound program into the other target
  const pass = (): void => {
    const next = 1 - current;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[next].framebuffer);
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets[current].texture);
    drawFullscreen(gl);
    current = next;
  };

  return {
    dispose(): void {
      for (const { framebuffer, texture } of targets) {
        gl.deleteFramebuffer(framebuffer);
        gl.deleteTexture(texture);
      }
      gl.deleteProgram(stepProgram);
      gl.deleteProgram(launchProgram);
    },
    launch(packet: Packet): void {
      gl.useProgram(launchProgram);
      gl.uniform2f(launch.u_centre, packet.x, packet.y);
      gl.uniform2f(
        launch.u_wavevector,
        packet.k * Math.cos(packet.angle),
        packet.k * Math.sin(packet.angle)
      );
      gl.uniform1f(launch.u_sigma, packet.sigma);
      pass();
    },
    readField(): { re: Float32Array; im: Float32Array } {
      const pixels = new Float32Array(width * height * channels);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[current].framebuffer);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pixels);
      const re = new Float32Array(width * height);
      const im = new Float32Array(width * height);
      for (let index = 0; index < re.length; index += 1) {
        re[index] = pixels[index * channels];
        im[index] = pixels[index * channels + 1];
      }
      return { im, re };
    },
    step(count: number): void {
      gl.useProgram(stepProgram);
      for (let index = 0; index < count; index += 1) {
        gl.uniform1i(step.u_pass, 0);
        pass();
        gl.uniform1i(step.u_pass, 1);
        pass();
      }
    },
    texture(): WebGLTexture {
      return targets[current].texture;
    }
  };
};
