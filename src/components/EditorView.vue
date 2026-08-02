<template>
  <div
    ref="containerRef"
    class="editor-view"
  >
    <div class="canvas-wrapper">
      <canvas ref="mainCanvas" class="main-canvas" />
    </div>

    <PerspectiveOverlay :data="overlayData" />
    <Magnifier />



  </div>
</template>

<script setup lang="ts">
import { shallowRef, onMounted, onBeforeUnmount, watch, nextTick, computed, ref } from 'vue';
import {
  transform, viewport, quad,
  editingWidth, editingHeight, editingImage,
  setOnStateChange, setQuadToBounds, resetPanZoom
} from '@/stores/useAppState';
import { initGestureHandlers } from '@/composables/useGestureHandling';
import { appConfig } from '@/config/appConfig';
import PerspectiveOverlay from '@/components/PerspectiveOverlay.vue';
import Magnifier from '@/components/Magnifier.vue';

const containerRef = shallowRef<HTMLElement | null>(null);
const mainCanvas = shallowRef<HTMLCanvasElement | null>(null);
const overlayData = ref<{
  w: number;
  h: number;
  polygon: string;
  mask: string;
  corners: number[][];
  edges: number[][];
} | null>(null);


let cleanupGestures: (() => void) | null = null;
let rafId = 0;
let needsRender = true;

function getBaseScale(): number {
  const cw = containerRef.value?.clientWidth || window.innerWidth;
  const ch = containerRef.value?.clientHeight || window.innerHeight;
  const iw = editingWidth.value;
  const ih = editingHeight.value;
  if (!iw || !ih) return 1;
  const pad = 24;
  const availW = cw - pad * 2;
  const availH = ch - pad * 2 - 96;
  return Math.min(availW / iw, availH / ih, 1);
}

function renderCanvas() {
  const canvas = mainCanvas.value;
  const img = editingImage.value;
  if (!canvas || !img) return;

  const w = containerRef.value?.clientWidth || window.innerWidth;
  const h = containerRef.value?.clientHeight || window.innerHeight;

  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = appConfig.colors.background;
  ctx.fillRect(0, 0, w, h);

  const baseScale = getBaseScale();
  const iw = editingWidth.value;
  const ih = editingHeight.value;
  const scale = baseScale * transform.zoom;
  const imgW = iw * scale;
  const imgH = ih * scale;
  const pad = 24;
  const availW = w - pad * 2;
  const availH = h - pad * 2 - 96;
  const baseW = iw * baseScale;
  const baseH = ih * baseScale;
  const baseX = (w - baseW) / 2;
  const baseY = (h - baseH) / 2;
  const x = baseX + transform.panX;
  const y = baseY + transform.panY;

  ctx.drawImage(img, x, y, imgW, imgH);

  ctx.restore();

  viewport.x = x;
  viewport.y = y;
  viewport.s = scale;



  // Update overlay data for SVG
  const corners: number[][] = [];
  for (let i = 0; i < 4; i++) {
    corners.push([
      quad[i].x * scale + x,
      quad[i].y * scale + y
    ]);
  }

  const edges: number[][] = [
    [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2],
    [(corners[1][0] + corners[2][0]) / 2, (corners[1][1] + corners[2][1]) / 2],
    [(corners[2][0] + corners[3][0]) / 2, (corners[2][1] + corners[3][1]) / 2],
    [(corners[3][0] + corners[0][0]) / 2, (corners[3][1] + corners[0][1]) / 2]
  ];

  const maskInner = corners.map(([cx, cy], i) => (i === 0 ? `M${cx},${cy}` : `L${cx},${cy}`)).join(' ') + ' Z';
  overlayData.value = {
    w,
    h,
    polygon: corners.map(([cx, cy]) => `${cx},${cy}`).join(' '),
    mask: `M0,0 H${w} V${h} H0 Z ${maskInner}`,
    corners,
    edges
  };
}

function scheduleRender() {
  needsRender = true;
}

function renderLoop() {
  if (needsRender) {
    renderCanvas();
    needsRender = false;
  }
  rafId = requestAnimationFrame(renderLoop);
}


onMounted(async () => {
  await nextTick();

  const container = containerRef.value;
  if (container) {
    cleanupGestures = initGestureHandlers(container, {
      imageWidth: () => editingWidth.value,
      imageHeight: () => editingHeight.value,
      bottomOffset: 96,
      quadMode: true
    });
    setOnStateChange(scheduleRender);

    const ro = new ResizeObserver(() => {
      scheduleRender();
    });
    ro.observe(container);

    scheduleRender();
    renderLoop();
  }
});

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId);
  cleanupGestures?.();
  setOnStateChange(null);
});

watch(() => editingImage.value, () => {
  scheduleRender();
});
</script>

<style scoped>
.editor-view {
  position: fixed;
  inset: 0;
  overflow: hidden;
  touch-action: none;
}

.canvas-wrapper {
  position: absolute;
  inset: 0;
}

.main-canvas {
  display: block;
}



</style>
