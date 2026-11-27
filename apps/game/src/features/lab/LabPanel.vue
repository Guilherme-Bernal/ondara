<script setup lang="ts">
import { blochLength, blochVector, type BlochVector } from '@ondara/quantum'
import { BlochView } from '@ondara/engine'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import { ASLEEP, AWAKE, SPRITE_HEIGHT, SPRITE_WIDTH } from './ket-sprite'
import { GATES, LEVELS, run, type GateName } from './levels'
import { useLabStore } from './stores/lab'

const GATE_KEYS: Readonly<Record<string, GateName>> = {
  KeyX: 'X',
  KeyH: 'H',
  KeyZ: 'Z',
  KeyS: 'S',
  KeyT: 'T',
  KeyN: 'CNOT',
}
const KEY_LABEL: Readonly<Record<GateName, string>> = {
  X: 'X',
  H: 'H',
  Z: 'Z',
  S: 'S',
  T: 'T',
  CNOT: 'N',
}
const COLORS: Readonly<Record<string, string>> = {
  k: '#7c5cff',
  o: '#d9ceff',
  e: '#5ee1ff',
  p: '#ff9ec7',
}
const CANVAS_WIDTH = 560
const CANVAS_HEIGHT = 330
/** Segundos entre um passo e outro ao reproduzir o circuito. */
const REPLAY_SECONDS = 1.1
/** Vetor de Bloch menor que isso conta como "no centro". */
const CENTER = 0.05

const lab = useLabStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let view: BlochView | undefined
let replayTimer = 0
const replaying = ref(false)

const text = computed(() => lab.text)
const level = computed(() => lab.level)
const qubitList = computed(() => (lab.qubits > 1 ? [0, 1] : [0]))
const probabilities = computed(() => lab.state.probabilities())
const probabilityOne = computed(() => lab.state.probabilityOfOne(0))
const probabilityZero = computed(() => 1 - probabilityOne.value)
const percent = (value: number): string => `${String(Math.round(value * 100))}%`
const basisName = (index: number): string => `|${index.toString(2).padStart(lab.qubits, '0')}⟩`
const lengths = computed(() => qubitList.value.map((q) => blochLength(blochVector(lab.state, q))))
const entangled = computed(() => lab.qubits > 1 && lengths.value.every((length) => length < CENTER))
const finished = computed(() => lab.opening?.success === true && lab.allDone)

const status = computed(() => {
  if (probabilityOne.value > 0.999999) return 'acordado'
  if (probabilityOne.value < 0.000001) return 'dormindo'
  return 'em superposição'
})

/** Frase que conta o que está acontecendo, em palavras. */
const coach = computed(() => {
  if (lab.opening) return ''
  if (lab.matches) return 'A seta está no alvo azul! Abra a caixa para conferir.'
  if (lab.applied.length === 0)
    return 'Escolha uma porta para começar. Cada porta gira a seta na esfera.'
  if (entangled.value) {
    return 'As setas encolheram até o centro: cada qubit sozinho ficou 50% e 50%, e a informação está na ligação entre eles.'
  }
  if (lab.full) return 'Acabaram os espaços do circuito. Desfaça uma porta ou recomece.'
  return 'Ainda não chegou ao alvo. Olhe a esfera e continue, ou desfaça a última porta.'
})

const circuitWidth = computed(() => 40 + (level.value?.maxSteps ?? 4) * 56)

function boxX(index: number): number {
  return 24 + index * 56
}
function wireY(qubit: number): number {
  return 26 + qubit * 46
}

function vectorsOf(count = lab.applied.length): BlochVector[] {
  const state = run(lab.applied.slice(0, count), lab.qubits)
  return qubitList.value.map((q) => blochVector(state, q))
}

/** Onde a seta fica depois de medir: no polo correspondente ao resultado de cada qubit. */
function collapsedVectors(outcome: number): BlochVector[] {
  return qubitList.value.map((q) => ({ x: 0, y: 0, z: (outcome >> q) & 1 ? -1 : 1 }))
}

function syncTargets(): void {
  const current = level.value
  if (!view || !current) return
  view.setTargets(
    qubitList.value.map((q) => {
      const vector = blochVector(current.target, q)
      return blochLength(vector) < CENTER ? undefined : vector
    }),
  )
}

