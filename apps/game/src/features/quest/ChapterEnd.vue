<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { useGameStore } from '../game/stores/game'
import { cards } from '../journal/cards'
import { useJournalStore } from '../journal/stores/journal'
import { useQuestStore } from './stores/quest'

const quest = useQuestStore()
const journal = useJournalStore()
const game = useGameStore()

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (['Escape', 'Enter', 'Space'].includes(event.code)) {
    event.preventDefault()
    quest.dismiss()
  }
}

function leave(): void {
  quest.dismiss()
  game.backToTitle()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <section
    class="fade-in absolute inset-0 z-30 flex items-center justify-center bg-black/90 p-6 backdrop-blur-md"
    role="dialog"
    aria-label="Fim do capítulo"
  >
    <div class="pixel-box w-full max-w-xl p-8 text-center font-mono">
      <p class="text-aurora mb-2 text-xs tracking-widest">FIM DO CAPÍTULO 1</p>
      <h2 class="text-glow mb-4 text-3xl font-bold tracking-widest">O VALE</h2>
      <p class="mb-4 font-sans leading-relaxed text-slate-300">
        Os tutores abriram o portão. Além do Vale, a Grande Onda está instável, e a viagem do
        aprendiz começa agora. O Ket vai junto.
      </p>
      <p class="mb-6 text-sm">
        Cartas no diário:
        <span class="text-glow font-bold">{{ journal.collected.length }} / {{ cards.size }}</span>
      </p>
      <div class="flex flex-wrap justify-center gap-3">
        <button class="pixel-btn px-5 py-2 text-sm" @click="quest.dismiss()">
          Continuar explorando
        </button>
        <button class="pixel-btn px-5 py-2 text-sm" @click="leave()">Voltar ao título</button>
      </div>
      <p class="mt-5 font-sans text-xs text-slate-500">A próxima parte da história vem em breve.</p>
    </div>
  </section>
</template>
