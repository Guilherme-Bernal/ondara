<script setup lang="ts">
import { useGameStore } from '../features/game/stores/game'

const game = useGameStore()
</script>

<template>
  <main class="flex h-full flex-col items-center justify-center gap-8">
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
      <p>O mundo ainda está sendo desenhado...</p>
      <button class="underline" @click="game.backToTitle()">Voltar</button>
    </template>
  </main>
</template>
