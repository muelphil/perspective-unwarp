import { Point, Quadrilateral } from '@/types/image';

export interface WarpResult {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** X offset from canvas edge to the start of the corrected rectangle (bleed margin) */
  offsetX: number;
  /** Y offset from canvas edge to the start of the corrected rectangle (bleed margin) */
  offsetY: number;
  /** Width of the corrected rectangle (excluding bleed) */
  contentWidth: number;
  /** Height of the corrected rectangle (excluding bleed) */
  contentHeight: number;
}

/**
 * Warps an image using perspective transformation.
 * Uses inverse mapping: for each output pixel, compute the corresponding
 * source coordinate via the inverse homography, then sample with bilinear interpolation.
 *
 * The output canvas is sized to contain the ENTIRE warped image - never cropped.
 * Source image corners that map outside the corrected rectangle are included.
 */
export function warpImage(
  image: HTMLImageElement,
  H: number[],
  quad: Quadrilateral,
  dstWidth: number,
  dstHeight: number
): WarpResult {
  const srcW = image.naturalWidth;
  const srcH = image.naturalHeight;

  // Map ALL source points through the homography to find the output extent.
  // Source image corners may map outside the corrected rectangle [0, dstW) x [0, dstH).
  const srcCorners: Point[] = [
    { x: 0, y: 0 },
    { x: srcW, y: 0 },
    { x: srcW, y: srcH },
    { x: 0, y: srcH }
  ];

  const allPoints: Point[] = [...srcCorners, ...quad];

  let dstMinX = Infinity, dstMinY = Infinity;
  let dstMaxX = -Infinity, dstMaxY = -Infinity;

  for (const p of allPoints) {
    const tp = applyHomographyPoint(H, p);
    dstMinX = Math.min(dstMinX, tp.x);
    dstMinY = Math.min(dstMinY, tp.y);
    dstMaxX = Math.max(dstMaxX, tp.x);
    dstMaxY = Math.max(dstMaxY, tp.y);
  }

  // Include the corrected rectangle bounds
  dstMinX = Math.min(dstMinX, 0);
  dstMinY = Math.min(dstMinY, 0);
  dstMaxX = Math.max(dstMaxX, dstWidth);
  dstMaxY = Math.max(dstMaxY, dstHeight);

  // Canvas dimensions with margin for interpolation
  const margin = 2;
  const canvasW = Math.ceil(dstMaxX - dstMinX) + margin * 2;
  const canvasH = Math.ceil(dstMaxY - dstMinY) + margin * 2;
  const offsetX = -dstMinX + margin;
  const offsetY = -dstMinY + margin;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot get 2D context');

  const imageData = ctx.createImageData(canvasW, canvasH);
  const outData = imageData.data;

  // Load source pixel data
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(image, 0, 0);
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;

  // Inverse homography: destination → source
  const IH = invertHomography(H);

  // For each output pixel, compute source coordinates and sample
  for (let dy = 0; dy < canvasH; dy++) {
    const rowBase = dy * canvasW * 4;
    const dpy = dy - offsetY;
    for (let dx = 0; dx < canvasW; dx++) {
      const dpx = dx - offsetX;
      const sp = applyHomographyPoint(IH, { x: dpx, y: dpy });

      const [r, g, b, a] = bilinearSample(srcData, srcW, srcH, sp.x, sp.y);

      const idx = rowBase + dx * 4;
      outData[idx] = r;
      outData[idx + 1] = g;
      outData[idx + 2] = b;
      outData[idx + 3] = a;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return { canvas, width: canvasW, height: canvasH, offsetX, offsetY, contentWidth: dstWidth, contentHeight: dstHeight };
}

/**
 * Apply homography matrix H to point p.
 * H is a 3x3 matrix stored as [h00..h22] in row-major order.
 * Result: x' = (h00*x + h01*y + h02) / (h20*x + h21*y + h22)
 */
function applyHomographyPoint(H: number[], p: Point): Point {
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
function invertHomography(H: number[]): number[] {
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
 * Bilinear interpolation on a 4-channel image buffer.
 * Clamps to image bounds; returns opaque [r,g,b,a] tuple.
 * Out-of-bounds pixels return fully transparent [0,0,0,0].
 */
function bilinearSample(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number
): [number, number, number, number] {
  if (x < -1 || x >= w + 1 || y < -1 || y >= h + 1) return [0, 0, 0, 0];

  const x0 = Math.max(0, Math.min(w - 2, Math.floor(x)));
  const y0 = Math.max(0, Math.min(h - 2, Math.floor(y)));
  const xf = x - x0;
  const yf = y - y0;
  const x1 = x0 + 1;
  const y1 = y0 + 1;

  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;

  return [
    lerp(lerp(data[i00], data[i10], xf), lerp(data[i01], data[i11], xf), yf),
    lerp(lerp(data[i00 + 1], data[i10 + 1], xf), lerp(data[i01 + 1], data[i11 + 1], xf), yf),
    lerp(lerp(data[i00 + 2], data[i10 + 2], xf), lerp(data[i01 + 2], data[i11 + 2], xf), yf),
    lerp(lerp(data[i00 + 3], data[i10 + 3], xf), lerp(data[i01 + 3], data[i11 + 3], xf), yf)
  ];
}

function lerp(a: number, b: number, t: number): number {
  return a + t * (b - a);
}

/**
 * Alias: primary public warp function.
 * Called by components for both preview and export.
 */
export const warpImageOptimized = warpImage;
