/**
 * Load a file as an Image and extract metadata.
 * Optionally load as HTMLImageElement for canvas operations.
 */
export async function loadImageFromFile(file: File): Promise<{ image: HTMLImageElement; format: 'png' | 'jpeg'; width: number; height: number; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const format = file.type === 'image/png' ? 'png' : 'jpeg';
        resolve({ image: img, format, width: img.naturalWidth, height: img.naturalHeight, dataUrl });
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Load a URL/datasURL as HTMLImageElement
 */
export function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

/**
 * Downsample image to max size on longest edge.
 * Returns a new HTMLImageElement that may still be loading.
 * Callers must await waitForImage() or check img.complete before reading naturalWidth/Height.
 */
export function downsampleImage(source: HTMLImageElement, maxSize: number): HTMLImageElement {
  const w = source.naturalWidth;
  const h = source.naturalHeight;
  const longest = Math.max(w, h);

  if (longest <= maxSize) {
    // Return source directly; it's already loaded
    return source;
  }

  const scale = maxSize / longest;
  const newW = Math.round(w * scale);
  const newH = Math.round(h * scale);

  const canvas = document.createElement('canvas');
  canvas.width = newW;
  canvas.height = newH;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, newW, newH);

  const img = new Image();
  img.src = canvas.toDataURL('image/png');
  return img;
}

/**
 * Wait for an image to finish loading.
 * Resolves immediately if already loaded.
 */
export function waitForImage(img: HTMLImageElement): Promise<void> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
  });
}

/**
 * Determine if image format supports alpha.
 */
export function supportsAlpha(format: 'png' | 'jpeg'): boolean {
  return format === 'png';
}

/**
 * Convert canvas to blob with given format
 */
export function canvasToBlob(canvas: HTMLCanvasElement, format: 'png' | 'jpeg'): Promise<Blob> {
  return new Promise((resolve) => {
    canvas.toBlob(
      blob => resolve(blob!),
      format === 'png' ? 'image/png' : 'image/jpeg',
      0.95
    );
  });
}
