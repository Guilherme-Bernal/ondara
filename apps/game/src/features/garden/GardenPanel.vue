<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { chanceOfEnough } from './garden'
import {
  CUSTOMERS,
  JARS_TO_FILL,
  LEVELS,
  MAX_PICK,
  MIN_PICK,
  PATIENCE,
  PICK_SECONDS,
  TIME_LIMIT,
  TOMATOES_TO_HARVEST,
} from './levels'
import { drawFarm, FARM_HEIGHT, FARM_WIDTH } from './render'
import { useGardenStore, type Direction } from './stores/garden'

const garden = useGardenStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let frame = 0
let last = 0
let time = 0

const kind = computed(() => garden.level?.kind)
const lastStage = computed(() => garden.levelIndex + 1 >= LEVELS.length)
const batchKind = computed(() => kind.value === 'batch' || kind.value === 'stall')
const picksRange = Array.from({ length: MAX_PICK - MIN_PICK + 1 }, (_, i) => MIN_PICK + i)

function paint(): void {
  const context = canvas.value?.getContext('2d')
  const stage = kind.value
  if (!context || !stage) return
  drawFarm(
    context,
    {
      kind: stage,
      spots: garden.spots,
      cursor: garden.cursor,
      rows: garden.rows,
      pairRow: garden.pairRow,
      pairCol: garden.pairCol,
      batch: garden.batch,
      picks: garden.picks,
      jars: garden.jars,
      jarsGoal: stage === 'stall' ? 1 : JARS_TO_FILL,
      patience: garden.patience,
      patienceMax: PATIENCE,
      timeLeft: garden.timeLeft,
      timeMax: TIME_LIMIT,
    },
    time,
  )
}

function loop(now: number): void {
  const dt = (now - last) / 1000
  last = now
  time += dt
  garden.advance(dt)
  paint()
  frame = requestAnimationFrame(loop)
}

const arrows: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
}

function onKeydown(event: KeyboardEvent): void {
  if (event.code === 'Escape') {
    garden.close()
    return
  }
  const direction = arrows[event.code]
  if (direction) garden.move(direction)
  else if ((event.code === 'Enter' || event.code === 'Space') && !event.repeat) garden.proceed()
  else if (event.code === 'KeyC' && !event.repeat) garden.pick()
  else return
  event.preventDefault()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  last = performance.now()
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  cancelAnimationFrame(frame)
})
</script>

