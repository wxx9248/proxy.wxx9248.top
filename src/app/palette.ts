/*
 * The colours the shaders and the still draw with, from @wxx9248/colors.
 * Brightness v in [0, 1] maps onto a ramp: the source side of the wall in
 * azure, the far side in yellow.
 */
import { type ColorRef, resolve } from "@wxx9248/colors";

export type Rgb = [r: number, g: number, b: number];

export interface Palette {
  background: Rgb;
  wall: Rgb;
  wallEdge: Rgb;
  source: Rgb[];
  far: Rgb[];
}

const channelMax = 255;
const hexDigits = 6;
const hexRadix = 16;
const redShift = 16;
const greenShift = 8;
const byteMask = 0xff;

const rgb = (token: ColorRef): Rgb => {
  const value = Number.parseInt(resolve(token).slice(1), hexRadix);
  return [
    ((value >> redShift) & byteMask) / channelMax,
    ((value >> greenShift) & byteMask) / channelMax,
    (value & byteMask) / channelMax
  ];
};

export const palette: Palette = {
  background: rgb("gray.900"),
  far: (["gray.900", "yellow.700", "yellow.200", "yellow.50"] as const).map(
    rgb
  ),
  source: (["gray.900", "azure.700", "azure.400", "azure.100"] as const).map(
    rgb
  ),
  wall: rgb("gray.800"),
  wallEdge: rgb("gray.700")
};

// Where each ramp colour sits on the brightness scale: 0, 0.35, 0.7, 1
const rampStep = 0.35;
export const rampStops = [0, rampStep, 2 * rampStep, 1] as const;

export const rampColor = (ramp: Rgb[], v: number): Rgb => {
  const clamped = Math.min(1, Math.max(0, v));
  let upper = 1;
  while (upper < rampStops.length - 1 && clamped > rampStops[upper]) {
    upper += 1;
  }
  const from = rampStops[upper - 1];
  const t = (clamped - from) / (rampStops[upper] - from);
  const [low, high] = [ramp[upper - 1], ramp[upper]];
  return [
    low[0] + (high[0] - low[0]) * t,
    low[1] + (high[1] - low[1]) * t,
    low[2] + (high[2] - low[2]) * t
  ];
};

export const toHex = (colour: Rgb): string =>
  `#${colour
    .map((channel) => Math.round(channel * channelMax))
    .reduce((value, byte) => value * (byteMask + 1) + byte, 0)
    .toString(hexRadix)
    .padStart(hexDigits, "0")}`;
