export const appConfig = {
  overlay: {
    lineWidth: 2,
    cornerRadius: 12,
    handleSize: 24,
    maskOpacity: 0.45,
    magnifierZoom: 2,
    magnifierSizeRatio: 0.25
  },
  editing: {
    maxEditingSize: 2048,
    minZoom: 1,
    maxZoom: 8
  },
  colors: {
    background: '#0a0a0c',
    surface: '#141418',
    surfaceContainer: '#1e1f23',
    surfaceContainerHigh: '#292a2e',
    border: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.15)',
    textPrimary: '#e3e2e7',
    textSecondary: '#9ca3af',
    overlay: 'rgba(0,0,0,0.45)',
    handleFill: '#ffffff',
    handleStroke: 'transparent'
  }
} as const;
