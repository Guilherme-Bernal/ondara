<script setup lang="ts">
import { Engine } from '@ondara/engine'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { vale } from './vale'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const dialog = useDialogStore()
const dialogByNpc = new Map(vale.npcs.map((npc) => [npc.name, npc.dialog]))
let engine: Engine | undefined

onMounted(() => {
  if (!canvas.value) return
  engine = new Engine({
    canvas: canvas.value,
    map: vale,
    spawn: vale.spawn,
    npcs: vale.npcs.map((npc) => ({ id: npc.name, x: npc.x, y: npc.y })),
    onNearbyChange: (npcId) => {
      dialog.nearby = npcId
    },
    onInteract: (npcId) => {
      const dialogId = dialogByNpc.get(npcId)
      if (dialogId) dialog.open(dialogId)
    },
  })
  engine.start()
})

watch(
  () => dialog.isOpen,
  (open) => {
    engine?.setPaused(open)
  },
)

onBeforeUnmount(() => {
  engine?.dispose()
  dialog.reset()
})
</script>

<template>
  <div class="relative h-full w-full">
    <canvas ref="canvas" class="block h-full w-full" />
    <p
      v-if="dialog.nearby && !dialog.isOpen"
      class="absolute bottom-8 left-1/2 -translate-x-1/2 rounded bg-black/70 px-4 py-2 text-sm"
    >
      <span class="text-glow font-bold">E</span> · Falar
    </p>
  </div>
</template>
