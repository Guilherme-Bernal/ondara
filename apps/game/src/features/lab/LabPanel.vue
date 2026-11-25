<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { GATES, LEVELS, TEXTS, type GateName } from './levels'
import { useLabStore } from './stores/lab'

const GATE_KEYS: Readonly<Record<string, GateName>> = { KeyX: 'X', KeyH: 'H', KeyZ: 'Z' }
/** Abaixo disso a probabilidade conta como zero e a fase deixa de fazer sentido. */
const MIN_PROBABILITY = 1e-6
const DIAL_RADIUS = 30

const lab = useLabStore()
const showHint = ref(false)

const text = computed(() => TEXTS[lab.level?.id ?? ''])
const probabilityOne = computed(() => lab.state.probabilityOfOne(0))
const probabilityZero = computed(() => 1 - probabilityOne.value)

/** Fase do |1> em relação ao |0>, em radianos, ou undefined se o qubit está só de um lado. */
const phase = computed(() => {
  const a0 = lab.state.amplitude(0)
  const a1 = lab.state.amplitude(1)
  if (lab.state.probability(0) < MIN_PROBABILITY || lab.state.probability(1) < MIN_PROBABILITY) {
    return undefined
  }
  return Math.atan2(a1.im * a0.re - a1.re * a0.im, a1.re * a0.re + a1.im * a0.im)
})
const pointer = computed(() => {
  const angle = phase.value ?? 0
  return {
    x: 40 + DIAL_RADIUS * Math.cos(angle),
    y: 40 - DIAL_RADIUS * Math.sin(angle),
  }
})

const percent = (value: number): string => `${String(Math.round(value * 100))}%`
const finished = computed(() => lab.opening?.success === true && lab.allDone)

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    lab.close()
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    if (lab.opening) lab.proceed()
    else lab.openBox()
  } else if (event.code === 'Backspace') {
    lab.undo()
  } else {
    const gate = GATE_KEYS[event.code]
    if (gate) lab.apply(gate)
  }
}

