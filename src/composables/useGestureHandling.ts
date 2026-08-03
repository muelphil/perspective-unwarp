import {
  transform, quad, magnifier, _pan, viewport,
  triggerStateChange
} from '@/stores/useAppState';
import { appConfig } from '@/config/appConfig';
import {
  clampPointInsideImage,
  getEdgeUnitNormal,
  isQuadrilateralSelfIntersecting,
  slideEdgeCorners
} from '@/core/perspective/geometry';

interface Point { x: number; y: number; }

export interface GestureOptions {
  /** Image width in pixels (used for baseScale and clampPan) */
  imageWidth: () => number;
  /** Image height in pixels (used for clampPan) */
  imageHeight: () => number;
  /** Bottom padding offset for available-height calculation (e.g. UI chrome at bottom) */
  bottomOffset?: number;
  /** Enable quad corner/edge manipulation. Disabled for preview-only views. */
  quadMode?: boolean;
}

/**
 * Initialize pointer + wheel handling on a container element.
 * Reads viewport from the shared `viewport` object (set by the respective component's render loop).
 * Mutates the shared `transform` object (`{zoom, panX, panY}`).
 * Calls `triggerStateChange()` after every mutation so the rAF render loop knows to repaint.
 *
 * Returns a cleanup function that removes all listeners.
 */
