#version 300 es
// Draws the field to the screen. Brightness v = |ψ|^0.64 keeps the faint
// transmitted packet visible; the (0.72 + 0.28·re/|ψ|) factor shows the crests.
// Colour comes from the source ramp before the wall and the far ramp past it.
// In portrait the scene is turned so packets travel from top to bottom.
precision highp float;
precision highp int;

uniform highp sampler2D u_field;
uniform vec2 u_canvas;
uniform vec2 u_grid;
uniform bool u_portrait;
uniform vec2 u_wall;
uniform vec3 u_source[4];
uniform vec3 u_far[4];
uniform float u_stops[4];
uniform vec3 u_wallColor;
uniform vec3 u_wallEdge;

out vec4 outColor;

const float bayer[16] = float[16](
  0.0, 8.0, 2.0, 10.0,
  12.0, 4.0, 14.0, 6.0,
  3.0, 11.0, 1.0, 9.0,
  15.0, 7.0, 13.0, 5.0
);

vec2 fetch(ivec2 cell) {
  ivec2 size = ivec2(u_grid);
  return texelFetch(u_field, clamp(cell, ivec2(0), size - 1), 0).rg;
}

// Bilinear by hand: linear filtering of float textures is optional on mobile
vec2 sampleField(vec2 position) {
  vec2 p = position - 0.5;
  vec2 base = floor(p);
  vec2 f = p - base;
  ivec2 cell = ivec2(base);
  vec2 top = mix(fetch(cell), fetch(cell + ivec2(1, 0)), f.x);
  vec2 bottom = mix(fetch(cell + ivec2(0, 1)), fetch(cell + ivec2(1, 1)), f.x);
  return mix(top, bottom, f.y);
}

vec3 ramp(vec3 colours[4], float v) {
  float t = clamp(v, 0.0, 1.0);
  for (int i = 1; i < 4; i++) {
    if (t <= u_stops[i] || i == 3) {
      float from = u_stops[i - 1];
      return mix(colours[i - 1], colours[i], (t - from) / (u_stops[i] - from));
    }
  }
  return colours[3];
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_canvas;
  // Grid position under this pixel, and the width of one pixel in cells
  vec2 grid;
  float pixel;
  if (u_portrait) {
    grid = vec2((1.0 - uv.y) * u_grid.x, uv.x * u_grid.y);
    pixel = u_grid.x / u_canvas.y;
  } else {
    grid = vec2(uv.x * u_grid.x, (1.0 - uv.y) * u_grid.y);
    pixel = u_grid.x / u_canvas.x;
  }

  vec3 colour;
  if (grid.x >= u_wall.x && grid.x < u_wall.y) {
    bool edge = grid.x - u_wall.x < pixel || u_wall.y - grid.x < pixel;
    colour = edge ? u_wallEdge : u_wallColor;
  } else {
    vec2 psi = sampleField(grid);
    float density = dot(psi, psi);
    float magnitude = sqrt(density);
    float v = pow(density, 0.32) * (0.72 + 0.28 * psi.x / max(magnitude, 1e-6));
    colour = grid.x < u_wall.y ? ramp(u_source, v) : ramp(u_far, v);
  }

  ivec2 d = ivec2(gl_FragCoord.xy) & 3;
  float dither = (bayer[d.y * 4 + d.x] / 16.0 - 0.5) / 255.0;
  outColor = vec4(colour + dither, 1.0);
}
