<template>
  <Teleport to="body">
    <div
      v-if="magVisible"
      class="magnifier"
      :style="magStyle"
    >
      <canvas ref="canvasRef" />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { shallowRef, ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { hasImage, magnifier, editingImage, viewport } from '@/stores/useAppState';
import { appConfig } from '@/config/appConfig';

const canvasRef = shallowRef<HTMLCanvasElement | null>(null);
let rafId = 0;
let prevVisible = false;

// Tick counter to force Vue re-evaluation every frame when visible
let tick = 0;
const frameTick = ref(0);

// Computed that depends on frameTick — re-evaluates every frame when forced
const magVisible = computed(() => {
  // Force dependency on frameTick
  void frameTick.value;
  return magnifier.visible && hasImage.value;
});

const magStyle = computed(() => {
  void frameTick.value;
  const m = magnifier;
  const size = computeMagSize();
  const inset = Math.max(32, Math.min(80, window.innerWidth * 0.04));

  // Static positions: finger on right → magnifier on upper-left; finger on left → upper-right
  const onRightSide = m.screenX > (window.innerWidth / 2);
  const left = onRightSide ? inset : (window.innerWidth - size - inset);
  const top = inset;

  return {
    left: left + 'px',
    top: top + 'px',
    width: size + 'px',
    height: size + 'px'
  };
});

function computeMagSize(): number {
  return Math.min(185, Math.round(window.innerWidth * 0.44));
}

function renderMagnifier() {
  const m = magnifier;
  const img = editingImage.value;
  const cvs = canvasRef.value;

  // Force computed re-evaluation so v-if and style update
  frameTick.value = tick++;

  if (m.visible && cvs && img) {
    const size = computeMagSize();
    const dpr = window.devicePixelRatio || 1;

    if (cvs.width !== size * dpr || cvs.height !== size * dpr) {
      cvs.width = size * dpr;
      cvs.height = size * dpr;
      cvs.style.width = size + 'px';
      cvs.style.height = size + 'px';
    }

    const ctx = cvs.getContext('2d');
    if (!ctx) { rafId = requestAnimationFrame(renderMagnifier); return; }

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();

    const imgX = (m.screenX - viewport.x) / viewport.s;
    const imgY = (m.screenY - viewport.y) / viewport.s;
    const zoom = appConfig.overlay.magnifierZoom;
    const srcSize = size / zoom;

    ctx.drawImage(
      img,
      imgX - srcSize / 2, imgY - srcSize / 2, srcSize, srcSize,
      0, 0, size, size
    );

    const half = size / 2;

    // Crosshair
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(half - 16, half);
    ctx.lineTo(half + 16, half);
    ctx.moveTo(half, half - 16);
    ctx.lineTo(half, half + 16);
    ctx.stroke();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, half - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  rafId = requestAnimationFrame(renderMagnifier);
}

onMounted(() => {
  rafId = requestAnimationFrame(renderMagnifier);
});

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId);
});
</script>

<style scoped>
.magnifier {
  position: fixed;
  z-index: 200;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}
</style>
