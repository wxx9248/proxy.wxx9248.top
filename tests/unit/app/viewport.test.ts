import { describe, expect, it } from "vitest";
import { latticeParams, longCells } from "@/physics/params";
import { launchFromPoint, layoutFor, screenToGrid } from "@/app/viewport";

describe("layoutFor", () => {
  it("lays a landscape screen out along its width", () => {
    expect(layoutFor(1280, 720, 1)).toEqual({
      canvasHeight: 720,
      canvasWidth: 1280,
      gridHeight: 288,
      gridWidth: 512,
      portrait: false
    });
  });

  it("lays a portrait screen out along its height, at most 2× DPR", () => {
    expect(layoutFor(390, 844, 3)).toEqual({
      canvasHeight: 1688,
      canvasWidth: 780,
      gridHeight: 237,
      gridWidth: 512,
      portrait: true
    });
  });

  it("canvasSize caps the long side at 2560 device pixels", () => {
    const layout = layoutFor(3840, 2160, 3);
    expect([layout.canvasWidth, layout.canvasHeight]).toEqual([2560, 1440]);
  });

  it("keeps at least 64 cells across a very flat screen", () => {
    expect(layoutFor(2000, 100, 1).gridHeight).toBe(64);
  });
});

describe("screenToGrid", () => {
  it("maps landscape corners", () => {
    const layout = layoutFor(1280, 720, 1);
    expect(screenToGrid(layout, 0, 0, 1280, 720)).toEqual({ x: 0, y: 0 });
    expect(screenToGrid(layout, 1280, 720, 1280, 720)).toEqual({
      x: 512,
      y: 288
    });
    expect(screenToGrid(layout, 0, 720, 1280, 720)).toEqual({ x: 0, y: 288 });
  });

  it("maps portrait corners with travel from top to bottom", () => {
    const layout = layoutFor(390, 844, 1);
    expect(screenToGrid(layout, 0, 0, 390, 844)).toEqual({ x: 0, y: 0 });
    expect(screenToGrid(layout, 0, 844, 390, 844)).toEqual({ x: 512, y: 0 });
    expect(screenToGrid(layout, 390, 0, 390, 844)).toEqual({ x: 0, y: 237 });
  });
});

describe("launchFromPoint", () => {
  const params = latticeParams(longCells, 288);
  const margin = params.edgeWidth + 2 * params.sigma;

  it("launches toward the wall from the source side", () => {
    const packet = launchFromPoint(params, 100, 144);
    expect(packet).toEqual({
      angle: 0,
      k: params.k0,
      sigma: params.sigma,
      x: 100,
      y: 144
    });
  });

  it("launches back toward the wall from the far side", () => {
    const packet = launchFromPoint(params, 400, 144);
    expect(packet.angle).toBe(Math.PI);
    expect(packet.x).toBe(400);
  });

  it("launchFromPoint clamps a click on the wall to the far side", () => {
    const packet = launchFromPoint(params, params.wallStart + 1, 144);
    expect(packet.angle).toBe(Math.PI);
    expect(packet.x).toBe(params.wallEnd + 2 * params.sigma);
  });

  it("launchFromPoint clamps a click inside the edge band", () => {
    const packet = launchFromPoint(params, 5, 144);
    expect(packet.x).toBe(margin);
    expect(packet.angle).toBe(0);
  });

  it("launchFromPoint clamps a click at the very corner", () => {
    expect(launchFromPoint(params, 512, 288)).toMatchObject({
      x: 512 - margin,
      y: 288 - margin
    });
    expect(launchFromPoint(params, 0, 0)).toMatchObject({
      x: margin,
      y: margin
    });
  });

  it("clamps a source-side click short of the wall", () => {
    const packet = launchFromPoint(params, params.wallStart - 1, 144);
    expect(packet.x).toBe(params.wallStart - 2 * params.sigma);
  });

  it("centres the packet on a grid too short for the margins", () => {
    const flat = latticeParams(longCells, 64);
    expect(launchFromPoint(flat, 100, 0).y).toBe(32);
  });
});