function syncVectors(): void {
  if (!view || replaying.value) return
  view.setVectors(lab.opening ? collapsedVectors(lab.opening.outcome) : vectorsOf())
}

function stopReplay(): void {
  window.clearTimeout(replayTimer)
  replaying.value = false
}

/** Reproduz o circuito passo a passo a partir do |0>, para ver a seta fazendo cada giro. */
function replay(): void {
  if (!view || lab.applied.length === 0 || lab.opening) return
  stopReplay()
  replaying.value = true
  view.snap(vectorsOf(0))
  let count = 0
  const next = (): void => {
    count++
    view?.setVectors(vectorsOf(count))
    if (count >= lab.applied.length) {
      replaying.value = false
      return
    }
    replayTimer = window.setTimeout(next, REPLAY_SECONDS * 1000)
  }
  replayTimer = window.setTimeout(next, 450)
}

function enterLevel(): void {
  stopReplay()
  if (!view) return
  view.setCount(lab.qubits)
  syncTargets()
  view.snap(vectorsOf(0))
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    lab.close()
    return
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    if (lab.introPage >= 0 || lab.opening) lab.proceed()
    else lab.openBox()
  } else if (lab.introPage < 0 && event.code === 'Backspace') {
    lab.undo()
  } else if (lab.introPage < 0 && event.code === 'Digit1') lab.selectQubit(0)
  else if (lab.introPage < 0 && event.code === 'Digit2') lab.selectQubit(1)
  else if (lab.introPage < 0) {
    const gate = GATE_KEYS[event.code]
    if (gate) lab.apply(gate)
  }
}

watch(() => lab.state, syncVectors)
watch(() => lab.opening, syncVectors)
watch(
  () => lab.applied.length,
  () => {
    stopReplay()
    syncVectors()
  },
)
watch(() => lab.levelIndex, enterLevel)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (canvas.value) {
    view = new BlochView(canvas.value)
    view.resize(CANVAS_WIDTH, CANVAS_HEIGHT)
    enterLevel()
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  stopReplay()
  view?.dispose()
  view = undefined
})
</script>