<template>
  <section
    class="fade-in absolute inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-md md:items-center"
    role="dialog"
    aria-label="Horta da Dona Fase"
  >
    <div class="pixel-box flex w-full max-w-5xl flex-col gap-4 p-4 font-mono md:flex-row md:p-6">
      <div class="flex min-w-0 flex-col items-center gap-3">
        <div class="overflow-hidden border-4 border-black bg-black">
          <canvas
            ref="canvas"
            :width="FARM_WIDTH"
            :height="FARM_HEIGHT"
            class="block max-w-full"
            data-testid="garden-canvas"
          />
        </div>

        <div v-if="garden.playing" class="flex flex-wrap items-center justify-center gap-2 text-sm">
          <template v-if="kind === 'collapse'">
            <button class="pixel-btn px-3 py-2" data-testid="garden-look" @click="garden.look()">
              Olhar ⏎
            </button>
            <button class="pixel-btn px-3 py-2" data-testid="garden-pick" @click="garden.pick()">
              Colher (C)
            </button>
          </template>
          <template v-else-if="kind === 'twins'">
            <button
              class="pixel-btn px-3 py-2"
              data-testid="garden-look-pair"
              @click="garden.lookPair()"
            >
              Olhar o par ⏎
            </button>
          </template>
          <template v-else>
            <button
              class="pixel-btn px-3 py-2"
              :disabled="garden.batch !== undefined"
              aria-label="Menos tomates"
              @click="garden.move('down')"
            >
              ▼
            </button>
            <button
              class="pixel-btn px-3 py-2"
              :disabled="garden.batch !== undefined"
              data-testid="garden-harvest"
              @click="garden.harvest()"
            >
              Colher {{ garden.picks }} tomates ⏎
            </button>
            <button
              class="pixel-btn px-3 py-2"
              :disabled="garden.batch !== undefined"
              aria-label="Mais tomates"
              @click="garden.move('up')"
            >
              ▲
            </button>
          </template>
        </div>
        <p v-if="kind === 'collapse'" class="text-xs text-slate-400">
          Colhidos: {{ garden.harvested }} de {{ TOMATOES_TO_HARVEST }} · conferências:
          {{ garden.rechecks }}
        </p>
      </div>

      <div v-if="garden.level" class="flex min-w-0 flex-1 flex-col gap-3">
        <p class="text-xs tracking-widest text-slate-400">
          HORTA DA DONA FASE · ETAPA {{ garden.levelIndex + 1 }} / {{ LEVELS.length }}
        </p>
        <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
          {{ garden.level.title }}
        </h2>

        <div
          v-if="garden.introPage >= 0"
          class="flex flex-col gap-3 border-2 border-violet-400/60 bg-black/40 p-3"
          data-testid="garden-intro"
        >
          <p class="text-xs tracking-widest text-violet-300">
            COMO FUNCIONA · {{ garden.introPage + 1 }} / {{ garden.level.intro.length }}
          </p>
          <p class="font-sans text-sm leading-relaxed text-slate-200">
            {{ garden.level.intro[garden.introPage] }}
          </p>
          <button
            class="pixel-btn self-start px-4 py-2"
            data-testid="garden-intro-next"
            @click="garden.proceed()"
          >
            {{
              garden.introPage + 1 < garden.level.intro.length
                ? 'Continuar ⏎'
                : 'Entendi, vamos cozinhar ⏎'
            }}
          </button>
        </div>

        <p class="text-aurora text-sm">▸ {{ garden.level.goal }}</p>

        <template v-if="garden.playing">
          <div v-if="kind === 'twins'" class="flex flex-col gap-2 text-xs text-slate-300">
            <p>
              Cima: {{ garden.lookedInRow(0) }} pares olhados, {{ garden.sameInRow(0) }} combinaram
              · Baixo: {{ garden.lookedInRow(1) }} olhados, {{ garden.sameInRow(1) }} combinaram
            </p>
            <p v-if="!garden.canAnswer" class="text-slate-400">
              Olhe pelo menos {{ garden.needLooked }} pares de cada fileira para poder responder.
            </p>
            <div v-else class="flex flex-col gap-2">
              <p class="text-sm text-amber-300">Qual fileira é a dos tomates gêmeos?</p>
              <div class="flex flex-wrap gap-2">
                <button
                  class="pixel-btn px-3 py-2"
                  data-testid="garden-twin-0"
                  @click="garden.answerTwin(0)"
                >
                  A de cima
                </button>
                <button
                  class="pixel-btn px-3 py-2"
                  data-testid="garden-twin-1"
                  @click="garden.answerTwin(1)"
                >
                  A de baixo
                </button>
              </div>
            </div>
          </div>

          <div v-if="batchKind" class="flex flex-col gap-2 text-xs text-slate-300">
            <p v-if="kind === 'batch'">
              Vidros: {{ garden.jars }} de {{ JARS_TO_FILL }} · cada tomate leva
              {{ PICK_SECONDS }} s
            </p>
            <p v-else>
              Cliente {{ Math.min(garden.customer + 1, CUSTOMERS) }} de {{ CUSTOMERS }} · atendidos:
              {{ garden.served }} · foram embora: {{ garden.left }} · ganhos: ◈ {{ garden.paid }}
            </p>
            <p>Vidro pronto esperando: {{ garden.jars }}</p>
            <table class="w-full max-w-xs text-left">
              <thead>
                <tr class="text-slate-400">
                  <th class="pr-3 font-normal">Colher</th>
                  <th class="pr-3 font-normal">Chance de dar certo</th>
                  <th class="font-normal">Tempo</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="n in picksRange"
                  :key="n"
                  :class="n === garden.picks ? 'text-amber-300' : ''"
                >
                  <td>{{ n }}</td>
                  <td>{{ Math.round(chanceOfEnough(n, 3) * 100) }}%</td>
                  <td>{{ (n * PICK_SECONDS).toFixed(1) }} s</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <p
          v-if="garden.message"
          class="font-sans text-sm leading-relaxed"
          :class="
            garden.tone === 'good'
              ? 'text-emerald-300'
              : garden.tone === 'bad'
                ? 'text-rose-300'
                : 'text-slate-300'
          "
          data-testid="garden-message"
        >
          {{ garden.message }}
        </p>
        <p v-if="garden.levelDone && garden.earned > 0" class="text-aurora text-sm">
          ◈ +{{ garden.earned }} quantas
        </p>

        <div class="mt-auto flex flex-wrap gap-2">
          <button
            v-if="garden.levelDone || garden.failed"
            class="pixel-btn px-4 py-2"
            data-testid="garden-next"
            @click="garden.proceed()"
          >
            {{
              garden.failed
                ? 'Tentar de novo ⏎'
                : lastStage
                  ? 'Mais uma feira ⏎'
                  : 'Próxima etapa ⏎'
            }}
          </button>
          <button v-if="garden.playing" class="pixel-btn px-4 py-2" @click="garden.showIntro()">
            Ver explicação
          </button>
          <button class="pixel-btn px-4 py-2" @click="garden.close()">Sair (Esc)</button>
        </div>
        <p class="text-xs text-slate-500">
          Setas movem · Enter confirma<template v-if="kind === 'collapse'"> · C colhe</template> ·
          Esc sai
        </p>
      </div>
    </div>
  </section>
</template>
