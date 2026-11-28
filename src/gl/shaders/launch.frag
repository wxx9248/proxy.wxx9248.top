#version 300 es
// Adds a Gaussian wave packet to the field (the formula of packetValue in
// src/physics/packet.ts). The wave vector k·(cos θ, sin θ) comes from the CPU
// in double precision: a float32 cos/sin of the angle, multiplied by phases of
// tens of radians across the packet, would put the phase visibly off.
precision highp float;

uniform highp sampler2D u_field;
uniform vec2 u_centre;
uniform vec2 u_wavevector;
uniform float u_sigma;

out vec4 outColor;

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec2 offset = vec2(cell) - u_centre;
  float envelope = exp(-dot(offset, offset) / (4.0 * u_sigma * u_sigma));
  float phase = dot(offset, u_wavevector);
  vec2 field = texelFetch(u_field, cell, 0).rg;
  outColor = vec4(field + envelope * vec2(cos(phase), sin(phase)), 0.0, 1.0);
}
