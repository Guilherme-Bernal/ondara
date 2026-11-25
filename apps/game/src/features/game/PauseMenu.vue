<script setup lang="ts">
import { useJournalStore } from '../journal/stores/journal'
import { useGameStore } from './stores/game'

const game = useGameStore()
const journal = useJournalStore()

function openJournal(): void {
  game.paused = false
  journal.toggle()
}
</script>

<template>
  <section
    class="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-md"
    role="dialog"
    aria-label="Menu de pausa"
  >
    <div class="pixel-box w-72 p-6 text-center font-mono">
      <h2 class="text-glow mb-5 text-xl font-bold tracking-widest">PAUSA</h2>
      <div class="flex flex-col gap-3">
        <button class="pixel-btn px-4 py-2 text-sm" autofocus @click="game.togglePause()">
          Continuar
        </button>
        <button class="pixel-btn px-4 py-2 text-sm" @click="openJournal()">Diário (J)</button>
        <button class="pixel-btn px-4 py-2 text-sm" @click="game.backToTitle()">
          Voltar ao título
        </button>
      </div>
      <p class="mt-5 font-sans text-xs text-slate-500">O jogo salva sozinho. Esc volta ao jogo.</p>
    </div>
  </section>
</template>
