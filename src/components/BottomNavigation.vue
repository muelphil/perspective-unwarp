<template>
  <nav class="bottom-nav">
    <div class="nav-bar">
      <button
        v-if="active === 'preview'"
        class="side-btn"
        :class="{ active: settingsOpen }"
        @click="$emit('toggle-settings')"
      >
        <Settings :size="18" />
        <span class="btn-label">Settings</span>
      </button>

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

      <button
        v-if="active === 'preview'"
        class="side-btn"
        :disabled="downloadLoading"
        @click="$emit('download')"
      >
        <DownloadIcon :size="18" />
        <span class="btn-label">Download</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { UploadIcon, PencilIcon, CheckIcon, Settings, Download as DownloadIcon } from 'lucide-vue-next';
import type { AppView } from '@/types/image';

const props = defineProps<{
  active: AppView;
  hasImage: boolean;
  settingsOpen: boolean;
  downloadLoading: boolean;
}>();

defineEmits<{
  navigate: [view: AppView];
  'toggle-settings': [];
  download: [];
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
  padding-left: max(8px, env(safe-area-inset-left, 8px));
  padding-right: max(8px, env(safe-area-inset-right, 8px));
  pointer-events: none;
}

.nav-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
  max-width: 540px;
  width: 100%;
  justify-content: space-around;
}

.nav-pill {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 6px;
  background: rgba(28, 28, 34, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 20px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
}

.nav-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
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
  white-space: nowrap;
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

/* === Side buttons (Settings / Download) === */

.side-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(28, 28, 34, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  color: #7a7d85;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  white-space: nowrap;
  height: 100%;
  border-radius: 20px;
}

.side-btn:hover {
  color: #e3e2e7;
  border-color: rgba(255, 255, 255, 0.12);
}

.side-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.side-btn:disabled:active {
  transform: none;
}

.side-btn.active {
  color: #e3e2e7;
  background-color: rgb(43 43 48) !important;
}

.btn-label {
  display: none;
}

@media (min-width: 769px) {
  .btn-label {
    display: inline;
  }
}
</style>
