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

/**
 * Compute new corner positions for parallel edge movement, where:
 * - The edge shifts by `perpDist` along its outward unit normal.
 * - Each corner slides along its adjacent edge line so that the adjacent
 *   edges change in length only, not in direction.
 *
 * Returns [newPosOfCornerI, newPosOfCornerJ].
 */
export function slideEdgeCorners(
  quad: Quadrilateral,
  edgeIdx: number,
  perpDist: number
): [Point, Point] {
  const i = edgeIdx;
  const j = (edgeIdx + 1) % 4;
  const ip = (edgeIdx + 3) % 4; // predecessor of i
  const jp = (edgeIdx + 2) % 4; // successor of j

  // Edge direction and outward normal
  const eDx = quad[j].x - quad[i].x;
  const eDy = quad[j].y - quad[i].y;
  const eLen = Math.sqrt(eDx * eDx + eDy * eDy);
  if (eLen < 1e-6) return [quad[i], quad[j]];
  const eNx = -eDy / eLen;
  const eNy = eDx / eLen;

  // For corner i: slide along adjacent edge (ip → i) direction
  // dir_adj_i points from ip to i
  const adj1Dx = quad[i].x - quad[ip].x;
  const adj1Dy = quad[i].y - quad[ip].y;

  // We need to shift corner i by (eNx, eNy) * perpDist and then find how far
  // along adj1D direction to slide to stay on the line from ip through i.
  // The displacement is: perpDist * n + t_i * d1
  // where d1 = normalize(ip→i). The corner must stay on the ray from ip.
  // So: new_i = quad[i] + perpDist*n + t_i*d1
  // And it must satisfy: (new_i - quad[ip]) × d1 = 0 (collinear with d1)
  // Since quad[i] - quad[ip] = d1 * |adj1|, and we add perpDist*n + t_i*d1:
  // (d1*|adj1| + perpDist*n + t_i*d1) × d1 = perpDist * (n × d1) = 0
  // n × d1 = -(eDy/|e|)*(adj1Dx/|adj1|) + (eDx/|e|)*(adj1Dy/|adj1|) / (|e|*|adj1|)
  // This is the sin of the angle between the edge and adjacent edge.
  // Actually, we want the component of the normal shift along the direction
  // perpendicular to d1, which must be cancelled by sliding along d1.
  // But sliding along d1 doesn't have a perpendicular component!
  //
  // So the correct approach: project the shift onto the line.
  // The shift from the normal displacement is perpDist * n.
  // The component of this shift perpendicular to d1 must be zero for the
  // corner to stay on the line. Since n is perpendicular to the edge, and
  // d1 is along the adjacent edge, they're not necessarily aligned.
  //
  // The CORRECT math: to keep corner i on the line through (ip) in direction d1,
  // we compute: new_i = quad[ip] + (quad[i] + shift) projected onto d1
  // proj = dot(quad[i] + shift, d1) / dot(d1, d1) * d1 + quad[ip]?
  // Actually: new_i - quad[ip] must be parallel to d1 = quad[i] - quad[ip].
  // new_i = quad[ip] + k * d1, for some k.
  // quad[i] + perpDist*n = quad[ip] + k*d1
  // k = dot(quad[i] - quad[ip] + perpDist*n, d1) / |d1|^2
  //   = (|d1|^2 + perpDist * dot(n, d1)) / |d1|^2

  function projectedPoint(origin: Point, dir: Point, targetPoint: Point, shift: Point): Point {
    const dLen2 = dir.x * dir.x + dir.y * dir.y;
    if (dLen2 < 1e-12) return targetPoint;
    const t = (dir.x * (targetPoint.x + shift.x - origin.x) + dir.y * (targetPoint.y + shift.y - origin.y)) / dLen2;
    return {
      x: origin.x + t * dir.x,
      y: origin.y + t * dir.y
    };
  }

  const shift = { x: eNx * perpDist, y: eNy * perpDist };

  // Degenerate guard: if adjacent edge is nearly zero length, fall back to
  // simple normal displacement (avoid division-by-near-zero in projection)
  const minAdjLen = 1;
  const adj1Len = Math.sqrt(adj1Dx * adj1Dx + adj1Dy * adj1Dy);
  const adj2Dx = quad[j].x - quad[jp].x;
  const adj2Dy = quad[j].y - quad[jp].y;
  const adj2Len = Math.sqrt(adj2Dx * adj2Dx + adj2Dy * adj2Dy);

  const newCornerI = adj1Len < minAdjLen
    ? { x: quad[i].x + shift.x, y: quad[i].y + shift.y }
    : projectedPoint(quad[ip], { x: adj1Dx, y: adj1Dy }, quad[i], shift);

  const newCornerJ = adj2Len < minAdjLen
    ? { x: quad[j].x + shift.x, y: quad[j].y + shift.y }
    : projectedPoint(quad[jp], { x: adj2Dx, y: adj2Dy }, quad[j], shift);

  return [newCornerI, newCornerJ];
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

/**
 * Check if a quadrilateral is concave (has one reflex angle > 180°).
 * Uses cross products of consecutive edge vectors. For a convex quad,
 * all cross products have the same sign. If signs differ, a corner is reflex.
 * Returns the index of the reflex corner if concave, -1 if convex.
 */
export function findReflexCorner(quad: Quadrilateral): number {
  // Cross product of edges at each vertex
  // Edge from (i-1)→i and i→(i+1), cross product of the two direction vectors
  const signs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const prev = (i + 3) % 4;
    const next = (i + 1) % 4;
    const e1x = quad[i].x - quad[prev].x;
    const e1y = quad[i].y - quad[prev].y;
    const e2x = quad[next].x - quad[i].x;
    const e2y = quad[next].y - quad[i].y;
    const cross = e1x * e2y - e1y * e2x;
    signs.push(cross > 0 ? 1 : cross < 0 ? -1 : 0);
  }

  // If any zero, treat as convex (near-flat angle)
  const hasPositive = signs.some(s => s > 0);
  const hasNegative = signs.some(s => s < 0);
  if (!hasPositive || !hasNegative) return -1; // convex or near-convex

  // Find the reflex corner (the one with opposite sign)
  const majority = signs.filter(s => s > 0).length >= 2 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    if (signs[i] !== 0 && signs[i] !== majority) return i;
  }
  return -1;
}

