<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { cards } from './cards'
import CardView from './CardView.vue'
import { useJournalStore } from './stores/journal'

const journal = useJournalStore()

function onKeydown(event: KeyboardEvent): void {
  if (event.code === 'Escape' || event.code === 'KeyJ') journal.close()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <section class="absolute inset-0 z-20 overflow-y-auto bg-black/85 p-10 backdrop-blur-md">
    <header class="mx-auto mb-8 flex max-w-5xl items-baseline justify-between">
      <h2 class="text-glow text-3xl font-bold tracking-widest">DIÁRIO</h2>
      <p class="text-sm text-slate-400">
        {{ journal.collected.length }} de {{ cards.size }} cartas · J ou Esc para fechar
      </p>
    </header>
    <div class="mx-auto flex max-w-5xl flex-wrap gap-6">
      <template v-for="[id, card] in cards" :key="id">
        <CardView v-if="journal.has(id)" :card="card" />
        <div
          v-else
          class="flex h-72 w-52 items-center justify-center rounded-xl border-2 border-dashed border-slate-700 text-4xl text-slate-700"
        >
          ?
        </div>
      </template>
    </div>
  </section>
</template>
