import { Point, Quadrilateral } from '@/types/image';

export function dist(a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function clampPointInsideImage(p: Point, w: number, h: number): Point {
  return {
    x: Math.max(0, Math.min(w, p.x)),
    y: Math.max(0, Math.min(h, p.y))
  };
}

export function getEdgeMidpoints(quad: Quadrilateral): Point[] {
  return [
    midpoint(quad[0], quad[1]),
    midpoint(quad[1], quad[2]),
    midpoint(quad[2], quad[3]),
    midpoint(quad[3], quad[0])
  ];
}

export function getQuadBounds(quad: Quadrilateral): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < 4; i++) {
    minX = Math.min(minX, quad[i].x);
    minY = Math.min(minY, quad[i].y);
    maxX = Math.max(maxX, quad[i].x);
    maxY = Math.max(maxY, quad[i].y);
  }
  return { minX, minY, maxX, maxY };
}

// Computes dimensions of the target rectangle after correction
export function getCorrectedRect(quad: Quadrilateral): { width: number; height: number } {
  const topLen = dist(quad[0], quad[1]);
  const bottomLen = dist(quad[3], quad[2]);
  const leftLen = dist(quad[0], quad[3]);
  const rightLen = dist(quad[1], quad[2]);
  return {
    width: (topLen + bottomLen) / 2,
    height: (leftLen + rightLen) / 2
  };
}

export function getEdgeUnitNormal(quad: Quadrilateral, edgeIdx: number): Point {
  const a = quad[edgeIdx];
  const b = quad[(edgeIdx + 1) % 4];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return { x: 0, y: 0 };
  return { x: -dy / len, y: dx / len };
}

export function isQuadrilateralSelfIntersecting(quad: Quadrilateral): boolean {
  function segIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
    const d1 = (c.x - d.x) * (a.y - d.y) - (c.y - d.y) * (a.x - d.x);
    const d2 = (c.x - d.x) * (b.y - d.y) - (c.y - d.y) * (b.x - d.x);
    const d3 = (a.x - b.x) * (c.y - b.y) - (a.y - b.y) * (c.x - b.x);
    const d4 = (a.x - b.x) * (d.y - b.y) - (a.y - b.y) * (d.x - b.x);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
      return true;
    }
    return false;
  }
  return segIntersect(quad[0], quad[1], quad[2], quad[3]) ||
         segIntersect(quad[0], quad[1], quad[3], quad[0]) ||
         segIntersect(quad[1], quad[2], quad[3], quad[0]);
}
