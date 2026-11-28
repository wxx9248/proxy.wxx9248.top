import { describe, expect, it } from "vitest";
import { latticeParams, longCells } from "@/physics/params";
import type { Packet } from "@/physics/packet";
import { createScheduler } from "@/app/scheduler";

const params = latticeParams(longCells, 288);

const record = (
  random: () => number
): { packets: Packet[]; advance: (s: number) => void } => {
  const packets: Packet[] = [];
  const { advance } = createScheduler(params, random, (packet) => {
    packets.push(packet);
  });
  return { advance, packets };
};

describe("createScheduler", () => {
  it("launches once at the start, then every six seconds", () => {
    const { advance, packets } = record(() => 0.5);
    advance(0);
    expect(packets).toHaveLength(1);
    advance(5.9);
    expect(packets).toHaveLength(1);
    advance(0.2);
    expect(packets).toHaveLength(2);
    advance(12);
    expect(packets).toHaveLength(4);
  });

  it("starts packets at the source, centred when random is 0.5", () => {
    const { advance, packets } = record(() => 0.5);
    advance(0);
    expect(packets[0]).toEqual({
      angle: 0,
      k: params.k0,
      sigma: params.sigma,
      x: params.sourceX,
      y: params.height / 2
    });
  });

  it("keeps the jitter within its bounds", () => {
    for (const value of [0, 0.999_999]) {
      const { advance, packets } = record(() => value);
      advance(0);
      const [packet] = packets;
      expect(Math.abs(packet.y - params.height / 2)).toBeLessThanOrEqual(
        (params.crossBand * params.height) / 2
      );
      expect(Math.abs(packet.angle)).toBeLessThanOrEqual(params.maxAngle);
      expect(Math.abs(packet.k / params.k0 - 1)).toBeLessThanOrEqual(
        params.momentumJitter + 1e-12
      );
      expect(Math.abs(packet.angle)).toBeGreaterThan(params.maxAngle * 0.99);
    }
  });
});
