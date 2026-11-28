<script setup lang="ts">
import { CircuitView, StreamView, type StreamRow } from '@ondara/engine'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { drawMap, minimapScale } from '../minimap/render'
import { getMap } from '../world/maps'
import { placeValues, valueOf } from './bits'
import { encode, REDUNDANCIES, toBits } from './channel'
import { LEVELS } from './levels'
import { combinations, GATE_LABEL, GATE_RULE, lampsOf, switchesOf } from './logic'
import {
  driveLayout,
  driveStates,
  layoutKey,
  puzzleLayout,
  puzzleStates,
  type SceneStates,
} from './scene'
import { useBinaryStore } from './stores/binary'

const CANVAS_WIDTH = 560
const CANVAS_HEIGHT = 320
const MAP_BOX = { width: 200, height: 150 }
/** Tempo (ms) que cada combinação do teste fica na bancada. */
const ROW_MS = 750
/** Tempo (ms) até a mensagem chegar do outro lado e o resultado poder ser mostrado. */
const TRANSMIT_MS = 4200

const binary = useBinaryStore()
const dialog = useDialogStore()
const circuitCanvas = useTemplateRef<HTMLCanvasElement>('circuitCanvas')
const streamCanvas = useTemplateRef<HTMLCanvasElement>('streamCanvas')
const mapCanvas = useTemplateRef<HTMLCanvasElement>('mapCanvas')
const valley = getMap('vale')
const scale = minimapScale(valley, MAP_BOX.width, MAP_BOX.height)
let circuit: CircuitView | undefined
let stream: StreamView | undefined
let revealTimer = 0
let transmitTimer = 0

/** Linha da tabela da verdade em exame no teste (-1 = nenhuma). */
const testRow = ref(-1)
const revealed = ref(0)
/** A mensagem terminou de atravessar o canal e o resultado já pode aparecer. */
const resultReady = ref(true)
const review = ref(false)

const level = computed(() => binary.level)
const kind = computed(() => level.value?.kind)
const finale = computed(() => binary.done && !binary.levelDone && !review.value)
const weights = computed(() => placeValues(binary.bits.length))
const lit = computed(() => weights.value.filter((_, i) => binary.bits.at(i) === 1))
const sumText = computed(() =>
  lit.value.length === 0
    ? 'Nenhuma casa ligada: 0'
    : `${lit.value.join(' + ')} = ${String(binary.value)}`,
)
const switches = computed(() => (binary.puzzle ? switchesOf(binary.puzzle) : []))
const lamps = computed(() => (binary.puzzle ? lampsOf(binary.puzzle) : []))
const table = computed(() => {
  const puzzle = binary.puzzle
  if (!puzzle) return []
  return combinations(switches.value.length).map((inputs, index) => ({
    inputs,
    expected: puzzle.expected(inputs),
    result: index < revealed.value ? binary.report?.at(index) : undefined,
    current: index === testRow.value,
  }))
})
const live = computed(() => {
  const puzzle = binary.puzzle
  if (!puzzle) return ''
  const left = switches.value
    .map((s, i) => `${s.label} = ${binary.inputs.at(i) === true ? '1' : '0'}`)
    .join(', ')
  const right = lamps.value
    .map((l) => `${l.label} = ${binary.values[l.id] === true ? '1' : '0'}`)
    .join(', ')
  return `${left}  →  ${right}`
})
const waiting = computed(
  () => kind.value === 'channel' && binary.transmission && !resultReady.value,
)
const shownMessage = computed(() => (waiting.value ? '' : binary.message))
/** Quantas letras já chegaram, sem adiantar o resultado enquanto a mensagem ainda atravessa o canal. */
const shownDelivered = computed(
  () => binary.delivered - (!resultReady.value && binary.transmission?.ok ? 1 : 0),
)
const sentBits = computed(() => (binary.byte === undefined ? 0 : 8 * binary.copies))

const states = computed<SceneStates>(() => {
  const current = level.value
  if (!current) return {}
  if (current.kind === 'drive') return driveStates(current, binary.bits)
  const puzzle = binary.puzzle
  if (!puzzle) return {}
  return puzzleStates(puzzle, {
    choices: binary.choices,
    inputs: binary.inputs,
    selected: binary.slots.at(binary.slotIndex)?.id,
    row: testRow.value >= 0 ? binary.report?.at(testRow.value) : undefined,
  })
})

