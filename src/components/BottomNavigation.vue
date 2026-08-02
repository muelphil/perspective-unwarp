<template>
  <nav class="bottom-nav">
    <div class="nav-pill">
      <button
        class="nav-btn"
        :class="{ active: active === 'upload' }"
        @click="$emit('navigate', 'upload')"
      >
        <UploadIcon :size="20" />
        <span>Upload</span>
      </button>

      <button
        class="nav-btn"
        :class="{ active: active === 'edit' }"
        :disabled="!hasImage"
        @click="$emit('navigate', 'edit')"
      >
        <PencilIcon :size="20" />
        <span>Edit</span>
      </button>

      <button
        class="nav-btn"
        :class="{ active: active === 'preview' }"
        :disabled="!hasImage"
        @click="$emit('navigate', 'preview')"
      >
        <CheckIcon :size="20" />
        <span>Apply</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { UploadIcon, PencilIcon, CheckIcon } from 'lucide-vue-next';
import type { AppView } from '@/types/image';

const props = defineProps<{
  active: AppView;
  hasImage: boolean;
}>();

defineEmits<{
  navigate: [view: AppView];
}>();
</script>

<style scoped>
.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 100;
  display: flex;
  justify-content: center;
  padding-bottom: max(16px, env(safe-area-inset-bottom, 16px));
  pointer-events: none;
}

.nav-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  background: rgba(28, 28, 34, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 20px;
  pointer-events: auto;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
}

.nav-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: none;
  border-radius: 14px;
  background: transparent;
  color: #7a7d85;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.nav-btn:active {
  transform: scale(0.95);
}

.nav-btn.active {
  background: rgba(255, 255, 255, 0.08);
  color: #e3e2e7;
}

.nav-btn:disabled {
  opacity: 0.3;
  cursor: default;
}

.nav-btn:disabled:active {
  transform: none;
}

.nav-btn span {
  white-space: nowrap;
}
</style>