watch(
  () => lab.levelIndex,
  () => {
    showHint.value = false
  },
)
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <section
    v-if="lab.level && text"
    class="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/85 p-6 backdrop-blur-md"
    role="dialog"
    aria-label="Laboratório do Ket"
  >
    <div class="border-aurora/60 w-full max-w-3xl rounded-xl border-2 bg-black/80 p-6">
      <header class="mb-4 flex items-baseline justify-between gap-4">
        <h2 class="text-glow text-2xl font-bold tracking-widest">A CAIXA DO KET</h2>
        <nav class="flex gap-2" aria-label="Fases">
          <button
            v-for="(level, index) in LEVELS"
            :key="level.id"
            class="h-8 w-8 rounded border text-sm font-bold disabled:opacity-30"
            :class="
              index === lab.levelIndex
                ? 'border-glow bg-glow/20 text-glow'
                : lab.completed.includes(level.id)
                  ? 'border-aurora text-aurora'
                  : 'border-slate-600 text-slate-400'
            "
            :disabled="!lab.isUnlocked(index)"
            @mousedown.prevent
            @click="lab.select(index)"
          >
            {{ index + 1 }}
          </button>
        </nav>
      </header>

      <h3 class="mb-1 text-lg font-semibold">{{ text.title }}</h3>
      <p class="mb-4 leading-relaxed text-slate-300">{{ text.story }}</p>
      <p class="mb-4 text-sm">
        <span class="text-glow font-bold">Objetivo:</span> {{ text.goal }}
        <span v-if="lab.goalMet && !lab.opening" class="ml-2 text-emerald-300">✓ pronto</span>
      </p>

      <div class="mb-5 flex flex-wrap items-center gap-6">
        <div class="min-w-64 flex-1 space-y-3" aria-label="Chances do Ket">
          <div>
            <p class="mb-1 text-sm text-slate-400">|0⟩ dormindo · {{ percent(probabilityZero) }}</p>
            <div class="h-4 rounded bg-slate-800">
              <div
                class="bg-aurora h-4 rounded transition-all"
                :style="{ width: percent(probabilityZero) }"
              />
            </div>
          </div>
          <div>
            <p class="mb-1 text-sm text-slate-400">|1⟩ acordado · {{ percent(probabilityOne) }}</p>
            <div class="h-4 rounded bg-slate-800">
              <div
                class="bg-glow h-4 rounded transition-all"
                :style="{ width: percent(probabilityOne) }"
              />
            </div>
          </div>
        </div>
        <figure class="text-center">
          <svg width="80" height="80" viewBox="0 0 80 80" role="img" aria-label="Ponteiro da fase">
            <circle cx="40" cy="40" r="30" fill="none" stroke="#334155" stroke-width="2" />
            <line x1="40" y1="40" x2="70" y2="40" stroke="#334155" stroke-dasharray="2 3" />
            <template v-if="phase !== undefined">
              <line
                x1="40"
                y1="40"
                :x2="pointer.x"
                :y2="pointer.y"
                stroke="#5ee1ff"
                stroke-width="3"
                stroke-linecap="round"
              />
              <circle :cx="pointer.x" :cy="pointer.y" r="4" fill="#5ee1ff" />
            </template>
          </svg>
          <figcaption class="text-xs text-slate-400">
            {{ phase === undefined ? 'fase: só um lado' : 'fase' }}
          </figcaption>
        </figure>
      </div>

      <div v-if="!lab.opening" class="mb-4">
        <div class="mb-3 flex flex-wrap gap-3">
          <button
            v-for="name in lab.level.gates"
            :key="name"
            class="border-aurora/60 hover:bg-aurora/20 rounded border px-4 py-2 text-left"
            @mousedown.prevent
            @click="lab.apply(name)"
          >
            <span class="text-glow text-lg font-bold">{{ name }}</span>
            <span class="block text-xs text-slate-400">{{ GATES[name].label }}</span>
          </button>
        </div>
        <p class="mb-3 min-h-6 text-sm text-slate-300">
          Portas aplicadas:
          <span v-if="lab.applied.length === 0" class="text-slate-500">nenhuma</span>
          <span v-else class="text-glow font-mono">{{ lab.applied.join(' → ') }}</span>
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <button
            class="bg-aurora rounded px-5 py-2 font-semibold text-white hover:brightness-110"
            @mousedown.prevent
            @click="lab.openBox()"
          >
            Abrir a caixa
          </button>
          <button
            class="rounded border border-slate-600 px-3 py-2 text-sm"
            @mousedown.prevent
            @click="lab.undo()"
          >
            Desfazer
          </button>
          <button
            class="rounded border border-slate-600 px-3 py-2 text-sm"
            @mousedown.prevent
            @click="lab.reset()"
          >
            Recomeçar
          </button>
          <button
            class="ml-auto text-sm text-slate-400 underline"
            @mousedown.prevent
            @click="showHint = !showHint"
          >
            Dica
          </button>
        </div>
        <p v-if="showHint" class="mt-3 text-sm text-amber-200">{{ text.hint }}</p>
      </div>

      <div v-else class="mb-4 rounded border border-slate-700 bg-black/50 p-4">
        <p class="mb-2 font-semibold">
          A caixa abriu:
          <span class="text-glow">
            {{ lab.opening.outcome === 1 ? '1 · acordado' : '0 · dormindo' }}
          </span>
        </p>
        <p class="mb-2 text-sm text-slate-300">
          Em {{ lab.opening.samples }} caixas idênticas, {{ lab.opening.ones }} deram 1 e
          {{ lab.opening.samples - lab.opening.ones }} deram 0.
        </p>
        <p class="mb-3" :class="lab.opening.success ? 'text-emerald-300' : 'text-amber-200'">
          {{ lab.opening.success ? text.success : text.failure }}
        </p>
        <p v-if="finished" class="text-glow mb-3 text-sm">
          Todas as fases concluídas! Veja as cartas novas no diário (J), incluindo a do Ket.
        </p>
        <button
          class="bg-aurora rounded px-5 py-2 font-semibold text-white hover:brightness-110"
          @mousedown.prevent
          @click="lab.proceed()"
        >
          {{ lab.opening.success ? (finished ? 'Fechar' : 'Próxima fase') : 'Tentar de novo' }}
        </button>
      </div>

      <p class="text-xs text-slate-500">
        Teclas: X, H, Z aplicam portas · Backspace desfaz · Enter abre a caixa · Esc sai
      </p>
    </div>
  </section>
</template>
