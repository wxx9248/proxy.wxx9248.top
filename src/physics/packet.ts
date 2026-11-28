/*
 * Gaussian wave packets and how fast they travel on the lattice. The packet
 * formula is mirrored in src/gl/shaders/launch.frag.
 */
import type { LatticeParams } from "@/physics/params";

export interface Packet {
  // Centre, in cells
  x: number;
  y: number;
  // Direction of travel, radians from +x
  angle: number;
  // Carrier wavenumber and Gaussian width
  k: number;
  sigma: number;
}

export const packetValue = (
  packet: Packet,
  x: number,
  y: number
): [re: number, im: number] => {
  const dx = x - packet.x;
  const dy = y - packet.y;
  const envelope = Math.exp(-(dx * dx + dy * dy) / (4 * packet.sigma ** 2));
  const phase =
    packet.k * (dx * Math.cos(packet.angle) + dy * Math.sin(packet.angle));
  return [envelope * Math.cos(phase), envelope * Math.sin(phase)];
};

// The lattice's dispersion along one axis is E(k) = 1 − cos k, so dE/dk = sin k
export const groupVelocity = (k: number): number => Math.sin(k);

// Time units for a default packet to go from the source to the wall
export const arrivalTime = (params: LatticeParams): number =>
  (params.wallStart - params.sourceX) / groupVelocity(params.k0);
