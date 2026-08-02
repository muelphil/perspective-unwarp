import {
  originalImage, editingImage, imageInfo, previewCanvas, adjustedCanvas,
  quad, editingWidth, editingHeight, setQuadToBounds
} from '@/stores/useAppState';
import { computeHomography } from '@/core/perspective/homography';
import { warpImageOptimized, type WarpResult } from '@/core/perspective/warp';
import { getCorrectedRect } from '@/core/perspective/geometry';
import { canvasToBlob } from '@/core/image/imageUtils';
import type { Quadrilateral } from '@/types/image';

export async function perspectiveWarp(progressCallback?: (pct: number) => void): Promise<WarpResult | null> {
  if (!originalImage || !editingImage.value) return null;

  if (progressCallback) progressCallback(0);

  await new Promise(r => setTimeout(r, 50));

  const editQuad = quad as Quadrilateral;
  const editW = editingWidth.value;
  const editH = editingHeight.value;

  const origW = originalImage.naturalWidth;
  const origH = originalImage.naturalHeight;
  const scaleX = origW / editW;
  const scaleY = origH / editH;

  const origQuad: Quadrilateral = [
    { x: editQuad[0].x * scaleX, y: editQuad[0].y * scaleY },
    { x: editQuad[1].x * scaleX, y: editQuad[1].y * scaleY },
    { x: editQuad[2].x * scaleX, y: editQuad[2].y * scaleY },
    { x: editQuad[3].x * scaleX, y: editQuad[3].y * scaleY }
  ];

  if (progressCallback) progressCallback(10);

  const rect = getCorrectedRect(origQuad);
  const dstW = rect.width;
  const dstH = rect.height;

  const dstPts = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH }
  ];

  if (progressCallback) progressCallback(20);

  const H = computeHomography(origQuad, dstPts);

  if (progressCallback) progressCallback(30);

  const result = warpImageOptimized(originalImage, H, origQuad, dstW, dstH);

  if (progressCallback) progressCallback(90);

  previewCanvas.value = result.canvas;

  return result;
}

export async function downloadResult(format: 'png' | 'jpeg'): Promise<void> {
  const canvas = adjustedCanvas.value || previewCanvas.value;
  if (!canvas) return;

  try {
    // For JPEG, fill transparent areas with white before encoding
    let exportCanvas = canvas;
    if (format === 'jpeg') {
      exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height;
      const ctx = exportCanvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(canvas, 0, 0);
    }

    const blob = await canvasToBlob(exportCanvas, format);
    const ext = format === 'png' ? 'png' : 'jpg';
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `perspective-corrected.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch {
    // Silently fail
  }
}
