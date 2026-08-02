<template>
  <svg
    v-if="data"
    class="perspective-svg"
    :width="data.w"
    :height="data.h"
    :style="{ width: data.w + 'px', height: data.h + 'px' }"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path :d="data.mask" fill="rgba(0,0,0,0.45)" fill-rule="evenodd" />
    <polygon
      :points="data.polygon"
      fill="none"
      stroke="white"
      :stroke-width="2"
    />

    <circle v-for="(pt, i) in data.corners" :key="'c'+i" :cx="pt[0]" :cy="pt[1]" r="12" fill="white" opacity="0.15" />
    <circle v-for="(pt, i) in data.corners" :key="'c2'+i" :cx="pt[0]" :cy="pt[1]" r="5" fill="white" />

    <rect v-for="(pt, i) in data.edges" :key="'e'+i" :x="pt[0]-6" :y="pt[1]-6" width="12" height="12" rx="3" fill="white" opacity="0.9" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{
  data: {
    w: number;
    h: number;
    polygon: string;
    mask: string;
    corners: number[][];
    edges: number[][];
  } | null;
}>();
</script>

<style scoped>
.perspective-svg {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 10;
  pointer-events: none;
}
</style>
