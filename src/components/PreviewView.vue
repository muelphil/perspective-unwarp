<template>
  <div class="preview-view">
    <div ref="containerRef" class="preview-container">
      <div class="canvas-wrapper">
        <canvas ref="mainCanvas" class="main-canvas" />
      </div>

      <div v-if="!canvasReady && isWarping" class="warping-overlay">
        <div class="warping-spinner" />
        <span>Applying correction...</span>
        <div class="progress-bar" :style="{ width: progress + '%' }" />
      </div>
    </div>

    <button
      v-show="canvasReady"
      class="download-fab"
      :disabled="downloadLoading"
      @click="handleDownload"
    >
      <Download :size="22" />
    </button>


    <button class="back-btn" @click="goBack">
      <ArrowLeft :size="20" />
    </button>



    <div v-if="downloadLoading" class="download-toast">
      Downloading...
    </div>

    <div v-show="canvasReady" class="aspect-slider-bar">
      <label class="aspect-label">Aspect Ratio Multiplier</label>
      <div class="slider-row">
        <span class="slider-value">{{ aspectRatio.toFixed(2) }}</span>
        <input
          type="range"
          class="aspect-slider"
          min="0.5"
          max="1.5"
          step="0.005"
          :value="aspectRatio"
          @input="handleAspectInput"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { shallowRef, ref, onMounted, onBeforeUnmount, watch, nextTick, computed } from 'vue';
import { Download, ArrowLeft } from 'lucide-vue-next';
import {
  transform, viewport,
  setOnStateChange, resetPanZoom as resetPanZoomStore
} from '@/stores/useAppState';
import { initGestureHandlers } from '@/composables/useGestureHandling';
import { appConfig } from '@/config/appConfig';
import { currentView, imageInfo, previewCanvas, adjustedCanvas } from '@/stores/useAppState';
import { perspectiveWarp, downloadResult } from '@/composables/usePerspectiveWarp';

const containerRef = shallowRef<HTMLElement | null>(null);
const mainCanvas = shallowRef<HTMLCanvasElement | null>(null);
const canvasReady = ref(false);
const isWarping = ref(false);
const progress = ref(0);
const downloadLoading = ref(false);
const zoomText = ref('100%');
const aspectRatio = ref(1.0);

// Preview canvas dimensions (full canvas, including bleed)
let previewW = 0;
let previewH = 0;

// Save/restore editor transform when entering/leaving preview
let savedZoom = 1;
let savedPanX = 0;
let savedPanY = 0;


function getBaseScale(): number {
  const cw = containerRef.value?.clientWidth || window.innerWidth;
  const ch = containerRef.value?.clientHeight || window.innerHeight;
  if (!previewW || !previewH) return 1;
  const pad = 24;
  const availW = cw - pad * 2;
  const availH = ch - pad * 2 - 120;
  return Math.min(availW / previewW, availH / previewH, 1);
}

function renderCanvas() {
  const canvas = mainCanvas.value;
  const source = previewCanvas.value;
  if (!canvas || !source) return;

  // Update previewW/H from whichever canvas is the active source
  const displaySource = adjustedCanvas.value || source;
  const displayW = displaySource.width;
  const displayH = displaySource.height;
  if (previewW !== displayW || previewH !== displayH) {
    previewW = displayW;
    previewH = displayH;
  }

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
  const scale = baseScale * transform.zoom;
  const imgW = previewW * scale;
  const imgH = previewH * scale;
  const pad = 24;
  const availW = w - pad * 2;
  const availH = h - pad * 2 - 120;
  const baseW = previewW * baseScale;
  const baseH = previewH * baseScale;
  const baseX = (w - baseW) / 2;
  const baseY = (h - baseH) / 2;
  const x = baseX + transform.panX;
  const y = baseY + transform.panY;

  ctx.drawImage(displaySource, x, y, imgW, imgH);

  ctx.restore();

  viewport.x = x;
  viewport.y = y;
  viewport.s = scale;

  zoomText.value = Math.round(transform.zoom * 100) + '%';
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

function enterPreview() {
  savedZoom = transform.zoom;
  savedPanX = transform.panX;
  savedPanY = transform.panY;
  resetPanZoomStore();
}

function leavePreview() {
  transform.zoom = savedZoom;
  transform.panX = savedPanX;
  transform.panY = savedPanY;
}

function goBack() {
  currentView.value = 'edit';
}

function handleAspectInput(e: Event) {
  const val = parseFloat((e.target as HTMLInputElement).value);
  aspectRatio.value = val;
  applyAspectRatio();
}

function applyAspectRatio() {
  const source = previewCanvas.value;
  if (!source) return;

  const ratio = aspectRatio.value;
  if (ratio === 1.0) {
    adjustedCanvas.value = null;
    scheduleRender();
    return;
  }

  const srcW = source.width;
  const srcH = source.height;
  const newW = Math.round(srcW * ratio);

  const out = document.createElement('canvas');
  out.width = newW;
  out.height = srcH;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, 0, 0, newW, srcH);

  adjustedCanvas.value = out;
  scheduleRender();
}

