<script setup lang="ts">
import { Engine } from '@ondara/engine'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { demoMap, demoSpawn } from './demo-map'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let engine: Engine | undefined

onMounted(() => {
  if (!canvas.value) return
  engine = new Engine({ canvas: canvas.value, map: demoMap, spawn: demoSpawn })
  engine.start()
})

onBeforeUnmount(() => {
  engine?.dispose()
})
</script>

<template>
  <canvas ref="canvas" class="block h-full w-full" />
</template>
