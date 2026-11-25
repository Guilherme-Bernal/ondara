<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import DialogBox from '../features/dialog/DialogBox.vue'
import { useDialogStore } from '../features/dialog/stores/dialog'
import { useGameStore } from '../features/game/stores/game'
import CardToast from '../features/journal/CardToast.vue'
import LabPanel from '../features/lab/LabPanel.vue'
import { useLabStore } from '../features/lab/stores/lab'
import JournalPanel from '../features/journal/JournalPanel.vue'
import { useJournalStore } from '../features/journal/stores/journal'
import GameCanvas from '../features/world/GameCanvas.vue'
import { useWorldStore } from '../features/world/stores/world'

const game = useGameStore()
const dialog = useDialogStore()
const journal = useJournalStore()
const lab = useLabStore()
const world = useWorldStore()

function backToTitle(): void {
  lab.close()
  game.backToTitle()
  world.reset()
}

function onKeydown(event: KeyboardEvent): void {
  if (
    event.code === 'KeyJ' &&
    !event.repeat &&
    game.phase === 'playing' &&
    !dialog.isOpen &&
    !lab.isOpen
  ) {
    journal.toggle()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <main class="relative flex h-full flex-col items-center justify-center gap-8 overflow-hidden">
    <template v-if="game.phase === 'title'">
      <h1 class="text-glow text-6xl font-bold tracking-widest">ONDARA</h1>
      <p class="text-aurora">Um mundo em superposição.</p>
      <button
        class="bg-aurora rounded px-8 py-3 font-semibold text-white hover:brightness-110"
        @click="game.start()"
      >
        Começar
      </button>
    </template>
    <template v-else>
      <GameCanvas :key="world.mapId" />
      <DialogBox v-if="dialog.isOpen" />
      <JournalPanel v-if="journal.isOpen" />
      <LabPanel v-if="lab.isOpen" />
      <CardToast />
      <div class="absolute top-4 left-4 z-10 flex gap-2">
        <button class="rounded bg-black/50 px-3 py-1 text-sm" @click="backToTitle()">Voltar</button>
        <button class="rounded bg-black/50 px-3 py-1 text-sm" @click="journal.toggle()">
          Diário (J)
        </button>
      </div>
    </template>
  </main>
</template>
