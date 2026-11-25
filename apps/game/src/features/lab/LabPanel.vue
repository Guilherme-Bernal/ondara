<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { ASLEEP, AWAKE, SPRITE_HEIGHT, SPRITE_WIDTH } from './ket-sprite'
import { GATES, LEVELS, TEXTS, type GateName } from './levels'
import { useLabStore } from './stores/lab'

const GATE_KEYS: Readonly<Record<string, GateName>> = { KeyX: 'X', KeyH: 'H', KeyZ: 'Z' }
/** Abaixo disso a probabilidade conta como zero e a fase deixa de fazer sentido. */
const MIN_PROBABILITY = 1e-6
const DIAL_RADIUS = 30
const PIXEL = 14
const COLORS: Readonly<Record<string, string>> = {
  k: '#7c5cff',
  o: '#d9ceff',
  e: '#5ee1ff',
  p: '#ff9ec7',
}

const INTRO = [
  {
    title: 'O Ket é um qubit',
    text: 'Um bit comum é 0 ou 1. O Ket, que é um qubit, pode estar dormindo (0), acordado (1) ou nos dois ao mesmo tempo, em superposição. Quando ele está nos dois, você vê um fantasma duplo.',
  },
  {
    title: 'As barras são chances',
    text: 'Você nunca escolhe o resultado. As barras mostram a chance de cada lado, e o seu trabalho é mexer nessas chances com as portas.',
  },
  {
    title: 'Portas e a caixa',
    text: 'Cada porta é um botão que muda o Ket. Quando as barras estiverem como o objetivo pede, abra a caixa: isso é a medição, e o Ket decide de verdade, sorteando pelas chances.',
  },
] as const

const lab = useLabStore()
const showHint = ref(false)
/** Página da introdução, ou -1 quando ela está fechada. Abre sozinha na primeira vez. */
const intro = ref(lab.completed.length === 0 ? 0 : -1)

const text = computed(() => TEXTS[lab.level?.id ?? ''])
const probabilityOne = computed(() => lab.state.probabilityOfOne(0))
const probabilityZero = computed(() => 1 - probabilityOne.value)
const introPage = computed(() => INTRO[intro.value])

const status = computed(() => {
  if (probabilityOne.value > 1 - MIN_PROBABILITY) return 'acordado'
  if (probabilityOne.value < MIN_PROBABILITY) return 'dormindo'
  return 'em superposição'
})

const coach = computed(() => {
  if (lab.opening) return ''
  if (lab.goalMet) return 'Pronto! As chances estão como o objetivo pede. Agora abra a caixa.'
  if (lab.applied.length === 0) return text.value?.start ?? ''
  return 'Ainda não é o objetivo. Olhe as barras e continue, ou desfaça a última porta.'
})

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

