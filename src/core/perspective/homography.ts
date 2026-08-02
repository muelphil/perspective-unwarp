import { Point, Quadrilateral } from '@/types/image';

export type HomographyMatrix = [
  number, number, number,
  number, number, number,
  number, number, number
];

/**
 * Compute a 3x3 homography matrix mapping 4 source points to 4 destination points.
 *
 * Uses the Direct Linear Transform (DLT) approach:
 * For each correspondence (sx_i, sy_i) → (dx_i, dy_i):
 *   dx_i = (h00*sx + h01*sy + h02) / (h20*sx + h21*sy + 1)
 *   dy_i = (h10*sx + h11*sy + h12) / (h20*sx + h21*sy + 1)
 *
 * Fixing h22 = 1, this yields 8 linear equations in 8 unknowns,
 * solved via Gaussian elimination with partial pivoting.
 */
export function computeHomography(src: Quadrilateral, dst: Point[]): HomographyMatrix {
  const M: number[][] = [];
  const b: number[] = [];
  const srcPts = src as Point[];

  for (let i = 0; i < 4; i++) {
    const sx = srcPts[i].x, sy = srcPts[i].y;
    const dx = dst[i].x, dy = dst[i].y;

    // dx * (h20*sx + h21*sy + 1) = h00*sx + h01*sy + h02
    M.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);

    // dy * (h20*sx + h21*sy + 1) = h10*sx + h11*sy + h12
    M.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const sol = solveLinearSystem(M, b);
  if (!sol) return [1, 0, 0, 0, 1, 0, 0, 0, 1];

  const [h00, h01, h02, h10, h11, h12, h20, h21] = sol;

  return [h00, h01, h02, h10, h11, h12, h20, h21, 1];
}

/**
 * Apply homography matrix H to point p.
 */
export function applyHomography(H: HomographyMatrix, p: Point): Point {
  const x = p.x, y = p.y;
  const w = H[6] * x + H[7] * y + H[8];
  return {
    x: (H[0] * x + H[1] * y + H[2]) / w,
    y: (H[3] * x + H[4] * y + H[5]) / w
  };
}

/**
 * Invert a 3x3 homography matrix using cofactors and adjugate.
 */
export function invertHomography(H: HomographyMatrix): HomographyMatrix {
  const [a, b, c, d, e, f, g, h, i] = H;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const inv = 1 / det;
  return [
    (e * i - f * h) * inv, (c * h - b * i) * inv, (b * f - c * e) * inv,
    (f * g - d * i) * inv, (a * i - c * g) * inv, (c * d - a * f) * inv,
    (d * h - e * g) * inv, (b * g - a * h) * inv, (a * e - b * d) * inv
  ];
}

/**
 * Solve an n×n linear system M*x = b using Gaussian elimination with partial pivoting.
 * Returns null if the matrix is singular.
 */
function solveLinearSystem(M: number[][], b: number[]): number[] | null {
  const n = M.length;
  const aug = M.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let maxVal = Math.abs(aug[col][col]);
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > maxVal) {
        maxVal = Math.abs(aug[row][col]);
        maxRow = row;
      }
    }

    if (maxVal < 1e-12) return null;

    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];

    for (let row = col + 1; row < n; row++) {
      const factor = aug[row][col] / aug[col][col];
      for (let j = col; j <= n; j++) {
        aug[row][j] -= factor * aug[col][j];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = aug[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= aug[i][j] * x[j];
    }
    x[i] = sum / aug[i][i];
  }

  return x;
}
