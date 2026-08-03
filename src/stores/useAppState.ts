import { ref, shallowRef, nextTick } from 'vue';
import type { ImageInfo, AppView } from '@/types/image';
import { appConfig } from '@/config/appConfig';
import { loadImageFromFile, downsampleImage } from '@/core/image/imageUtils';

// === Vue reactive: tracked for template rendering ===
export const currentView = ref<AppView>('upload');
export const hasImage = ref(false);
export const editingImage = shallowRef<HTMLImageElement | null>(null);
export const editingWidth = ref(0);
export const editingHeight = ref(0);
export const imageInfo = ref<ImageInfo | null>(null);
export const previewCanvas = shallowRef<HTMLCanvasElement | null>(null);
export const adjustedCanvas = shallowRef<HTMLCanvasElement | null>(null);
export const uncroppedCanvas = shallowRef<HTMLCanvasElement | null>(null);
export const cropMode = ref<'full' | 'selection'>('full');
export const warpOffsetX = ref(0);
export const warpOffsetY = ref(0);
export const warpContentWidth = ref(0);
export const warpContentHeight = ref(0);
export const settingsOpen = ref(true);
export const downloadLoading = ref(false);

// === Mutable container objects for rAF/high-frequency access ===
// Using objects so consumers can modify properties without reassigning imports
export let originalImage: HTMLImageElement | null = null;

export const transform = {
  zoom: 1,
  panX: 0,
  panY: 0,
  _screenX: 0,
  _screenY: 0,
  _hasMoved: false
};

export const viewport = {
  x: 0,
  y: 0,
  s: 1
};

export const _pan = {
  _screenX: 0,
  _screenY: 0,
  _hasMoved: false
};

export let containerWidth = window.innerWidth;
export let containerHeight = window.innerHeight;

export let quad: { x: number; y: number }[] = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 0 }
];

export let magnifier = {
  visible: false,
  cornerIdx: -1,
  screenX: 0,
  screenY: 0
};

// === Helpers ===
let renderCallback: (() => void) | null = null;

export function setOnStateChange(fn: (() => void) | null) {
  renderCallback = fn;
}

export function triggerStateChange() {
  renderCallback?.();
}

export function setQuadToBounds() {
  const w = editingWidth.value;
  const h = editingHeight.value;
  quad[0].x = 0; quad[0].y = 0;
  quad[1].x = w; quad[1].y = 0;
  quad[2].x = w; quad[2].y = h;
  quad[3].x = 0; quad[3].y = h;
}

export function resetPanZoom() {
  transform.zoom = 1;
  transform.panX = 0;
  transform.panY = 0;
}

export async function setImage(file: File) {
  try {
    const { image, format, width, height, dataUrl } = await loadImageFromFile(file);

    imageInfo.value = { dataUrl, format, width, height, fileName: file.name };
    originalImage = image;

    const scaled = downsampleImage(image, appConfig.editing.maxEditingSize);
    await waitForImage(scaled);

    editingImage.value = scaled;
    editingWidth.value = scaled.naturalWidth;
    editingHeight.value = scaled.naturalHeight;

    hasImage.value = true;
    setQuadToBounds();
    resetPanZoom();
    previewCanvas.value = null;
    originalImage = scaled;

    await nextTick();
    currentView.value = 'edit';
  } catch (err) {
    console.error('Failed to load image:', err);
  }
}

function waitForImage(img: HTMLImageElement): Promise<void> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise(r => { img.onload = () => r(); img.onerror = () => r(); });
}
