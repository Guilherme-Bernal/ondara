<script setup lang="ts">
import { Engine } from '@ondara/engine'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { useJournalStore } from '../journal/stores/journal'
import { useWorldStore } from './stores/world'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const dialog = useDialogStore()
const journal = useJournalStore()
const world = useWorldStore()
const { map } = world
const dialogByNpc = new Map(map.npcs.map((npc) => [npc.name, npc.dialog]))
let engine: Engine | undefined

onMounted(() => {
  if (!canvas.value) return
  engine = new Engine({
    canvas: canvas.value,
    map,
    spawn: world.spawn,
    npcs: map.npcs.map((npc) => ({ id: npc.name, x: npc.x, y: npc.y, sprite: npc.sprite })),
    triggers: map.triggers.map((trigger) => ({ ...trigger, id: trigger.name })),
    onNearbyChange: (npcId) => {
      dialog.nearby = npcId
    },
    onInteract: (npcId) => {
      const dialogId = dialogByNpc.get(npcId)
      if (dialogId) dialog.open(dialogId)
    },
    onTrigger: (zoneId) => {
      const trigger = map.triggers.find((t) => t.name === zoneId)
      if (trigger) world.goTo(trigger.target, trigger.spawn)
    },
  })
  engine.start()
})

watch(
  () => dialog.isOpen || journal.isOpen,
  (paused) => {
    engine?.setPaused(paused)
  },
)

onBeforeUnmount(() => {
  engine?.dispose()
  dialog.reset()
  journal.close()
})
</script>

<template>
  <div class="fade-in relative h-full w-full">
    <canvas ref="canvas" class="block h-full w-full" />
    <p
      v-if="dialog.nearby && !dialog.isOpen && !journal.isOpen"
      class="absolute bottom-8 left-1/2 -translate-x-1/2 rounded bg-black/70 px-4 py-2 text-sm"
    >
      <span class="text-glow font-bold">E</span> · Falar
    </p>
  </div>
</template>