const streamRows = computed<StreamRow[]>(() => {
  const t = binary.transmission
  const byte = binary.byte
  if (byte === undefined && !t) return []
  const message = t ? [...t.message] : toBits(byte ?? 0)
  const first: StreamRow = {
    label: `Mensagem: ${String.fromCharCode(valueOf(message))} = ${message.join('')}`,
    bits: message,
    group: 8,
    delay: 0,
  }
  if (!t) {
    return [
      first,
      {
        label: `Vai enviar: cada bit ${String(binary.copies)}× (${String(message.length * binary.copies)} bits)`,
        bits: encode(message, binary.copies),
        group: binary.copies,
        delay: 0.4,
      },
    ]
  }
  return [
    first,
    { label: `Enviado (${String(t.copies)}× cada bit)`, bits: t.sent, group: t.copies, delay: 0.4 },
    {
      label: 'Chegou (bits virados pelo ruído em vermelho)',
      bits: t.received,
      group: t.copies,
      marks: t.flipped.map((hit) => (hit ? 'flip' : undefined)),
      delay: 1.8,
    },
    {
      label: t.copies === 1 ? 'Lido (sem votação)' : 'Depois da votação',
      bits: t.decoded,
      group: 8,
      marks: t.decoded.map((bit, i) => (bit === t.message.at(i) ? 'good' : 'bad')),
      delay: 3.2,
    },
  ]
})

const currentKey = computed(() => layoutKey(level.value, binary.puzzleIndex))

function applyLayout(): void {
  const current = level.value
  if (!circuit || !current || current.kind === 'channel') return
  const scene =
    current.kind === 'drive'
      ? driveLayout(current)
      : binary.puzzle
        ? puzzleLayout(binary.puzzle)
        : undefined
  if (!scene) return
  circuit.setLayout(scene.nodes, scene.wires)
  circuit.setStates(states.value)
}

function syncActive(): void {
  const channel = kind.value === 'channel'
  if (circuit) circuit.paused = channel || finale.value
  if (stream) stream.paused = !channel || finale.value
}

function paintMap(): void {
  const context = mapCanvas.value?.getContext('2d')
  if (context) drawMap(context, valley, scale)
}

/** Fecha o desafio e o Shannon entrega o Ábaco de Bits. */
function finish(): void {
  binary.close()
  dialog.open('shannon-abaco')
}

function goTo(index: number): void {
  review.value = true
  binary.select(index)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    binary.close()
    return
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    if (finale.value) finish()
    else if (!waiting.value) binary.confirm()
    return
  }
  if (binary.introPage >= 0) return
  if (kind.value === 'logic') {
    if (event.code === 'ArrowLeft') binary.selectSlot(binary.slotIndex - 1)
    else if (event.code === 'ArrowRight') binary.selectSlot(binary.slotIndex + 1)
    else if (event.code === 'ArrowUp') binary.cycleGate(-1)
    else if (event.code === 'ArrowDown') binary.cycleGate(1)
  }
  if (kind.value === 'channel') {
    if (event.code === 'Digit1' || event.code === 'ArrowLeft') binary.setCopies(1)
    else if (event.code === 'Digit3' || event.code === 'ArrowRight') binary.setCopies(3)
    return
  }
  if (event.code.startsWith('Digit')) binary.toggle(Number(event.code.slice(5)) - 1)
}

watch(currentKey, applyLayout, { flush: 'post' })
watch(states, (next) => circuit?.setStates(next))
watch(streamRows, (rows) => stream?.setRows(rows))
watch([kind, finale], syncActive, { flush: 'post' })
watch(() => binary.completed.length, paintMap)
watch(
  () => binary.report,
  (report) => {
    window.clearTimeout(revealTimer)
    testRow.value = -1
    revealed.value = 0
    if (!report) return
    const run = (index: number): void => {
      if (index >= report.length) {
        testRow.value = -1
        return
      }
      testRow.value = index
      revealed.value = index + 1
      revealTimer = window.setTimeout(() => {
        run(index + 1)
      }, ROW_MS)
    }
    run(0)
  },
)
watch(
  () => binary.transmission,
  (t) => {
    window.clearTimeout(transmitTimer)
    resultReady.value = t === undefined
    if (t) {
      transmitTimer = window.setTimeout(() => {
        resultReady.value = true
      }, TRANSMIT_MS)
    }
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  paintMap()
  if (circuitCanvas.value) {
    circuit = new CircuitView(circuitCanvas.value)
    circuit.resize(CANVAS_WIDTH, CANVAS_HEIGHT)
    circuit.onPick = (id) => {
      binary.pick(id)
    }
  }
  if (streamCanvas.value) {
    stream = new StreamView(streamCanvas.value)
    stream.resize(CANVAS_WIDTH, CANVAS_HEIGHT)
    stream.setRows(streamRows.value)
  }
  applyLayout()
  syncActive()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.clearTimeout(revealTimer)
  window.clearTimeout(transmitTimer)
  circuit?.dispose()
  stream?.dispose()
  circuit = undefined
  stream = undefined
})
</script>

