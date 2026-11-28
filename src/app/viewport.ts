/*
 * How the screen maps onto the grid. The grid's x axis is the direction of
 * travel and lies along the screen's long side: left to right in landscape,
 * top to bottom in portrait.
 */
import { type LatticeParams, longCells } from "@/physics/params";
import type { Packet } from "@/physics/packet";

export interface Layout {
  gridWidth: number;
  gridHeight: number;
  portrait: boolean;
  // Canvas backing store, in device pixels
  canvasWidth: number;
  canvasHeight: number;
}

export const maxCanvasLong = 2560;
export const maxDpr = 2;
const minShortCells = 64;

export const layoutFor = (
  cssWidth: number,
  cssHeight: number,
  dpr: number
): Layout => {
  const portrait = cssHeight > cssWidth;
  const long = Math.max(cssWidth, cssHeight);
  const short = Math.min(cssWidth, cssHeight);
  const pixelRatio = Math.min(dpr, maxDpr);
  const shrink = Math.min(1, maxCanvasLong / (long * pixelRatio));
  const scale = pixelRatio * shrink;
  return {
    canvasHeight: Math.round(cssHeight * scale),
    canvasWidth: Math.round(cssWidth * scale),
    gridHeight: Math.max(minShortCells, Math.round((longCells * short) / long)),
    gridWidth: longCells,
    portrait
  };
};

export const screenToGrid = (
  layout: Layout,
  cssX: number,
  cssY: number,
  cssWidth: number,
  cssHeight: number
): { x: number; y: number } =>
  layout.portrait
    ? {
        x: (cssY / cssHeight) * layout.gridWidth,
        y: (cssX / cssWidth) * layout.gridHeight
      }
    : {
        x: (cssX / cssWidth) * layout.gridWidth,
        y: (cssY / cssHeight) * layout.gridHeight
      };

// Clamps to [low, high], or the middle when the range is empty
const clamp = (value: number, low: number, high: number): number =>
  low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value));

/*
 * A packet released at a grid point, heading for the wall. It is kept two
 * widths clear of the wall and of the absorbing band, so it starts whole.
 */
export const launchFromPoint = (
  params: LatticeParams,
  gx: number,
  gy: number
): Packet => {
  const { edgeWidth, height, k0, sigma, wallEnd, wallStart, width } = params;
  const margin = edgeWidth + 2 * sigma;
  const sourceSide = gx < wallStart;
  const x = sourceSide
    ? clamp(gx, margin, wallStart - 2 * sigma)
    : clamp(gx, wallEnd + 2 * sigma, width - margin);
  return {
    angle: sourceSide ? 0 : Math.PI,
    k: k0,
    sigma,
    x,
    y: clamp(gy, margin, height - margin)
  };
};
