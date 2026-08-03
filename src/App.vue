<template>
  <div class="app-root">
    <UploadView v-if="!hasImage || currentView === 'upload'" />
    <EditorView v-if="hasImage && currentView === 'edit'" />
    <PreviewView v-if="hasImage && currentView === 'preview'" />

    <BottomNavigation
      :active="currentView"
      :has-image="hasImage"
      :settings-open="settingsOpen"
      :download-loading="downloadLoading"
      @navigate="handleNavigate"
      @toggle-settings="toggleSettings"
      @download="handleDownload"
    />
  </div>
</template>

<script setup lang="ts">
import {
  currentView, hasImage, settingsOpen, downloadLoading
} from '@/stores/useAppState';
import type { AppView } from '@/types/image';
import UploadView from '@/components/UploadView.vue';
import EditorView from '@/components/EditorView.vue';
import PreviewView from '@/components/PreviewView.vue';
import BottomNavigation from '@/components/BottomNavigation.vue';

function toggleSettings() {
  settingsOpen.value = !settingsOpen.value;
}

function handleDownload() {
  window.dispatchEvent(new CustomEvent('app-download'));
}

function handleNavigate(view: AppView) {
  if (view === 'upload') {
    currentView.value = 'upload';
  } else if (view === 'edit' && hasImage.value) {
    currentView.value = 'edit';
  } else if (view === 'preview' && hasImage.value) {
    currentView.value = 'preview';
    settingsOpen.value = true;
  }
}
</script>

<style scoped>
.app-root {
  min-height: 100vh;
  background: #0a0a0c;
}
</style>
