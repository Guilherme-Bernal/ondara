<script setup lang="ts">
import { useQuestStore } from './stores/quest'

const quest = useQuestStore()
</script>

<template>
  <p
    class="pixel-box absolute top-4 left-1/2 z-10 max-w-xl -translate-x-1/2 px-4 py-2 text-center font-mono text-sm"
    aria-live="polite"
  >
    <span class="text-aurora mr-2 font-bold">▸ OBJETIVO</span>
    <span class="font-sans">{{ quest.objective }}</span>
  </p>
</template>
