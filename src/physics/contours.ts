/*
 * Marching squares: the iso-line field = level as SVG path data. Each grid
 * cell contributes up to two segments whose ends lie on the cell's edges;
 * segments sharing an edge crossing are joined into polylines, and lines that
 * come back to their start are closed with Z. With a tolerance, vertices
 * closer than that to the line through their neighbours are dropped
 * (Ramer–Douglas–Peucker).
 */

type Point = [x: number, y: number];

interface Segment {
  ends: [number, number];
  used: boolean;
}

// Corner bits of a cell: top-left, top-right, bottom-right, bottom-left
const topLeft = 1;
const topRight = 2;
const bottomRight = 4;
const bottomLeft = 8;

// Cell edges, as indexes into the four edge ids of a cell
const top = 0;
const right = 1;
const bottom = 2;
const left = 3;

const saddleA = topLeft | bottomRight;
const saddleB = topRight | bottomLeft;

// Edge pairs for each corner case; the saddles are resolved separately
const cases: [number, number][][] = [
  [],
  [[left, top]],
  [[top, right]],
  [[left, right]],
  [[right, bottom]],
  [],
  [[top, bottom]],
  [[left, bottom]],
  [[bottom, left]],
  [[top, bottom]],
  [],
  [[right, bottom]],
  [[left, right]],
  [[top, right]],
  [[left, top]],
  []
];

const saddle = (inside: number, centreInside: boolean): [number, number][] => {
  // Joining the corners that are inside cuts off the two that are outside
  const cutsTopLeft = (inside === saddleB) === centreInside;
  return cutsTopLeft
    ? [
        [left, top],
        [right, bottom]
      ]
    : [
        [top, right],
        [bottom, left]
      ];
};

// Distance from p to the line through a and b
const offLine = ([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number => {
  const length = Math.hypot(bx - ax, by - ay);
  if (length === 0) {
    return Math.hypot(px - ax, py - ay);
  }
  return Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
};

const simplify = (line: Point[], tolerance: number): Point[] => {
  if (tolerance <= 0 || line.length < 3) {
    return line;
  }
  const last = line.length - 1;
  let farthest = 0;
  let distance = 0;
  for (let index = 1; index < last; index += 1) {
    const d = offLine(line[index], line[0], line[last]);
    if (d > distance) {
      distance = d;
      farthest = index;
    }
  }
  if (distance <= tolerance) {
    return [line[0], line[last]];
  }
  return [
    ...simplify(line.slice(0, farthest + 1), tolerance).slice(0, -1),
    ...simplify(line.slice(farthest), tolerance)
  ];
};

// A closed line is split at its farthest point so both halves keep their shape
const simplifyClosed = (line: Point[], tolerance: number): Point[] => {
  if (tolerance <= 0 || line.length < 4) {
    return line;
  }
  const [start] = line;
  const farthest = line.reduce(
    (best, point, index) =>
      Math.hypot(point[0] - start[0], point[1] - start[1]) >
      Math.hypot(line[best][0] - start[0], line[best][1] - start[1])
        ? index
        : best,
    0
  );
  const first = simplify(line.slice(0, farthest + 1), tolerance);
  const second = simplify([...line.slice(farthest), start], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
};

const decimals = 10;
const format = (value: number): string =>
  String(Math.round(value * decimals) / decimals);

const pathData = (
  lines: Point[][],
  closed: boolean[],
  scale: number,
  tolerance: number
): string =>
  lines
    .map((line, index) => {
      const words: string[] = [];
      let previous = "";
      const kept = closed[index]
        ? simplifyClosed(line, tolerance)
        : simplify(line, tolerance);
      for (const [x, y] of kept) {
        const word = `${format(x * scale)} ${format(y * scale)}`;
        if (word !== previous) {
          words.push(word);
          previous = word;
        }
      }
      return `M${words.join("L")}${closed[index] ? "Z" : ""}`;
    })
    .join("");

export const contourPath = (
  field: Float32Array,
  width: number,
  height: number,
  level: number,
  scale = 1,
  tolerance = 0
): string => {
  const points = new Map<number, Point>();
  const segments: Segment[] = [];
  const byEdge = new Map<number, number[]>();

  // Horizontal edge (x, y)–(x + 1, y) is 2·i, vertical (x, y)–(x, y + 1) is 2·i + 1
  const crossing = (id: number): void => {
    if (points.has(id)) {
      return;
    }
    const corner = Math.floor(id / 2);
    const x = corner % width;
    const y = Math.floor(corner / width);
    const other = id % 2 === 0 ? corner + 1 : corner + width;
    const t = (level - field[corner]) / (field[other] - field[corner]);
    points.set(id, id % 2 === 0 ? [x + t, y] : [x, y + t]);
  };

  for (let y = 0; y < height - 1; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const index = y * width + x;
      const corners = [
        field[index],
        field[index + 1],
        field[index + width + 1],
        field[index + width]
      ];
      const inside = corners.reduce(
        (bits, value, bit) => (value >= level ? bits | (1 << bit) : bits),
        0
      );
      const centreInside =
        corners.reduce((sum, value) => sum + value, 0) / 4 >= level;
      const pairs =
        inside === saddleA || inside === saddleB
          ? saddle(inside, centreInside)
          : cases[inside];
      const edges = [
        2 * index,
        2 * (index + 1) + 1,
        2 * (index + width),
        2 * index + 1
      ];
      for (const [from, to] of pairs) {
        const ends: [number, number] = [edges[from], edges[to]];
        ends.forEach(crossing);
        const id = segments.push({ ends, used: false }) - 1;
        for (const end of ends) {
          byEdge.set(end, [...(byEdge.get(end) ?? []), id]);
        }
      }
    }
  }

  const lines: Point[][] = [];
  const closed: boolean[] = [];
  const trace = (start: number, startEdge: number): void => {
    const line: Point[] = [points.get(startEdge) as Point];
    let segment = start;
    let edge = startEdge;
    while (segment >= 0) {
      segments[segment].used = true;
      const [a, b] = segments[segment].ends;
      edge = a === edge ? b : a;
      line.push(points.get(edge) as Point);
      segment =
        (byEdge.get(edge) ?? []).find((next) => !segments[next].used) ?? -1;
    }
    const isClosed = edge === startEdge && line.length > 2;
    lines.push(isClosed ? line.slice(0, -1) : line);
    closed.push(isClosed);
  };

  // Open lines start at the grid border, where an edge has one segment
  for (const [edge, ids] of byEdge) {
    if (ids.length === 1 && !segments[ids[0]].used) {
      trace(ids[0], edge);
    }
  }
  segments.forEach((segment, id) => {
    if (!segment.used) {
      trace(id, segment.ends[0]);
    }
  });

  return pathData(lines, closed, scale, tolerance);
};
