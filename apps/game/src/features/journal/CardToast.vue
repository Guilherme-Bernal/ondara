<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import { cards } from './cards'
import { useJournalStore } from './stores/journal'

const SHOW_MS = 4000

const journal = useJournalStore()
const visible = ref(false)
const name = computed(() => cards.get(journal.lastCollected ?? '')?.name)
let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => journal.lastCollected,
  (id) => {
    if (id === undefined) return
    visible.value = true
    clearTimeout(timer)
    timer = setTimeout(() => {
      visible.value = false
    }, SHOW_MS)
  },
)

onBeforeUnmount(() => {
  clearTimeout(timer)
})
</script>

<template>
  <p
    v-if="visible && name"
    class="border-glow/60 absolute top-4 right-4 z-30 rounded border bg-black/80 px-4 py-2 text-sm"
    role="status"
  >
    <span class="text-glow font-bold">Nova carta:</span> {{ name }} · abra o diário com J
  </p>
</template>