<template>
  <section
    v-if="level && text"
    class="fade-in absolute inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-md md:items-center"
    role="dialog"
    aria-label="Laboratório do Ket"
  >
    <div class="pixel-box flex w-full max-w-6xl flex-col gap-4 p-4 font-mono md:flex-row md:p-6">
      <div class="flex min-w-0 flex-col items-center gap-3">
        <div class="overflow-hidden border-4 border-black bg-black">
          <canvas
            ref="canvas"
            :width="CANVAS_WIDTH"
            :height="CANVAS_HEIGHT"
            class="block max-w-full cursor-grab touch-none"
            data-testid="lab-canvas"
          />
        </div>
        <p class="text-xs text-slate-400">
          Arraste para girar · <span style="color: #fbbf24">seta</span> = estado do qubit ·
          <span style="color: #67e8f9">anel azul</span> = alvo
        </p>

        <div class="flex w-full max-w-xl flex-wrap items-center gap-4">
          <figure v-if="lab.qubits === 1" class="text-center" aria-label="O Ket">
            <svg
              :width="SPRITE_WIDTH * 8"
              :height="SPRITE_HEIGHT * 8"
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
            <figcaption class="text-glow text-xs tracking-widest uppercase">
              Ket · {{ status }}
            </figcaption>
          </figure>
          <div class="min-w-48 flex-1 space-y-2" aria-label="Chances de cada resultado">
            <p class="text-xs text-slate-400">CHANCE DE CADA RESULTADO AO ABRIR A CAIXA</p>
            <div
              v-for="(probability, index) in probabilities"
              :key="index"
              class="flex items-center gap-2 text-xs"
            >
              <span class="w-14 text-slate-300">
                {{
                  lab.qubits === 1 ? (index === 0 ? '|0⟩ dorme' : '|1⟩ acorda') : basisName(index)
                }}
              </span>
              <div class="pixel-bar flex-1">
                <div class="bg-aurora" :style="{ width: percent(probability) }" />
              </div>
              <span class="w-10 text-right text-slate-300">{{ percent(probability) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <header class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs tracking-widest text-slate-400">
              A CAIXA DO KET · FASE {{ lab.levelIndex + 1 }} / {{ LEVELS.length }}
            </p>
            <h2 class="text-glow text-lg font-bold tracking-widest uppercase">{{ text.title }}</h2>
          </div>
          <nav class="flex flex-wrap justify-end gap-1" aria-label="Fases">
            <button
              v-for="(item, index) in LEVELS"
              :key="item.id"
              class="pixel-btn h-8 w-8 text-xs font-bold"
              :class="
                index === lab.levelIndex
                  ? 'border-glow text-glow'
                  : lab.completed.includes(item.id)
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
        </header>

        <div
          v-if="lab.introPage >= 0"
          class="flex flex-col gap-3 border-2 border-violet-400/60 bg-black/40 p-3"
          data-testid="lab-intro"
        >
          <p class="text-xs tracking-widest text-violet-300">
            COMO FUNCIONA · {{ lab.introPage + 1 }} / {{ text.intro.length }}
          </p>
          <p class="font-sans text-sm leading-relaxed text-slate-200">
            {{ text.intro[lab.introPage] }}
          </p>
          <button
            class="pixel-btn self-start px-4 py-2"
            data-testid="lab-intro-next"
            @click="lab.proceed()"
          >
            {{ lab.introPage + 1 < text.intro.length ? 'Continuar ⏎' : 'Entendi, vamos montar ⏎' }}
          </button>
        </div>

        <p class="text-sm">
          <span class="text-glow mr-2 font-bold">OBJETIVO:</span>
          <span class="font-sans">{{ text.goal }}</span>
          <span v-if="lab.matches && !lab.opening" class="ml-2 text-emerald-300">✓ pronto</span>
        </p>

        <template v-if="lab.introPage < 0">
          <!-- Circuito -->
          <div
            class="overflow-x-auto border-2 border-slate-700 bg-black/40 p-2"
            aria-label="Circuito"
          >
            <svg
              :width="circuitWidth"
              :height="lab.qubits * 46 + 12"
              role="img"
              data-testid="lab-circuit"
            >
              <g v-for="q in qubitList" :key="q">
                <text :x="2" :y="wireY(q) + 4" font-size="11" fill="#94a3b8">q{{ q }}</text>
                <line
                  :x1="22"
                  :x2="circuitWidth - 4"
                  :y1="wireY(q)"
                  :y2="wireY(q)"
                  stroke="#475569"
                  stroke-width="2"
                />
              </g>
              <g v-for="slot in level.maxSteps" :key="`slot-${String(slot)}`">
                <rect
                  v-if="slot > lab.applied.length"
                  :x="boxX(slot - 1) - 2"
                  y="4"
                  width="40"
                  :height="lab.qubits * 46 - 8"
                  fill="none"
                  stroke="#334155"
                  stroke-dasharray="3 4"
                />
              </g>
              <g v-for="(step, index) in lab.applied" :key="index">
                <template v-if="step.gate === 'CNOT'">
                  <line
                    :x1="boxX(index) + 18"
                    :x2="boxX(index) + 18"
                    :y1="wireY(0)"
                    :y2="wireY(1)"
                    stroke="#fbbf24"
                    stroke-width="2"
                  />
                  <circle
                    :cx="boxX(index) + 18"
                    :cy="wireY(step.target === 0 ? 1 : 0)"
                    r="5"
                    fill="#fbbf24"
                  />
                  <circle
                    :cx="boxX(index) + 18"
                    :cy="wireY(step.target)"
                    r="12"
                    fill="#0f0f24"
                    stroke="#fbbf24"
                    stroke-width="2"
                  />
                  <text
                    :x="boxX(index) + 18"
                    :y="wireY(step.target) + 6"
                    font-size="18"
                    text-anchor="middle"
                    fill="#fbbf24"
                  >
                    +
                  </text>
                </template>
                <template v-else>
                  <rect
                    :x="boxX(index)"
                    :y="wireY(step.target) - 14"
                    width="36"
                    height="28"
                    fill="#1b1b3d"
                    stroke="#a78bfa"
                    stroke-width="2"
                  />
                  <text
                    :x="boxX(index) + 18"
                    :y="wireY(step.target) + 5"
                    font-size="14"
                    text-anchor="middle"
                    fill="#e2e8f0"
                  >
                    {{ GATES[step.gate].name }}
                  </text>
                </template>
              </g>
            </svg>
          </div>

          <!-- Paleta de portas -->
          <div class="flex flex-col gap-2">
            <div v-if="lab.qubits > 1" class="flex items-center gap-2 text-xs text-slate-300">
              <span>Porta atua no qubit:</span>
              <button
                v-for="q in qubitList"
                :key="q"
                class="pixel-btn h-8 px-3"
                :class="lab.selected === q ? 'border-glow text-glow' : ''"
                :data-testid="`lab-qubit-${String(q)}`"
                @mousedown.prevent
                @click="lab.selectQubit(q === 0 ? 0 : 1)"
              >
                q{{ q }} ({{ q + 1 }})
              </button>
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="name in level.gates"
                :key="name"
                class="pixel-btn px-3 py-2 text-sm font-bold"
                :disabled="lab.full || lab.opening !== undefined"
                :title="GATES[name].effect"
                :data-testid="`lab-gate-${name}`"
                @mousedown.prevent
                @click="lab.apply(name)"
              >
                {{ GATES[name].name }}
                <span class="text-xs text-slate-400">({{ KEY_LABEL[name] }})</span>
              </button>
            </div>
          </div>

          <p
            v-if="lab.caption"
            class="font-sans text-sm leading-relaxed text-amber-200"
            data-testid="lab-caption"
          >
            {{ lab.caption }}
          </p>
          <p
            v-if="coach"
            class="font-sans text-sm leading-relaxed text-slate-300"
            data-testid="lab-coach"
          >
            {{ coach }}
          </p>

          <!-- Resultado da medição -->
          <div
            v-if="lab.opening"
            class="flex flex-col gap-2 border-2 border-slate-700 bg-black/40 p-3 text-sm"
            data-testid="lab-result"
          >
            <p>
              A caixa abriu e deu
              <span class="text-glow font-bold">{{ basisName(lab.opening.outcome) }}</span>. Em
              {{ lab.opening.samples }} caixas iguais:
              <template v-for="(count, index) in lab.opening.counts" :key="index">
                <span class="ml-2">{{ basisName(index) }} × {{ count }}</span>
              </template>
            </p>
            <p
              class="font-sans"
              :class="lab.opening.success ? 'text-emerald-300' : 'text-rose-300'"
            >
              {{ lab.opening.success ? text.success : text.failure }}
            </p>
            <p v-if="finished" class="text-aurora text-sm">
              Todas as fases concluídas! Carta do Ket conquistada.
            </p>
          </div>

          <div class="mt-auto flex flex-wrap gap-2">
            <button
              v-if="!lab.opening"
              class="pixel-btn px-4 py-2"
              data-testid="lab-open"
              @mousedown.prevent
              @click="lab.openBox()"
            >
              Abrir a caixa ⏎
            </button>
            <button
              v-else
              class="pixel-btn px-4 py-2"
              data-testid="lab-proceed"
              @mousedown.prevent
              @click="lab.proceed()"
            >
              {{
                lab.opening.success
                  ? lab.levelIndex + 1 < LEVELS.length
                    ? 'Próxima fase ⏎'
                    : 'Concluir ⏎'
                  : 'Tentar de novo ⏎'
              }}
            </button>
            <button
              v-if="!lab.opening"
              class="pixel-btn px-3 py-2 text-sm"
              :disabled="lab.applied.length === 0"
              @mousedown.prevent
              @click="lab.undo()"
            >
              Desfazer ⌫
            </button>
            <button
              v-if="!lab.opening"
              class="pixel-btn px-3 py-2 text-sm"
              :disabled="lab.applied.length === 0 || replaying"
              data-testid="lab-replay"
              @mousedown.prevent
              @click="replay()"
            >
              Reproduzir
            </button>
            <button
              v-if="!lab.opening"
              class="pixel-btn px-3 py-2 text-sm"
              @mousedown.prevent
              @click="lab.showIntro()"
            >
              Ver explicação
            </button>
            <button class="pixel-btn px-3 py-2 text-sm" @mousedown.prevent @click="lab.close()">
              Sair (Esc)
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
