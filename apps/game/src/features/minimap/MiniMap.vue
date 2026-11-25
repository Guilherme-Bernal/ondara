<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue'

import { useWorldStore } from '../world/stores/world'
import { drawMap, minimapScale } from './render'

const BOX = { width: 168, height: 126 }
const world = useWorldStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

const scale = computed(() => minimapScale(world.map, BOX.width, BOX.height))
const dot = computed(() => ({
  left: `${String(world.hero.x * scale.value - 3)}px`,
  top: `${String(world.hero.y * scale.value - 3)}px`,
}))

function paint(): void {
  const context = canvas.value?.getContext('2d')
  if (context) drawMap(context, world.map, scale.value)
}

watch(
  () => world.mapId,
  () => {
    // Espera o canvas trocar de tamanho antes de redesenhar.
    requestAnimationFrame(paint)
  },
)
onMounted(paint)
</script>

<template>
  <div class="pixel-box absolute top-4 right-4 z-10 p-1" aria-label="Minimapa (Ábaco de Bits)">
    <div class="relative">
      <canvas
        ref="canvas"
        :width="world.map.width * scale"
        :height="world.map.height * scale"
        class="block"
        style="image-rendering: pixelated"
      />
      <span
        class="absolute h-1.5 w-1.5 animate-pulse bg-white outline-2 outline-black"
        :style="dot"
      />
    </div>
    <p class="text-aurora mt-1 text-center font-mono text-[10px] tracking-widest">ÁBACO</p>
  </div>
</template>