/**
 * Project the reflex corner of a concave quad onto the line formed by its
 * two non-neighbor corners, making the quad convex.
 * Returns a new Quadrilateral with the reflex corner projected.
 */
export function makeQuadConvex(quad: Quadrilateral): Quadrilateral {
  const reflexIdx = findReflexCorner(quad);
  if (reflexIdx === -1) return quad;

  // The reflex corner is at reflexIdx. Its two neighbors are at (reflexIdx-1) and (reflexIdx+1).
  // The diagonal that passes through the reflex corner connects the two non-adjacent vertices:
  // (reflexIdx + 2) % 4. The reflex corner should be projected onto the segment from
  // (reflexIdx+3)%4 to (reflexIdx+1)%4 — but actually, we project it onto the line connecting
  // the two corners that are NOT the reflex corner or its neighbors.
  //
  // Actually, the reflex corner has two neighbors. The diagonal of the quad that the reflex
  // corner should lie on is the segment between the two non-reflex corners that aren't neighbors.
  // But that's the same as the segment from (reflexIdx+2)%4.
  //
  // Simpler: project the reflex corner onto the line segment connecting its two non-adjacent
  // corner in the quad, which is the diagonal opposite to the reflex corner.
  // The two vertices that are not neighbors of the reflex corner are:
  // (reflexIdx + 2) % 4 — but that's only one vertex! The opposite vertex.
  //
  // Correct approach: The reflex corner's two neighbors are at (reflexIdx+3)%4 and (reflexIdx+1)%4.
  // The line connecting the two vertices across from the reflex corner (not neighbors) doesn't make
  // sense because there's only one opposite vertex.
  //
  // Actually the correct projection: move the reflex corner to lie on the line segment
  // connecting the two neighbors (reflexIdx+3)%4 → (reflexIdx+1)%4. This is the chord
  // that, when the reflex corner lies on it, makes the quad convex (degenerate, but valid).

  const aIdx = (reflexIdx + 3) % 4;
  const bIdx = (reflexIdx + 1) % 4;
  const a = quad[aIdx];
  const b = quad[bIdx];
  const p = quad[reflexIdx];

  // Project p onto segment a→b
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dLen2 = dx * dx + dy * dy;

  let t: number;
  if (dLen2 < 1e-12) {
    // Both neighbors are at the same point — can't fix convexity
    return [...quad];
  } else {
    t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / dLen2;
    // Clamp to segment
    t = Math.max(0, Math.min(1, t));
  }

  const result = [...quad] as Quadrilateral;
  result[reflexIdx] = { x: a.x + t * dx, y: a.y + t * dy };
  return result;
}
