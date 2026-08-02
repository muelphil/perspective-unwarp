import { ref, shallowRef } from 'vue';
import { setImage } from '@/stores/useAppState';

export function useImageLoader() {
  const isDragging = ref(false);
  const fileInput = shallowRef<HTMLInputElement | null>(null);

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    isDragging.value = true;
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget || (e.relatedTarget as Node | null) === e.currentTarget) {
      isDragging.value = false;
    }
  }

  async function handleDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    isDragging.value = false;

    const file = e.dataTransfer?.files[0];
    if (file && file.type.startsWith('image/')) {
      await setImage(file);
    }
  }

  async function handleFileSelect(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (file) {
      await setImage(file);
    }
    target.value = '';
  }

  function triggerFileInput() {
    fileInput.value?.click();
  }

  return {
    isDragging,
    fileInput,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    triggerFileInput
  };
}