function nextIntro(): void {
  intro.value = intro.value + 1 < INTRO.length ? intro.value + 1 : -1
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    lab.close()
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    if (intro.value >= 0) nextIntro()
    else if (lab.opening) lab.proceed()
    else lab.openBox()
  } else if (intro.value < 0 && event.code === 'Backspace') {
    lab.undo()
  } else if (intro.value < 0) {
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
    <div class="pixel-box w-full max-w-3xl p-6 font-mono">
      <header class="mb-4 flex items-center justify-between gap-4">
        <h2 class="text-glow text-xl font-bold tracking-widest">A CAIXA DO KET</h2>
        <div class="flex items-center gap-2">
          <nav class="flex gap-2" aria-label="Fases">
            <button
              v-for="(level, index) in LEVELS"
              :key="level.id"
              class="pixel-btn h-9 w-9 text-sm font-bold"
              :class="
                index === lab.levelIndex
                  ? 'border-glow text-glow'
                  : lab.completed.includes(level.id)
                    ? 'text-emerald-300'
                    : 'text-slate-400'
              "
              :disabled="!lab.isUnlocked(index)"
              :title="`Fase ${String(index + 1)}`"
              @mousedown.prevent
              @click="lab.select(index)"
            >
              {{ index + 1 }}
            </button>
          </nav>
          <button
            class="pixel-btn h-9 w-9 text-sm font-bold text-amber-200"
            title="Como funciona"
            @mousedown.prevent
            @click="intro = 0"
          >
            ?
          </button>
        </div>
      </header>

      <div v-if="introPage" class="border-glow/70 bg-black/60 mb-2 border-2 p-5">
        <p class="text-aurora mb-1 text-xs">COMO FUNCIONA · {{ intro + 1 }}/{{ INTRO.length }}</p>
        <h3 class="text-glow mb-2 text-lg font-bold">{{ introPage.title }}</h3>
        <p class="mb-4 leading-relaxed">{{ introPage.text }}</p>
        <div class="flex gap-3">
          <button class="pixel-btn px-4 py-2 text-sm" @mousedown.prevent @click="nextIntro()">
            {{ intro + 1 < INTRO.length ? 'Próximo ▸' : 'Entendi, vamos lá' }}
          </button>
          <button class="text-sm text-slate-400 underline" @mousedown.prevent @click="intro = -1">
            Pular
          </button>
        </div>
      </div>

      <template v-else>
        <h3 class="mb-1 text-lg font-semibold">{{ text.title }}</h3>
        <p class="mb-3 font-sans leading-relaxed text-slate-300">{{ text.story }}</p>
        <p class="mb-3 text-sm">
          <span class="text-glow mr-2 font-bold">OBJETIVO:</span>
          <span class="font-sans"> {{ text.goal }}</span>
          <span v-if="lab.goalMet && !lab.opening" class="ml-2 text-emerald-300">✓ pronto</span>
        </p>

        <div v-if="coach" class="bg-aurora/15 border-aurora/70 mb-4 border-2 px-3 py-2 text-sm">
          <span class="text-aurora mr-2 font-bold">▸ AGORA:</span>
          <span class="font-sans"> {{ coach }}</span>
        </div>

        <div class="mb-5 flex flex-wrap items-center gap-6">
          <figure class="text-center" aria-label="O Ket">
            <svg
              :width="SPRITE_WIDTH * PIXEL"
              :height="SPRITE_HEIGHT * PIXEL"
              :viewBox="`0 0 ${String(SPRITE_WIDTH)} ${String(SPRITE_HEIGHT)}`"
              shape-rendering="crispEdges"
              role="img"
              :aria-label="`Ket ${status}`"
            >
              <g :opacity="probabilityZero">
                <rect
                  v-for="(pixel, i) in ASLEEP"
                  :key="i"
                  :x="pixel.x"
                  :y="pixel.y"
                  width="1"
                  height="1"
                  :fill="COLORS[pixel.kind]"
                />
              </g>
              <g :opacity="probabilityOne">
                <rect
                  v-for="(pixel, i) in AWAKE"
                  :key="i"
                  :x="pixel.x"
                  :y="pixel.y"
                  width="1"
                  height="1"
                  :fill="COLORS[pixel.kind]"
                />
              </g>
            </svg>
            <figcaption class="text-glow mt-1 text-xs tracking-widest uppercase">
              Ket · {{ status }}
            </figcaption>
          </figure>

          <div class="min-w-56 flex-1 space-y-3" aria-label="Chances do Ket">
            <div>
              <p class="mb-1 text-xs text-slate-400">
                DORMINDO |0⟩ · {{ percent(probabilityZero) }}
              </p>
              <div class="pixel-bar">
                <div class="bg-aurora" :style="{ width: percent(probabilityZero) }" />
              </div>
            </div>
            <div>
              <p class="mb-1 text-xs text-slate-400">
                ACORDADO |1⟩ · {{ percent(probabilityOne) }}
              </p>
              <div class="pixel-bar">
                <div class="bg-glow" :style="{ width: percent(probabilityOne) }" />
              </div>
            </div>
            <p class="font-sans text-xs text-slate-500">
              As barras mostram a chance de cada resultado ao abrir a caixa.
            </p>
          </div>

          <figure class="text-center">
            <svg
              width="80"
              height="80"
              viewBox="0 0 80 80"
              role="img"
              aria-label="Ponteiro da fase"
            >
              <circle cx="40" cy="40" r="30" fill="none" stroke="#334155" stroke-width="3" />
              <line x1="40" y1="40" x2="70" y2="40" stroke="#334155" stroke-dasharray="2 3" />
              <template v-if="phase !== undefined">
                <line
                  x1="40"
                  y1="40"
                  :x2="pointer.x"
                  :y2="pointer.y"
                  stroke="#5ee1ff"
                  stroke-width="3"
                  stroke-linecap="square"
                />
                <rect :x="pointer.x - 4" :y="pointer.y - 4" width="8" height="8" fill="#5ee1ff" />
              </template>
            </svg>
            <figcaption class="text-xs text-slate-400">
              {{ phase === undefined ? 'fase: só um lado' : 'fase' }}
            </figcaption>
          </figure>
        </div>

        <div v-if="!lab.opening" class="mb-4">
          <p class="mb-2 text-xs text-slate-400">PORTAS (clique ou use o teclado)</p>
          <div class="mb-3 flex flex-wrap gap-3">
            <button
              v-for="name in lab.level.gates"
              :key="name"
              class="pixel-btn px-4 py-2 text-left"
              @mousedown.prevent
              @click="lab.apply(name)"
            >
              <span class="text-glow text-lg font-bold">{{ name }}</span>
              <span class="block font-sans text-xs normal-case tracking-normal text-slate-400">
                {{ GATES[name].label }}
              </span>
            </button>
          </div>
          <p class="mb-3 min-h-6 text-sm text-slate-300">
            PORTAS APLICADAS:
            <span v-if="lab.applied.length === 0" class="text-slate-500">nenhuma</span>
            <span v-else class="text-glow">{{ lab.applied.join(' → ') }}</span>
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <button
              class="pixel-btn bg-aurora px-5 py-2 text-sm font-bold text-white"
              @mousedown.prevent
              @click="lab.openBox()"
            >
              Abrir a caixa
            </button>
            <button class="pixel-btn px-3 py-2 text-xs" @mousedown.prevent @click="lab.undo()">
              Desfazer
            </button>
            <button class="pixel-btn px-3 py-2 text-xs" @mousedown.prevent @click="lab.reset()">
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
          <p v-if="showHint" class="mt-3 font-sans text-sm text-amber-200">{{ text.hint }}</p>
        </div>

        <div v-else class="bg-black/50 mb-4 border-2 border-slate-600 p-4">
          <p class="mb-2 font-semibold">
            A CAIXA ABRIU:
            <span class="text-glow">
              {{ lab.opening.outcome === 1 ? '1 · acordado' : '0 · dormindo' }}
            </span>
          </p>
          <p class="mb-2 font-sans text-sm text-slate-300">
            Em {{ lab.opening.samples }} caixas idênticas, {{ lab.opening.ones }} deram 1 e
            {{ lab.opening.samples - lab.opening.ones }} deram 0.
          </p>
          <p
            class="mb-3 font-sans"
            :class="lab.opening.success ? 'text-emerald-300' : 'text-amber-200'"
          >
            {{ lab.opening.success ? text.success : text.failure }}
          </p>
          <p v-if="finished" class="text-glow mb-3 font-sans text-sm">
            Todas as fases concluídas! Veja as cartas novas no diário (J), incluindo a do Ket.
          </p>
          <button
            class="pixel-btn bg-aurora px-5 py-2 text-sm font-bold text-white"
            @mousedown.prevent
            @click="lab.proceed()"
          >
            {{ lab.opening.success ? (finished ? 'Fechar' : 'Próxima fase ▸') : 'Tentar de novo' }}
          </button>
        </div>
      </template>

      <p class="text-xs text-slate-500">
        X, H, Z aplicam portas · Backspace desfaz · Enter abre a caixa · ? explica · Esc sai
      </p>
    </div>
  </section>
</template>
