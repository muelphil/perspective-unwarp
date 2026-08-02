<template>
  <div
    v-show="visible"
    class="magnifier"
    :style="style"
  >
    <canvas ref="canvasRef" />
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, onBeforeUnmount } from 'vue';
import { hasImage, magnifier, editingImage, viewport, quad, editingWidth } from '@/stores/useAppState';
import { appConfig } from '@/config/appConfig';

const canvasRef = shallowRef<HTMLCanvasElement | null>(null);
let rafId = 0;

const magSize = computed(() => {
  const maxPx = 150;
  return Math.min(Math.round(window.innerWidth * appConfig.overlay.magnifierSizeRatio), maxPx);
});

const visible = computed(() => hasImage.value && magnifier.visible);

const style = computed(() => {
  const m = magnifier;
  const inset = Math.min(10, window.innerWidth * 0.04);
  const size = magSize.value;
  const isLeft = editingWidth.value > 0 && m.cornerIdx >= 0 && m.cornerIdx < quad.length
    ? quad[m.cornerIdx].x < editingWidth.value / 2
    : false;
  const offset = size / 2 + inset;

  let left = m.screenX + (isLeft ? -offset : offset);
  left = Math.max(0, Math.min(left, window.innerWidth - size));

  const top = Math.max(0, m.screenY - size - inset);

  return {
    left: left + 'px',
    top: top + 'px',
    width: size + 'px',
    height: size + 'px'
  };
});

function renderMagnifier() {
  if (magnifier.visible && canvasRef.value && editingImage.value) {
    const size = magSize.value;
    const dpr = window.devicePixelRatio || 1;
    const canvas = canvasRef.value;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';

    const ctx = canvas.getContext('2d');
    if (!ctx) { rafId = requestAnimationFrame(renderMagnifier); return; }

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();

    const m = magnifier;
    const imgX = (m.screenX - viewport.x) / viewport.s;
    const imgY = (m.screenY - viewport.y) / viewport.s;
    const zoom = appConfig.overlay.magnifierZoom;
    const srcSize = size / zoom;

    ctx.drawImage(
      editingImage.value,
      imgX - srcSize / 2, imgY - srcSize / 2, srcSize, srcSize,
      0, 0, size, size
    );

    const half = size / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half - 8, half);
    ctx.lineTo(half + 8, half);
    ctx.moveTo(half, half - 8);
    ctx.lineTo(half, half + 8);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, half - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  rafId = requestAnimationFrame(renderMagnifier);
}

rafId = requestAnimationFrame(renderMagnifier);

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
