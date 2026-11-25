<script setup lang="ts">
import type { Card } from '@ondara/content'
import { ref } from 'vue'

defineProps<{ card: Card }>()

const flipped = ref(false)

const RARITY = {
  common: { label: 'Comum', border: 'border-slate-400', text: 'text-slate-300' },
  rare: { label: 'Rara', border: 'border-glow', text: 'text-glow' },
  legendary: { label: 'Lendária', border: 'border-amber-400', text: 'text-amber-300' },
} as const

const KIND = { historical: 'Histórico', fiction: 'Ficção do jogo' } as const
</script>

<template>
  <button
    type="button"
    class="card h-72 w-52 cursor-pointer text-left"
    :class="{ flipped }"
    :aria-label="`Carta ${card.name}. Clique para virar.`"
    @click="flipped = !flipped"
  >
    <div class="card-inner">
      <div
        class="card-face flex flex-col justify-between border-2 bg-slate-950 p-4"
        :class="RARITY[card.rarity].border"
      >
        <p class="text-xs font-bold tracking-widest uppercase" :class="RARITY[card.rarity].text">
          {{ RARITY[card.rarity].label }}
        </p>
        <div class="text-center">
          <div
            class="from-aurora to-glow mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br text-5xl font-bold text-white"
          >
            {{ card.name.charAt(0) }}
          </div>
          <p class="text-lg leading-tight font-bold">{{ card.name }}</p>
          <p v-if="card.lifespan" class="text-xs text-slate-400">{{ card.lifespan }}</p>
        </div>
        <div>
          <p class="text-sm text-slate-300">{{ card.tagline }}</p>
          <p class="mt-1 text-[10px] tracking-wider text-slate-500 uppercase">
            {{ KIND[card.kind] }}
          </p>
        </div>
      </div>
      <div
        class="card-face card-back flex flex-col justify-between border-2 bg-slate-900 p-4"
        :class="RARITY[card.rarity].border"
      >
        <p class="text-sm leading-relaxed">{{ card.text }}</p>
        <p class="text-[10px] tracking-wider text-slate-500 uppercase">{{ KIND[card.kind] }}</p>
      </div>
    </div>
  </button>
</template>

<style scoped>
.card {
  perspective: 800px;
}
.card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.5s;
}
.flipped .card-inner {
  transform: rotateY(180deg);
}
.card-face {
  position: absolute;
  inset: 0;
  border-radius: 0.75rem;
  backface-visibility: hidden;
}
.card-back {
  transform: rotateY(180deg);
}
</style>
