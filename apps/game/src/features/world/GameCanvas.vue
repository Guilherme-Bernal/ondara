<script setup lang="ts">
import { Engine } from '@ondara/engine'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { useJournalStore } from '../journal/stores/journal'
import { useLabStore } from '../lab/stores/lab'
import { useWorldStore } from './stores/world'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const dialog = useDialogStore()
const journal = useJournalStore()
const lab = useLabStore()
const world = useWorldStore()
const { map } = world
const interactables = [...map.npcs, ...map.readables]
const dialogById = new Map(interactables.map((item) => [item.name, item.dialog]))
const readableIds = new Set(map.readables.map((item) => item.name))
let engine: Engine | undefined

onMounted(() => {
  if (!canvas.value) return
  engine = new Engine({
    canvas: canvas.value,
    map,
    spawn: world.spawn,
    npcs: [
      ...map.npcs.map((npc) => ({ id: npc.name, x: npc.x, y: npc.y, sprite: npc.sprite })),
      ...map.readables.map((item) => ({ id: item.name, x: item.x, y: item.y, visible: false })),
    ],
    triggers: map.triggers.map((trigger) => ({ ...trigger, id: trigger.name })),
    onNearbyChange: (npcId) => {
      dialog.nearby = npcId
    },
    onInteract: (npcId) => {
      const dialogId = dialogById.get(npcId)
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
  () => dialog.isOpen || journal.isOpen || lab.isOpen,
  (paused) => {
    engine?.setPaused(paused)
  },
)

onBeforeUnmount(() => {
  engine?.dispose()
  dialog.reset()
  journal.close()
  lab.close()
})
</script>

<template>
  <div class="fade-in relative h-full w-full">
    <canvas ref="canvas" class="block h-full w-full" />
    <p
      v-if="dialog.nearby && !dialog.isOpen && !journal.isOpen && !lab.isOpen"
      class="absolute bottom-8 left-1/2 -translate-x-1/2 rounded bg-black/70 px-4 py-2 text-sm"
    >
      <span class="text-glow font-bold">E</span> ·
      {{ readableIds.has(dialog.nearby) ? 'Examinar' : 'Falar' }}
    </p>
  </div>
</template>
