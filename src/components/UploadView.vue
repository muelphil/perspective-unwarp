<template>
  <div class="upload-view" :class="{ 'drag-over': isDragging }">
    <div class="upload-content">
      <div class="upload-title">Perspective Corrector</div>
      <p class="upload-desc">Straighten photographed rectangles without cropping the surrounding image.</p>

      <div
        class="upload-zone"
        @click="triggerFileInput"
        @dragover.prevent="handleDragOver"
        @dragleave="handleDragLeave"
        @drop="handleDrop"
      >
        <Upload class="upload-icon" :size="48" />
        <span class="upload-label">Upload Image</span>
        <span class="upload-hint" v-if="isTouchDevice">tap to select an image</span>
        <span class="upload-hint" v-else>drag &amp; drop or tap to browse</span>
      </div>

      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        class="file-input"
        @change="handleFileSelect"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Upload } from 'lucide-vue-next';
import { useImageLoader } from '@/composables/useImageLoader';
import { setImage } from '@/stores/useAppState';

const { isDragging, fileInput, handleFileSelect, triggerFileInput, handleDragLeave, handleDragOver } = useImageLoader();
const isTouchDevice = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

async function handleDrop(e: DragEvent) {
  e.preventDefault();
  e.stopPropagation();
  const file = e.dataTransfer?.files[0];
  if (file && file.type.startsWith('image/')) {
    await setImage(file);
  }
}
</script>

<style scoped>
.upload-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
  padding-bottom: calc(72px + 32px);
  transition: background-color 0.3s ease;
}

.upload-view.drag-over {
  background-color: rgba(255, 255, 255, 0.02);
}

.upload-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}

.upload-title {
  font-size: 22px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: #e3e2e7;
  margin-bottom: 4px;
}

.upload-desc {
  font-size: 14px;
  color: #7a7d85;
  line-height: 1.5;
  max-width: 300px;
  margin-bottom: 32px;
}

.upload-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  max-width: 340px;
  aspect-ratio: 1;
  max-height: 400px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  background: rgba(255, 255, 255, 0.02);
}

.upload-zone:hover {
  border-color: rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.04);
}

.upload-zone:active {
  transform: scale(0.98);
}

.upload-icon {
  color: #7a7d85;
}

.upload-label {
  font-size: 15px;
  font-weight: 500;
  color: #bfc0c3;
}

.upload-hint {
  font-size: 12px;
  color: #5a5d65;
}

.file-input {
  display: none;
}
</style>
