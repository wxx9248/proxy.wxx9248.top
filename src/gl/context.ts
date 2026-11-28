/*
 * WebGL2 setup shared by the solver and the renderer. The solver renders
 * into float textures, which needs EXT_color_buffer_float; without it (or
 * without WebGL2) the page keeps showing the still.
 */

const attributes: WebGLContextAttributes = {
  alpha: true,
  antialias: false,
  depth: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false
};

/*
 * Float render targets. A lost context drops its extensions, so this runs
 * again after the context is restored.
 */
export const enableFloatTargets = (gl: WebGL2RenderingContext): boolean =>
  gl.getExtension("EXT_color_buffer_float") !== null;

export const createContext = (
  canvas: HTMLCanvasElement | OffscreenCanvas
): WebGL2RenderingContext | null => {
  const gl = canvas.getContext(
    "webgl2",
    attributes
  ) as WebGL2RenderingContext | null;
  return gl !== null && enableFloatTargets(gl) ? gl : null;
};

const compile = (
  gl: WebGL2RenderingContext,
  type: GLenum,
  source: string
): WebGLShader => {
  const shader = gl.createShader(type);
  if (shader === null) {
    throw new Error("Could not create a shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader did not compile: ${log}`);
  }
  return shader;
};

export const createProgram = (
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string
): WebGLProgram => {
  const program = gl.createProgram();
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program did not link: ${log}`);
  }
  return program;
};

// One triangle that covers the viewport; fullscreen.vert derives it from gl_VertexID
export const drawFullscreen = (gl: WebGL2RenderingContext): void => {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