export function initGestureHandlers(canvasEl: HTMLElement, opts: GestureOptions): () => void {
  const { imageWidth, imageHeight, bottomOffset = 0 } = opts;
  const enableQuad = opts.quadMode !== false; // default: enabled

  let pointers: Array<{ id: number; x: number; y: number }> = [];
  let interaction: 'none' | 'pan' | 'pinch' | 'corner' | 'edge' = 'none';
  let activeCornerIdx = -1;
  let activeEdgeIdx = -1;
  let lastPinchDist = 0;
  let prevCornerX = 0;
  let prevCornerY = 0;

  function screenToImage(sx: number, sy: number): Point {
    const vp = viewport;
    const scale = vp.s;
    if (!scale || imageWidth() === 0) return { x: 0, y: 0 };
    return {
      x: (sx - vp.x) / scale,
      y: (sy - vp.y) / scale
    };
  }

  function imageToScreen(ix: number, iy: number): Point {
    const vp = viewport;
    return {
      x: ix * vp.s + vp.x,
      y: iy * vp.s + vp.y
    };
  }

  function checkHandleAt(sx: number, sy: number): { type: 'corner' | 'edge'; idx: number } | null {
    const cornerHitR = 22;
    const edgeHitR = 18;

    for (let i = 0; i < 4; i++) {
      const sp = imageToScreen(quad[i].x, quad[i].y);
      const dx = sx - sp.x;
      const dy = sy - sp.y;
      if (dx * dx + dy * dy < cornerHitR * cornerHitR) {
        return { type: 'corner', idx: i };
      }
    }

    for (let i = 0; i < 4; i++) {
      const a = quad[i];
      const b = quad[(i + 1) % 4];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const sp = imageToScreen(mx, my);
      const dx = sx - sp.x;
      const dy = sy - sp.y;
      if (dx * dx + dy * dy < edgeHitR * edgeHitR) {
        return { type: 'edge', idx: i };
      }
    }

    return null;
  }

  // Self-contained layout: compute baseScale, baseX, baseY from known dimensions.
  // Does NOT depend on stale viewport — these values are determined solely by
  // image size, container size, and the padding convention shared with the render functions.
  function getLayout() {
    const cw = canvasEl.clientWidth || window.innerWidth;
    const ch = canvasEl.clientHeight || window.innerHeight;
    const iw = imageWidth();
    const ih = imageHeight();
    const pad = 24;
    const availW = cw - pad * 2;
    const availH = ch - pad * 2 - bottomOffset;
    const baseScale = iw && ih ? Math.min(availW / iw, availH / ih, 1) : 1;
    const scale = baseScale * transform.zoom;
    const imgW = iw * scale;
    const imgH = ih * scale;
    const baseX = (cw - iw * baseScale) / 2;
    const baseY = (ch - ih * baseScale) / 2;
    return { cw, ch, iw, ih, baseScale, scale, imgW, imgH, baseX, baseY };
  }

  function clampPan() {
    const { imgW, imgH, baseX, baseY, cw, ch } = getLayout();

    // When image fits on screen, no pan needed.
    // When zoomed in, clamp so image can't go fully off-screen:
    //   maxPan = -baseX  → image left edge at screen edge 0 (shows left of image)
    //   minPan = cw - baseX - imgW  → image right edge at screen edge cw (shows right of image)
    // Since imgW > cw, minPan < maxPan always.
    if (imgW > cw) {
      const maxPanX = -baseX;
      const minPanX = cw - baseX - imgW;
      transform.panX = Math.max(minPanX, Math.min(maxPanX, transform.panX));
    } else {
      transform.panX = 0;
    }

    if (imgH > ch) {
      const maxPanY = -baseY;
      const minPanY = ch - baseY - imgH;
      transform.panY = Math.max(minPanY, Math.min(maxPanY, transform.panY));
    } else {
      transform.panY = 0;
    }
  }

  // Zoom so that the screen point (cx, cy) stays over the same image coordinate.
  // Fully self-contained — does not depend on stale viewport.
  function zoomToward(cx: number, cy: number, ratio: number) {
    const oldZoom = transform.zoom;
    const newZoom = Math.max(
      appConfig.editing.minZoom,
      Math.min(appConfig.editing.maxZoom, oldZoom * ratio)
    );
    if (Math.abs(newZoom - oldZoom) < 1e-6) return;

    const { baseScale, scale, baseX, baseY, cw, ch } = getLayout();
    if (!scale) return;

    // Image-space point under the cursor before the zoom
    const imgU = (cx - baseX - transform.panX) / scale;
    const imgV = (cy - baseY - transform.panY) / scale;

    transform.zoom = newZoom;

    // Recompute position at new zoom so cursor stays over same image point
    const scale2 = baseScale * newZoom;
    transform.panX = cx - imgU * scale2 - baseX;
    transform.panY = cy - imgV * scale2 - baseY;

    // Clamp (same logic as clampPan inline)
    const imgW = imageWidth() * scale2;
    const imgH = imageHeight() * scale2;
    if (imgW > cw) {
      const maxPanX = -baseX;
      const minPanX = cw - baseX - imgW;
      transform.panX = Math.max(minPanX, Math.min(maxPanX, transform.panX));
    }
    if (imgH > ch) {
      const maxPanY = -baseY;
      const minPanY = ch - baseY - imgH;
      transform.panY = Math.max(minPanY, Math.min(maxPanY, transform.panY));
    }

    // Update viewport for the render loop
    viewport.x = baseX + transform.panX;
    viewport.y = baseY + transform.panY;
    viewport.s = scale2;
  }

  function onPointerDown(e: PointerEvent) {
    const ptr = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pointers.push(ptr);

    if (pointers.length === 1) {
      if (enableQuad) {
        const hit = checkHandleAt(ptr.x, ptr.y);
        if (hit?.type === 'corner') {
          interaction = 'corner';
          activeCornerIdx = hit.idx;
          prevCornerX = quad[hit.idx].x;
          prevCornerY = quad[hit.idx].y;
          magnifier.visible = true;
          magnifier.cornerIdx = hit.idx;
          magnifier.screenX = ptr.x;
          magnifier.screenY = ptr.y;
        } else if (hit?.type === 'edge') {
          interaction = 'edge';
          activeEdgeIdx = hit.idx;
        } else {
          interaction = 'pan';
          _pan._screenX = ptr.x;
          _pan._screenY = ptr.y;
          _pan._hasMoved = false;
          magnifier.visible = false;
        }
      } else {
        // Preview-only: no quad manipulation, just pan
        interaction = 'pan';
        _pan._screenX = ptr.x;
        _pan._screenY = ptr.y;
        _pan._hasMoved = false;
        magnifier.visible = false;
      }
    }

    if (pointers.length === 2) {
      interaction = 'pinch';
      const a = pointers[0], b = pointers[1];
      lastPinchDist = Math.hypot(b.x - a.x, b.y - a.y);
    }

    canvasEl.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent) {
    const idx = pointers.findIndex(p => p.id === e.pointerId);
    if (idx === -1) return;
    pointers[idx].x = e.clientX;
    pointers[idx].y = e.clientY;

    if (pointers.length === 1 && interaction !== 'pinch') {
      const ptr = pointers[0];

      if (interaction === 'corner') {
        const img = screenToImage(ptr.x, ptr.y);
        const clamped = clampPointInsideImage(img, imageWidth(), imageHeight());
        quad[activeCornerIdx].x = clamped.x;
        quad[activeCornerIdx].y = clamped.y;

        magnifier.screenX = ptr.x;
        magnifier.screenY = ptr.y;

        if (isQuadrilateralSelfIntersecting(quad as any)) {
          quad[activeCornerIdx].x = prevCornerX;
          quad[activeCornerIdx].y = prevCornerY;
        } else {
          prevCornerX = clamped.x;
          prevCornerY = clamped.y;
        }
      } else if (interaction === 'edge') {
        const img = screenToImage(ptr.x, ptr.y);
        const edgeIdx = activeEdgeIdx;

        const a_ = quad[edgeIdx];
        const b_ = quad[(edgeIdx + 1) % 4];
        const normal = getEdgeUnitNormal(quad as Quadrilateral, edgeIdx);

        const midX = (a_.x + b_.x) / 2;
        const midY = (a_.y + b_.y) / 2;
        const perpDist = (img.x - midX) * normal.x + (img.y - midY) * normal.y;

        const [newCornerI, newCornerJ] = slideEdgeCorners(quad as Quadrilateral, edgeIdx, perpDist);

        // 3b: If either corner would go out of image bounds, reject move entirely
        const iw = imageWidth();
        const ih = imageHeight();
        const inBounds =
          newCornerI.x >= 0 && newCornerI.y >= 0 && newCornerI.x <= iw && newCornerI.y <= ih &&
          newCornerJ.x >= 0 && newCornerJ.y >= 0 && newCornerJ.x <= iw && newCornerJ.y <= ih;

        if (inBounds) {
          // Build candidate quad
          const candidate = [
            { ...quad[0] }, { ...quad[1] }, { ...quad[2] }, { ...quad[3] }
          ];
          candidate[edgeIdx].x = newCornerI.x;
          candidate[edgeIdx].y = newCornerI.y;
          candidate[(edgeIdx + 1) % 4].x = newCornerJ.x;
          candidate[(edgeIdx + 1) % 4].y = newCornerJ.y;

          // 3a: Self-intersection check rejects edge overlap
          if (!isQuadrilateralSelfIntersecting(candidate as Quadrilateral)) {
            quad[edgeIdx].x = newCornerI.x;
            quad[edgeIdx].y = newCornerI.y;
            quad[(edgeIdx + 1) % 4].x = newCornerJ.x;
            quad[(edgeIdx + 1) % 4].y = newCornerJ.y;
          }
        }

      } else if (interaction === 'pan') {
        const dx = ptr.x - _pan._screenX;
        const dy = ptr.y - _pan._screenY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          _pan._hasMoved = true;
        }
        transform.panX += dx;
        transform.panY += dy;

        clampPan();

        _pan._screenX = ptr.x;
        _pan._screenY = ptr.y;
      }
    } else if (pointers.length >= 2) {
      const a = pointers[0], b = pointers[1];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);

      if (lastPinchDist > 0 && dist > 0) {
        const ratio = dist / lastPinchDist;
        zoomToward((a.x + b.x) / 2, (a.y + b.y) / 2, ratio);
      }

      lastPinchDist = dist;
    }

    triggerStateChange();
  }

  function onPointerUp(e: PointerEvent) {
    pointers = pointers.filter(p => p.id !== e.pointerId);

    if (pointers.length === 0) {
      if (interaction === 'corner') {
        magnifier.visible = false;
      }
      interaction = 'none';
      activeCornerIdx = -1;
      activeEdgeIdx = -1;
    }

    if (pointers.length === 1) {
      interaction = 'pan';
      _pan._screenX = pointers[0].x;
      _pan._screenY = pointers[0].y;
    }

    lastPinchDist = 0;
    triggerStateChange();
  }

  function onDblClick() {
    if (transform.zoom > 1) {
      transform.zoom = 1;
      transform.panX = 0;
      transform.panY = 0;
      triggerStateChange();
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const delta = Math.abs(e.deltaY) > 200 ? (e.deltaY > 0 ? 0.85 : 1.18) : (e.deltaY > 0 ? 0.92 : 1.08);
    zoomToward(e.clientX, e.clientY, delta);
    triggerStateChange();
  }

  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('pointermove', onPointerMove);
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('pointercancel', onPointerUp);
  canvasEl.addEventListener('dblclick', onDblClick);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.style.touchAction = 'none';

  canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());

  return () => {
    canvasEl.removeEventListener('pointerdown', onPointerDown);
    canvasEl.removeEventListener('pointermove', onPointerMove);
    canvasEl.removeEventListener('pointerup', onPointerUp);
    canvasEl.removeEventListener('pointercancel', onPointerUp);
    canvasEl.removeEventListener('dblclick', onDblClick);
    canvasEl.removeEventListener('wheel', onWheel);
  };
}
