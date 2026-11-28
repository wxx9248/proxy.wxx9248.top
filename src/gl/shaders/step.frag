#version 300 es
// Half of one leapfrog step of the Schrödinger equation (see
// src/physics/cpu-solver.ts, which this mirrors). The field texture holds
// re in .r and im in .g.
//   pass 0: re += dt · Ĥ(im)
//   pass 1: im −= dt · Ĥ(re), then both are damped near the borders
// with Ĥf = −½∇²f + V·f and the field taken as zero outside the grid.
precision highp float;
precision highp int;

uniform highp sampler2D u_field;
uniform int u_pass;
uniform float u_dt;
uniform float u_v0;
uniform vec2 u_wall;
uniform ivec2 u_size;
uniform float u_edgeWidth;
uniform float u_edgeMinDamping;

out vec4 outColor;

vec2 fetch(ivec2 cell) {
  if (cell.x < 0 || cell.y < 0 || cell.x >= u_size.x || cell.y >= u_size.y) {
    return vec2(0.0);
  }
  return texelFetch(u_field, cell, 0).rg;
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec2 here = fetch(cell);
  vec2 laplacian = fetch(cell + ivec2(-1, 0)) + fetch(cell + ivec2(1, 0))
    + fetch(cell + ivec2(0, -1)) + fetch(cell + ivec2(0, 1)) - 4.0 * here;
  float x = float(cell.x);
  float potential = (x >= u_wall.x && x < u_wall.y) ? u_v0 : 0.0;

  if (u_pass == 0) {
    float re = here.x + u_dt * (potential * here.y - laplacian.y / 2.0);
    outColor = vec4(re, here.y, 0.0, 1.0);
    return;
  }

  float im = here.y - u_dt * (potential * here.x - laplacian.x / 2.0);
  float distance = float(min(min(cell.x, u_size.x - 1 - cell.x), min(cell.y, u_size.y - 1 - cell.y)));
  float depth = max(0.0, 1.0 - distance / u_edgeWidth);
  float damping = 1.0 - (1.0 - u_edgeMinDamping) * depth * depth;
  outColor = vec4(here.x * damping, im * damping, 0.0, 1.0);
}
