import { describe, expect, it } from "vitest";
import { contourPath } from "@/physics/contours";

const size = 32;

const field = (fn: (x: number, y: number) => number): Float32Array => {
  const values = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      values[y * size + x] = fn(x, y);
    }
  }
  return values;
};

const bump = (
  cx: number,
  cy: number,
  x: number,
  y: number,
  spread = 50
): number => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / spread);

const vertices = (path: string): [number, number][] =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/gu)].map(([, x, y]) => [
    Number(x),
    Number(y)
  ]);

describe("contourPath", () => {
  it("traces a radial bump as one closed ring", () => {
    const path = contourPath(
      field((x, y) => bump(15.5, 15.5, x, y)),
      size,
      size,
      0.5
    );
    expect(path.match(/M/gu)).toHaveLength(1);
    expect(path.endsWith("Z")).toBe(true);
    const radius = Math.sqrt(50 * Math.LN2);
    for (const [x, y] of vertices(path)) {
      expect(Math.abs(Math.hypot(x - 15.5, y - 15.5) - radius)).toBeLessThan(
        0.5
      );
    }
  });

  it("returns nothing for a flat field", () => {
    expect(
      contourPath(
        field(() => 0.2),
        size,
        size,
        0.5
      )
    ).toBe("");
  });

  it("traces two bumps as two rings", () => {
    const path = contourPath(
      // Narrow enough that the bumps stay apart at level 0.5
      field((x, y) => bump(8, 16, x, y, 20) + bump(24, 16, x, y, 20)),
      size,
      size,
      0.5
    );
    expect(path.match(/M/gu)).toHaveLength(2);
    expect(path.match(/Z/gu)).toHaveLength(2);
  });

  it("scales and rounds coordinates", () => {
    const path = contourPath(
      field((x, y) => bump(15.5, 15.5, x, y)),
      size,
      size,
      0.5,
      2
    );
    const numbers = vertices(path).flat();
    expect(numbers.length).toBeGreaterThan(0);
    expect(
      numbers.every((value) => Math.round(value * 10) === value * 10)
    ).toBe(true);
    expect(Math.max(...numbers)).toBeLessThanOrEqual(64);
  });

  it("simplifies within a tolerance", () => {
    const ring = field((x, y) => bump(15.5, 15.5, x, y));
    const full = contourPath(ring, size, size, 0.5);
    const simple = contourPath(ring, size, size, 0.5, 1, 0.2);
    expect(vertices(simple).length).toBeLessThan(vertices(full).length);
    const radius = Math.sqrt(50 * Math.LN2);
    for (const [x, y] of vertices(simple)) {
      expect(Math.abs(Math.hypot(x - 15.5, y - 15.5) - radius)).toBeLessThan(
        0.5
      );
    }
    expect(simple.endsWith("Z")).toBe(true);
  });
});
