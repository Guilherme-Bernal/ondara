<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'

import { BIG_FLIPS, GUESS_FLIPS, BET_ROUNDS, LEVELS, RANGES, SMALL_FLIPS } from './levels'
import { useCoinStore } from './stores/coin'

const coin = useCoinStore()

const face = computed(() => {
  if (coin.lastFace === 'cara') return 'CARA'
  if (coin.lastFace === 'coroa') return 'COROA'
  return '?'
})
const samplePercent = computed(() =>
  coin.sample ? Math.round((coin.sample.heads / coin.sample.total) * 100) : 0,
)
const lastStage = computed(() => coin.levelIndex + 1 >= LEVELS.length)

function primary(): void {
  if (coin.levelDone) coin.next()
  else if (coin.level?.kind === 'qubit') coin.lock()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  const kind = coin.level?.kind
  if (event.code === 'Escape') {
    coin.close()
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    primary()
  } else if (event.code === 'ArrowLeft' && kind === 'qubit') {
    coin.setDegrees(coin.degrees - 5)
  } else if (event.code === 'ArrowRight' && kind === 'qubit') {
    coin.setDegrees(coin.degrees + 5)
  } else if (event.code === 'KeyF' && kind === 'qubit') {
    coin.flipQuantumCoin()
  } else if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
    const n = Number(event.code.slice(5)) - 1
    if (kind === 'guess' || kind === 'bet') {
      if (n === 0) (kind === 'guess' ? coin.guess : coin.bet)('cara')
      if (n === 1) (kind === 'guess' ? coin.guess : coin.bet)('coroa')
    } else if (kind === 'law') {
      coin.choose(n)
    }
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
  <section
    class="fade-in absolute inset-0 z-20 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    role="dialog"
    aria-label="A moeda do Bit"
  >
    <div class="pixel-box flex w-full max-w-4xl flex-col gap-5 p-5 font-mono md:flex-row md:p-6">
      <div class="flex shrink-0 flex-col items-center gap-3 md:w-56">
        <p class="text-aurora text-xs tracking-widest">A MOEDA DO BIT</p>
        <div
          class="flex h-32 w-32 items-center justify-center rounded-full border-4 border-black text-sm font-bold tracking-widest"
          :class="
            coin.lastFace === undefined
              ? 'bg-slate-700 text-slate-300'
              : coin.lastFace === 'cara'
                ? 'bg-amber-400 text-amber-950'
                : 'bg-indigo-400 text-indigo-950'
          "
          :aria-label="`Última face: ${face}`"
        >
          {{ face }}
        </div>
        <p class="text-xs text-slate-400">Etapa {{ coin.levelIndex + 1 }} / {{ LEVELS.length }}</p>
        <div class="flex gap-1">
          <span
            v-for="(l, i) in LEVELS"
            :key="l.id"
            class="h-2 w-8"
            :class="
              coin.completed.includes(l.id)
                ? 'bg-aurora'
                : i === coin.levelIndex
                  ? 'bg-slate-400'
                  : 'bg-slate-700'
            "
          />
        </div>
      </div>

      <div v-if="coin.level" class="flex min-w-0 flex-1 flex-col gap-4">
        <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
          {{ coin.level.title }}
        </h2>
        <div class="flex flex-col gap-2 font-sans text-sm leading-relaxed text-slate-300">
          <p v-for="line in coin.level.lesson" :key="line">{{ line }}</p>
        </div>
        <p class="text-aurora text-sm">▸ {{ coin.level.goal }}</p>

        <div v-if="coin.level.kind === 'guess'" class="flex flex-col items-center gap-3">
          <div class="flex gap-3">
            <button
              class="pixel-btn px-5 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.guess('cara')"
            >
              Cara (1)
            </button>
            <button
              class="pixel-btn px-5 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.guess('coroa')"
            >
              Coroa (2)
            </button>
          </div>
          <p class="text-xs text-slate-400">
            Lançamentos: {{ coin.flips }} / {{ GUESS_FLIPS }} · Acertos: {{ coin.hits }}
          </p>
        </div>

        <div v-else-if="coin.level.kind === 'law'" class="flex flex-col items-center gap-3">
          <div class="flex flex-wrap justify-center gap-2">
            <button
              v-for="(range, i) in RANGES"
              :key="range.label"
              class="pixel-btn px-3 py-2 text-xs"
              :class="{ 'border-glow! bg-indigo-950!': coin.pick === i }"
              :disabled="coin.levelDone"
              @click="coin.choose(i)"
            >
              {{ range.label }} ({{ i + 1 }})
            </button>
          </div>
          <div class="flex gap-3">
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.launch(SMALL_FLIPS)"
            >
              Lançar {{ SMALL_FLIPS }}
            </button>
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.launch(BIG_FLIPS)"
            >
              Lançar {{ BIG_FLIPS }}
            </button>
          </div>
          <div v-if="coin.sample" class="w-full max-w-sm">
            <div class="pixel-bar">
              <div class="bg-aurora" :style="{ width: `${String(samplePercent)}%` }" />
            </div>
            <p class="mt-1 text-center text-xs text-slate-400">
              {{ coin.sample.heads }} caras em {{ coin.sample.total }} · {{ samplePercent }}%
            </p>
          </div>
        </div>

        <div v-else-if="coin.level.kind === 'qubit'" class="flex flex-col items-center gap-3">
          <label class="flex w-full max-w-sm flex-col gap-1 text-xs text-slate-300">
            Ângulo do qubit: <span class="text-glow font-bold">{{ coin.degrees }}°</span>
            <input
              type="range"
              min="0"
              max="180"
              step="5"
              :value="coin.degrees"
              :disabled="coin.levelDone"
              @input="coin.setDegrees(Number(($event.target as HTMLInputElement).value))"
            />
          </label>
          <div class="w-full max-w-sm">
            <div class="pixel-bar">
              <div class="bg-aurora" :style="{ width: `${String(coin.chance)}%` }" />
            </div>
            <p class="mt-1 text-center text-xs text-slate-400">
              Chance de cara: <span class="text-glow font-bold">{{ coin.chance }}%</span>
              <template v-if="coin.target && !coin.levelDone">
                · Pedido: <span class="text-aurora font-bold">{{ coin.target.chance }}%</span>
              </template>
            </p>
          </div>
          <div class="flex gap-3">
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.flipQuantumCoin()"
            >
              Lançar (F)
            </button>
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.lock()"
            >
              Fixar a moeda (Enter)
            </button>
          </div>
          <p class="text-xs text-slate-400">
            Caras: {{ coin.tally.cara }} · Coroas: {{ coin.tally.coroa }} · ← → giram o ângulo
          </p>
        </div>

        <div v-else class="flex flex-col items-center gap-3">
          <p class="text-sm">
            Fichas: <span class="text-glow font-bold">{{ coin.chips }}</span> · Rodada
            {{ coin.flips }} / {{ BET_ROUNDS }}
          </p>
          <div class="flex gap-3">
            <button
              class="pixel-btn px-5 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.bet('cara')"
            >
              Apostar cara (1)
            </button>
            <button
              class="pixel-btn px-5 py-2 text-sm"
              :disabled="coin.levelDone"
              @click="coin.bet('coroa')"
            >
              Apostar coroa (2)
            </button>
          </div>
        </div>

        <p
          v-if="coin.message"
          class="font-sans text-sm leading-relaxed"
          :class="{
            'text-emerald-300': coin.tone === 'good',
            'text-rose-300': coin.tone === 'bad',
            'text-slate-200': coin.tone === 'neutral',
          }"
        >
          {{ coin.message }}
        </p>
        <p v-if="coin.levelDone && coin.earned > 0" class="text-glow text-sm font-bold">
          +{{ coin.earned }} quantas!
        </p>
        <button
          v-if="coin.levelDone"
          class="pixel-btn self-end px-4 py-2 text-sm"
          @click="coin.next()"
        >
          {{ lastStage ? 'Concluir (Enter)' : 'Próxima etapa (Enter)' }}
        </button>
        <p class="mt-auto text-xs text-slate-500">
          Teclas 1, 2 e 3 escolhem · Esc sai e guarda o progresso
        </p>
      </div>
    </div>
  </section>
</template>
