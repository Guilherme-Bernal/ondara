<script setup lang="ts">
import DialogBox from '../features/dialog/DialogBox.vue'
import { useDialogStore } from '../features/dialog/stores/dialog'
import { useGameStore } from '../features/game/stores/game'
import GameCanvas from '../features/world/GameCanvas.vue'

const game = useGameStore()
const dialog = useDialogStore()
</script>

<template>
  <main class="relative flex h-full flex-col items-center justify-center gap-8">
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
      <GameCanvas />
      <DialogBox v-if="dialog.isOpen" />
      <button
        class="absolute top-4 left-4 rounded bg-black/50 px-3 py-1 text-sm"
        @click="game.backToTitle()"
      >
        Voltar
      </button>
    </template>
  </main>
</template>
