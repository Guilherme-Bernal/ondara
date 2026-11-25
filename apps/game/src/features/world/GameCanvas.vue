<script setup lang="ts">
import { Engine } from '@ondara/engine'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { audio } from '../audio'
import { useBinaryStore } from '../binary/stores/binary'
import { useCoinStore } from '../coin/stores/coin'
import { useFishingStore } from '../fishing/stores/fishing'
import { useGardenStore } from '../garden/stores/garden'
import { useMarketStore } from '../market/stores/market'
import { useGameStore } from '../game/stores/game'
import { useJournalStore } from '../journal/stores/journal'
import { useLabStore } from '../lab/stores/lab'
import { useQuestStore } from '../quest/stores/quest'
import { useWorldStore } from './stores/world'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const dialog = useDialogStore()
const journal = useJournalStore()
const lab = useLabStore()
const binary = useBinaryStore()
const coin = useCoinStore()
const fishing = useFishingStore()
const garden = useGardenStore()
const market = useMarketStore()
const game = useGameStore()
const quest = useQuestStore()
const world = useWorldStore()
const { map } = world
const interactables = [...map.npcs, ...map.readables]
const dialogById = new Map(interactables.map((item) => [item.name, item.dialog]))
const readableIds = new Set(map.readables.map((item) => item.name))
const mountedMapId = world.mapId
const SAVE_EVERY_MS = 2000
const HERO_EVERY_MS = 200
let engine: Engine | undefined
let stepCount = 0
let saveTimer: ReturnType<typeof setInterval> | undefined
let heroTimer: ReturnType<typeof setInterval> | undefined

/** Guarda onde o herói está (só se o mapa ainda é o mesmo deste canvas). */
function savePosition(): void {
  if (engine && world.mapId === mountedMapId) world.savePosition(engine.getPosition())
}

onMounted(() => {
  if (!canvas.value) return
  engine = new Engine({
    canvas: canvas.value,
    map,
    spawn: world.spawn,
    pet: journal.has('ket'),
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
    onStep: () => {
      audio.sfx('step', stepCount++)
    },
    onTrigger: (zoneId) => {
      const trigger = map.triggers.find((t) => t.name === zoneId)
      if (trigger) world.goTo(trigger.target, trigger.spawn)
    },
  })
  engine.start()
  saveTimer = setInterval(savePosition, SAVE_EVERY_MS)
  heroTimer = setInterval(() => {
    if (engine) world.setHero(engine.getPosition())
  }, HERO_EVERY_MS)
  window.addEventListener('pagehide', savePosition)
})

watch(
  () =>
    dialog.isOpen ||
    journal.isOpen ||
    lab.isOpen ||
    binary.isOpen ||
    coin.isOpen ||
    fishing.isOpen ||
    garden.isOpen ||
    market.isOpen ||
    game.paused ||
    quest.ending,
  (paused) => {
    engine?.setPaused(paused)
  },
)

watch(
  () => journal.has('ket'),
  (awake) => {
    engine?.setPet(awake)
  },
)

onBeforeUnmount(() => {
  clearInterval(saveTimer)
  clearInterval(heroTimer)
  window.removeEventListener('pagehide', savePosition)
  savePosition()
  engine?.dispose()
  dialog.reset()
  journal.close()
  lab.close()
  binary.close()
  coin.close()
  fishing.close()
  garden.close()
  market.close()
})
</script>

<template>
  <div class="fade-in relative h-full w-full">
    <canvas ref="canvas" class="block h-full w-full" />
    <p
      v-if="
        dialog.nearby &&
        !dialog.isOpen &&
        !journal.isOpen &&
        !lab.isOpen &&
        !binary.isOpen &&
        !coin.isOpen &&
        !fishing.isOpen &&
        !garden.isOpen &&
        !market.isOpen &&
        !game.paused &&
        !quest.ending
      "
      class="absolute bottom-8 left-1/2 -translate-x-1/2 rounded bg-black/70 px-4 py-2 text-sm"
    >
      <span class="text-glow font-bold">E</span> ·
      {{ readableIds.has(dialog.nearby) ? 'Examinar' : 'Falar' }}
    </p>
  </div>
</template>