async function runWarp() {
  enterPreview();
  isWarping.value = true;
  progress.value = 0;
  aspectRatio.value = 1.0;
  adjustedCanvas.value = null;

  const result = await perspectiveWarp((pct) => {
    progress.value = pct;
  });

  isWarping.value = false;
  canvasReady.value = !!result;

  if (result) {
    previewW = result.canvas.width;
    previewH = result.canvas.height;
  }

  await nextTick();
  scheduleRender();
}

async function handleDownload() {
  downloadLoading.value = true;
  await downloadResult(imageInfo.value!.format);
  downloadLoading.value = false;
}

let cleanupGestures: (() => void) | null = null;
let rafId = 0;
let needsRender = true;

onMounted(async () => {
  await nextTick();

  const container = containerRef.value;
  if (container) {
    cleanupGestures = initGestureHandlers(container, {
      imageWidth: () => previewW,
      imageHeight: () => previewH,
      bottomOffset: 120,
      quadMode: false
    });
    setOnStateChange(scheduleRender);

    const ro = new ResizeObserver(() => {
      scheduleRender();
    });
    ro.observe(container);
  }

  if (currentView.value === 'preview') {
    canvasReady.value = false;
    await runWarp();
    needsRender = true;
    rafId = requestAnimationFrame(renderLoop);
  }
});

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId);
  cleanupGestures?.();
  setOnStateChange(null);
  leavePreview();
});

watch(
  () => currentView.value,
  async (view) => {
    if (view === 'preview') {
      canvasReady.value = false;
      await runWarp();
      needsRender = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(renderLoop);
    } else {
      if (rafId) cancelAnimationFrame(rafId);
      leavePreview();
    }
  }
);
</script>

<style scoped>
.preview-view {
  position: fixed;
  inset: 0;
  background: #0a0a0c;
  overflow: hidden;
}

.preview-container {
  position: absolute;
  inset: 0;
  touch-action: none;
}

.canvas-wrapper {
  position: absolute;
  inset: 0;
}

.main-canvas {
  display: block;
}

.warping-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #7a7d85;
  font-size: 14px;
}

.warping-spinner {
  width: 24px;
  height: 24px;
  border: 2px solid rgba(255,255,255,0.1);
  border-top-color: #e3e2e7;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.progress-bar {
  height: 2px;
  background: rgba(255,255,255,0.1);
  border-radius: 1px;
  max-width: 120px;
  overflow: hidden;
}

.download-fab {
  position: fixed;
  bottom: calc(72px + max(16px, env(safe-area-inset-bottom, 16px)));
  right: 16px;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(28,28,34,0.85);
  backdrop-filter: blur(12px);
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s ease;
}

.download-fab:hover {
  color: #e3e2e7;
  border-color: rgba(255,255,255,0.15);
}

.download-fab:active {
  transform: scale(0.92);
}

.download-fab:disabled {
  opacity: 0.5;
  cursor: default;
}


.zoom-indicator {
  position: fixed;
  bottom: calc(72px + 24px + max(16px, env(safe-area-inset-bottom, 16px)));
  left: 16px;
  z-index: 50;
  font-size: 12px;
  font-weight: 500;
  color: #5a5d65;
  background: rgba(28,28,34,0.6);
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.06);
}

.download-toast {
  position: fixed;
  bottom: calc(72px + 80px + max(16px, env(safe-area-inset-bottom, 16px)));
  left: 50%;
  transform: translateX(-50%);
  background: rgba(28,28,34,0.9);
  backdrop-filter: blur(12px);
  color: #bfc0c3;
  font-size: 13px;
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.08);
  z-index: 60;
}

.back-btn {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 16px);
  left: 16px;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(28,28,34,0.85);
  backdrop-filter: blur(12px);
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s ease;
}

.back-btn:hover {
  color: #e3e2e7;
  border-color: rgba(255,255,255,0.15);
}

.back-btn:active {
  transform: scale(0.92);
}

.aspect-slider-bar {
  position: fixed;
  bottom: calc(72px + max(16px, env(safe-area-inset-bottom, 16px)));
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: 480px;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0 72px;
}

.aspect-label {
  font-size: 11px;
  font-weight: 500;
  color: #5a5d65;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  background: rgba(28,28,34,0.85);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  padding: 4px 12px;
}

.slider-value {
  font-size: 12px;
  font-weight: 600;
  color: #7a7d85;
  min-width: 36px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.aspect-slider {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  border-radius: 2px;
  background: rgba(255,255,255,0.1);
  outline: none;
  cursor: pointer;
}

.aspect-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e3e2e7;
  border: 2px solid #141418;
  box-shadow: 0 1px 6px rgba(0,0,0,0.5);
  cursor: pointer;
}

.aspect-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e3e2e7;
  border: 2px solid #141418;
  box-shadow: 0 1px 6px rgba(0,0,0,0.5);
  cursor: pointer;
}

.aspect-slider::-moz-range-track {
  height: 4px;
  border-radius: 2px;
  background: rgba(255,255,255,0.1);
}
</style>
