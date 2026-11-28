/*
 * Draws the solver's field texture to the canvas at its native resolution
 * (render.frag), in the palette's colours.
 */
import { type Palette, rampStops } from "@/app/palette";
import { createProgram, drawFullscreen } from "@/gl/context";
import fullscreenSource from "@/gl/shaders/fullscreen.vert?raw";
import renderSource from "@/gl/shaders/render.frag?raw";

export interface View {
  gridWidth: number;
  gridHeight: number;
  // Travel top to bottom instead of left to right
  portrait: boolean;
  wallStart: number;
  wallEnd: number;
}

export interface Renderer {
  draw(field: WebGLTexture, view: View): void;
  dispose(): void;
}

export const createRenderer = (
  gl: WebGL2RenderingContext,
  colours: Palette
): Renderer => {
  const program = createProgram(gl, fullscreenSource, renderSource);
  const location = (name: string): WebGLUniformLocation | null =>
    gl.getUniformLocation(program, name);
  const canvas = location("u_canvas");
  const grid = location("u_grid");
  const portrait = location("u_portrait");
  const wall = location("u_wall");

  gl.useProgram(program);
  gl.uniform1i(location("u_field"), 0);
  gl.uniform3fv(location("u_source"), colours.source.flat());
  gl.uniform3fv(location("u_far"), colours.far.flat());
  gl.uniform1fv(location("u_stops"), rampStops);
  gl.uniform3fv(location("u_wallColor"), colours.wall);
  gl.uniform3fv(location("u_wallEdge"), colours.wallEdge);

  return {
    dispose(): void {
      gl.deleteProgram(program);
    },
    draw(field: WebGLTexture, view: View): void {
      const { drawingBufferHeight: height, drawingBufferWidth: width } = gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.uniform2f(canvas, width, height);
      gl.uniform2f(grid, view.gridWidth, view.gridHeight);
      gl.uniform1i(portrait, view.portrait ? 1 : 0);
      gl.uniform2f(wall, view.wallStart, view.wallEnd);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, field);
      drawFullscreen(gl);
    }
  };
};
