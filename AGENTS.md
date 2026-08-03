# Perspective Unwarp

Single-page Vue 3 app for perspective image correction. Drag four corners on a document photo, apply homography warp, preview and download the corrected image.

## Stack

- Vue 3 Composition API, TypeScript, Vite
- Canvas 2D for rendering; `lucide-vue-next` for icons
- Single `rAF` render loop per view; gesture handling via `initGestureHandlers`

## Commands

```bash
npm run dev      # dev server (localhost:5173)
npm run build    # production build → dist/
```

## State Architecture

All global state lives in `src/stores/useAppState.ts` — no Pinia/Vuex. Two categories:

- **Vue refs** (`ref()`, `shallowRef()`): low-frequency, template-bound values (`currentView`, `editingImage`, `editingWidth/Height`, `previewCanvas`, `adjustedCanvas`)
- **Mutable containers**: plain objects (`transform`, `viewport`, `_pan`, `magnifier`, `quad`) mutated directly in hot paths (gesture handlers, render loops). Not reactive in Vue.

`setOnStateChange(fn)` / `triggerStateChange()`: a single render callback. Only one view can register at a time. EditorView registers on mount, unregisters on unmount. **Never let two components register simultaneously** — the last win