<template>
  <section
    v-if="level"
    class="fade-in absolute inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-md md:items-center"
    role="dialog"
    aria-label="Desafio do Shannon"
  >
    <div class="pixel-box flex w-full max-w-6xl flex-col gap-4 p-4 font-mono md:flex-row md:p-6">
      <div class="flex min-w-0 flex-col items-center gap-3">
        <div v-show="!finale" class="overflow-hidden border-4 border-black bg-black">
          <canvas
            v-show="kind !== 'channel'"
            ref="circuitCanvas"
            :width="CANVAS_WIDTH"
            :height="CANVAS_HEIGHT"
            class="block max-w-full cursor-grab touch-none"
            data-testid="binary-circuit"
          />
          <canvas
            v-show="kind === 'channel'"
            ref="streamCanvas"
            :width="CANVAS_WIDTH"
            :height="CANVAS_HEIGHT"
            class="block max-w-full"
            data-testid="binary-stream"
          />
        </div>
        <p v-if="!finale && kind !== 'channel'" class="text-xs text-slate-400">
          Clique nas alavancas e nas portas · arraste para girar a bancada
        </p>
        <div class="flex items-center gap-3">
          <canvas
            ref="mapCanvas"
            :width="MAP_BOX.width"
            :height="MAP_BOX.height"
            class="border-2 border-black"
            :style="{ filter: `blur(${String(binary.blur)}px)`, imageRendering: 'pixelated' }"
            aria-label="Mapa do Vale, embaçado"
          />
          <div class="w-32 space-y-1 text-xs text-slate-300">
            <p>Mapa do Vale</p>
            <div class="pixel-bar">
              <div
                class="bg-aurora"
                :style="{ width: `${String((binary.completed.length / LEVELS.length) * 100)}%` }"
              />
            </div>
            <p>Nitidez {{ binary.completed.length }} / {{ LEVELS.length }}</p>
          </div>
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <header class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs tracking-widest text-slate-400">
              O ÁBACO DE BITS · ETAPA {{ binary.levelIndex + 1 }} / {{ LEVELS.length }}
            </p>
            <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
              {{ finale ? 'Desafio concluído' : level.title }}
            </h2>
          </div>
          <nav class="flex flex-wrap justify-end gap-1" aria-label="Etapas">
            <button
              v-for="(item, index) in LEVELS"
              :key="item.id"
              class="pixel-btn h-8 w-8 text-xs font-bold"
              :class="
                index === binary.levelIndex && !finale
                  ? 'border-glow text-glow'
                  : binary.completed.includes(item.id)
                    ? 'text-emerald-300'
                    : 'text-slate-400'
              "
              :disabled="index > binary.firstOpen"
              :title="item.title"
              @mousedown.prevent
              @click="goTo(index)"
            >
              {{ index + 1 }}
            </button>
          </nav>
        </header>

        <div v-if="finale" class="flex flex-col gap-3" data-testid="binary-finale">
          <p class="font-sans text-sm leading-relaxed text-slate-200">
            Você montou um bit, contou em binário, escreveu o nome do Ket, ligou portas lógicas,
            somou com circuitos e mandou uma mensagem inteira por um canal com ruído. O mapa do Vale
            ficou nítido e o Shannon quer te entregar o Ábaco de Bits.
          </p>
          <div class="flex flex-wrap gap-2">
            <button class="pixel-btn px-4 py-2" data-testid="binary-finish" @click="finish()">
              Falar com o Shannon ⏎
            </button>
            <button class="pixel-btn px-3 py-2 text-sm" @click="review = true">
              Rever as etapas
            </button>
            <button class="pixel-btn px-3 py-2 text-sm" @click="binary.close()">Sair (Esc)</button>
          </div>
        </div>

        <div
          v-else-if="binary.introPage >= 0"
          class="flex flex-col gap-3 border-2 border-violet-400/60 bg-black/40 p-3"
          data-testid="binary-intro"
        >
          <p class="text-xs tracking-widest text-violet-300">
            COMO FUNCIONA · {{ binary.introPage + 1 }} / {{ level.lesson.length }}
          </p>
          <p class="font-sans text-sm leading-relaxed text-slate-200">
            {{ level.lesson[binary.introPage] }}
          </p>
          <div class="flex flex-wrap gap-2">
            <button
              class="pixel-btn px-4 py-2"
              data-testid="binary-intro-next"
              @click="binary.nextIntro()"
            >
              {{
                binary.introPage + 1 < level.lesson.length
                  ? 'Continuar ⏎'
                  : 'Entendi, vamos jogar ⏎'
              }}
            </button>
            <button class="pixel-btn px-3 py-2 text-sm" @click="binary.close()">Sair (Esc)</button>
          </div>
        </div>

        <template v-else>
          <p class="text-sm">
            <span class="text-glow mr-2 font-bold">OBJETIVO:</span>
            <span class="font-sans">{{ level.goal }}</span>
          </p>

          <!-- Etapas de contar -->
          <template v-if="kind === 'drive'">
            <div class="flex flex-wrap items-center gap-4">
              <p v-if="binary.target !== undefined && !binary.levelDone" class="text-sm">
                Forme:
                <span class="text-glow text-3xl font-bold" data-testid="binary-target">{{
                  binary.target
                }}</span>
                <span v-if="level.bits === 8" class="text-glow ml-2 text-xl">
                  ({{ String.fromCharCode(binary.target) }})
                </span>
              </p>
              <p v-if="level.bits > 1" class="text-xs text-slate-300">{{ sumText }}</p>
            </div>
            <div class="flex flex-wrap gap-2" aria-label="Interruptores">
              <button
                v-for="(bit, index) in binary.bits"
                :key="index"
                class="pixel-btn flex w-14 flex-col items-center py-1"
                :class="bit === 1 ? 'border-glow text-glow' : ''"
                :disabled="binary.levelDone"
                :data-testid="`binary-bit-${String(index)}`"
                @mousedown.prevent
                @click="binary.toggle(index)"
              >
                <span class="text-xs text-slate-400">{{
                  level.bits === 1 ? 'bit' : weights[index]
                }}</span>
                <span class="text-lg font-bold">{{ bit }}</span>
                <span class="text-[10px] text-slate-500">tecla {{ index + 1 }}</span>
              </button>
            </div>
          </template>

          <!-- Etapas de portas -->
          <template v-else-if="kind === 'logic' && binary.puzzle">
            <div class="border-2 border-slate-700 bg-black/40 p-3">
              <p class="text-xs tracking-widest text-slate-400">
                DESAFIO {{ binary.puzzleIndex + 1 }} / {{ level.puzzles.length }} ·
                {{ binary.puzzle.title.toUpperCase() }}
              </p>
              <p class="mt-1 font-sans text-sm leading-relaxed text-slate-200">
                {{ binary.puzzle.story }}
              </p>
            </div>

            <div class="flex flex-col gap-2">
              <div
                v-for="(slot, index) in binary.slots"
                :key="slot.id"
                class="flex flex-wrap items-center gap-2 text-xs"
              >
                <span
                  class="w-16"
                  :class="index === binary.slotIndex ? 'text-glow' : 'text-slate-400'"
                >
                  {{ slot.label }}
                </span>
                <button
                  v-for="choice in slot.choices"
                  :key="choice"
                  class="pixel-btn px-3 py-1 text-sm font-bold"
                  :class="binary.choices[slot.id] === choice ? 'border-glow text-glow' : ''"
                  :disabled="binary.puzzleSolved"
                  :title="GATE_RULE[choice]"
                  :data-testid="`binary-gate-${slot.id}-${choice}`"
                  @mousedown.prevent
                  @click="binary.choose(slot.id, choice)"
                >
                  {{ GATE_LABEL[choice] }}
                </button>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="w-16 text-slate-400">Entradas</span>
                <button
                  v-for="(sw, index) in switches"
                  :key="sw.id"
                  class="pixel-btn px-3 py-1 text-sm"
                  :class="binary.inputs.at(index) === true ? 'border-glow text-glow' : ''"
                  :data-testid="`binary-input-${String(index)}`"
                  @mousedown.prevent
                  @click="binary.toggle(index)"
                >
                  {{ sw.label }} = {{ binary.inputs.at(index) === true ? 1 : 0 }}
                  <span class="text-[10px] text-slate-500">({{ index + 1 }})</span>
                </button>
              </div>
              <p class="text-xs text-slate-300" data-testid="binary-live">{{ live }}</p>
            </div>

            <table class="w-full max-w-md text-center text-xs" data-testid="binary-table">
              <thead class="text-slate-400">
                <tr>
                  <th v-for="sw in switches" :key="sw.id">{{ sw.label }}</th>
                  <th class="border-l border-slate-600" :colspan="lamps.length">DEVE DAR</th>
                  <th class="border-l border-slate-600">TESTE</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, index) in table"
                  :key="index"
                  :class="row.current ? 'bg-violet-500/20' : ''"
                >
                  <td v-for="(on, i) in row.inputs" :key="i">{{ on ? 1 : 0 }}</td>
                  <td
                    v-for="(on, i) in row.expected"
                    :key="i"
                    :class="i === 0 ? 'border-l border-slate-600' : ''"
                  >
                    {{ on ? 1 : 0 }}
                  </td>
                  <td class="border-l border-slate-600">
                    <span v-if="row.result?.ok" class="text-emerald-300">✓</span>
                    <span v-else-if="row.result" class="text-rose-300">✗</span>
                    <span v-else class="text-slate-600">·</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </template>

          <!-- Etapa do canal -->
          <template v-else-if="kind === 'channel'">
            <p class="text-sm">
              Entregues:
              <span
                v-for="(byte, index) in [75, 69, 84]"
                :key="index"
                class="mx-1 text-xl font-bold"
              >
                <span :class="index < shownDelivered ? 'text-emerald-300' : 'text-slate-600'">
                  {{ String.fromCharCode(byte) }}
                </span>
              </span>
              <span
                v-if="binary.byte !== undefined && !binary.levelDone"
                class="ml-2 text-slate-300"
              >
                agora: {{ binary.letter }}
              </span>
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="copies in REDUNDANCIES"
                :key="copies"
                class="pixel-btn px-3 py-2 text-sm"
                :class="binary.copies === copies ? 'border-glow text-glow' : ''"
                :disabled="binary.transmission !== undefined || binary.levelDone"
                :data-testid="`binary-copies-${String(copies)}`"
                @mousedown.prevent
                @click="binary.setCopies(copies)"
              >
                {{ copies === 1 ? 'Enviar normal (1×)' : 'Repetir cada bit 3× e votar' }}
                <span class="block text-[10px] text-slate-400">
                  {{ 8 * copies }} bits · tecla {{ copies }}
                </span>
              </button>
            </div>
            <p class="text-xs text-slate-300">
              Esta mensagem usa {{ sentBits }} bits. O canal vira 2 deles ao acaso.
            </p>
            <ol class="space-y-1 text-xs text-slate-300" data-testid="binary-legend">
              <li v-for="(row, index) in streamRows" :key="index" class="flex gap-2">
                <span class="text-violet-300">{{ index + 1 }}</span>
                <span>{{ row.label }}</span>
              </li>
            </ol>
          </template>

          <p
            v-if="shownMessage"
            class="font-sans text-sm leading-relaxed"
            :class="{
              'text-emerald-300': binary.tone === 'good',
              'text-rose-300': binary.tone === 'bad',
              'text-slate-200': binary.tone === 'neutral',
            }"
            data-testid="binary-message"
          >
            {{ shownMessage }}
          </p>

          <div class="mt-auto flex flex-wrap gap-2">
            <template v-if="kind === 'logic' && !binary.puzzleSolved && !binary.levelDone">
              <button
                class="pixel-btn px-4 py-2"
                data-testid="binary-test"
                @mousedown.prevent
                @click="binary.test()"
              >
                Testar tudo ⏎
              </button>
            </template>
            <template v-else-if="kind === 'channel' && !binary.transmission && !binary.levelDone">
              <button
                class="pixel-btn px-4 py-2"
                data-testid="binary-send"
                @mousedown.prevent
                @click="binary.send()"
              >
                Enviar ⏎
              </button>
            </template>
            <button
              v-if="binary.levelDone || binary.puzzleSolved || (binary.transmission && resultReady)"
              class="pixel-btn px-4 py-2"
              data-testid="binary-next"
              @mousedown.prevent
              @click="binary.confirm()"
            >
              {{
                binary.levelDone
                  ? binary.levelIndex + 1 < LEVELS.length
                    ? 'Próxima etapa ⏎'
                    : 'Concluir ⏎'
                  : binary.transmission
                    ? binary.transmission.ok
                      ? 'Próxima letra ⏎'
                      : 'Tentar de novo ⏎'
                    : 'Próximo circuito ⏎'
              }}
            </button>
            <button
              class="pixel-btn px-3 py-2 text-sm"
              @mousedown.prevent
              @click="binary.showIntro()"
            >
              Ver explicação
            </button>
            <button class="pixel-btn px-3 py-2 text-sm" @mousedown.prevent @click="binary.close()">
              Sair (Esc)
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
