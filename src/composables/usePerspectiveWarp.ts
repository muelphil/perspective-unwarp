import {
  originalImage, editingImage, imageInfo, previewCanvas, adjustedCanvas,
  quad, editingWidth, editingHeight, setQuadToBounds,
  uncroppedCanvas, cropMode, warpOffsetX, warpOffsetY, warpContentWidth, warpContentHeight
} from '@/stores/useAppState';
import { computeHomography } from '@/core/perspective/homography';
import { warpImageOptimized, type WarpResult } from '@/core/perspective/warp';
import { getCorrectedRect, makeQuadConvex } from '@/core/perspective/geometry';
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

  // Ensure quad is convex — homography cannot correctly map concave shapes
  const convOrigQuad = makeQuadConvex(origQuad);

  const rect = getCorrectedRect(convOrigQuad);
  const dstW = rect.width;
  const dstH = rect.height;

  const dstPts = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH }
  ];

  if (progressCallback) progressCallback(20);

  const H = computeHomography(convOrigQuad, dstPts);

  if (progressCallback) progressCallback(30);

  const result = warpImageOptimized(originalImage, H, convOrigQuad, dstW, dstH);

  if (progressCallback) progressCallback(90);

  previewCanvas.value = result.canvas;

  return result;
}

export function cropPreview(resetAspect = true): void {
  if (!uncroppedCanvas.value) return;

  const uncropped = uncroppedCanvas.value;
  const ox = warpOffsetX.value;
  const oy = warpOffsetY.value;
  const cw = warpContentWidth.value;
  const ch = warpContentHeight.value;

  if (cropMode.value === 'selection' && cw > 0 && ch > 0) {
    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(uncropped, Math.round(ox), Math.round(oy), cw, ch, 0, 0, cw, ch);
    previewCanvas.value = out;
  } else {
    previewCanvas.value = uncropped;
  }

  if (resetAspect) {
    adjustedCanvas.value = null;
  }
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
    const baseName = imageInfo.value?.fileName
      ? imageInfo.value.fileName.replace(/\.[^.]+$/, '')
      : 'perspective-corrected';
    const filename = `${baseName}-unwarped.${ext}`;
    const url = URL.createObjectURL(blob);

    // On touch devices, a.click() on transient <a> elements can be silently blocked
    // by iOS Safari and some Android browsers. Use a more robust approach:
    // create anchor, dispatch click in a trusted event context.
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    if (isTouchDevice) {
      // Convert blob to base64 data URL for maximum mobile compatibility
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
        }, 100);
      };
      reader.readAsDataURL(blob);
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  } catch {
    // Silently fail
  }
}
