<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  BASE_BIAS,
  BET_BALLS,
  BIASES,
  CHECK_BALLS,
  GAME_BALLS,
  GAME_ROUNDS,
  LEVELS,
  QUBIT_TARGETS,
  WARMUP_BALLS,
} from './levels'
import { bucketChances, chanceRight } from './plinko'
import { BOARD_HEIGHT, BOARD_WIDTH, drawBoard } from './render'
import { useCoinStore, type TurnInput } from './stores/coin'

const coin = useCoinStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let frame = 0
let last = 0

const keys = reactive({ left: false, right: false })
const pointer = ref<TurnInput>(0)
const input = computed<TurnInput>(() => {
  const key = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
  if (key !== 0) return key > 0 ? 1 : -1
  return pointer.value
})

const kind = computed(() => coin.level?.kind)
const lastStage = computed(() => coin.levelIndex + 1 >= LEVELS.length)
const playing = computed(() => coin.introPage < 0 && !coin.levelDone)
const qubitKind = computed(() => kind.value === 'qubit' || kind.value === 'game')
const wantedChance = computed(() => QUBIT_TARGETS.at(coin.targetIndex) ?? 0)

/** Baldes possíveis para a aposta da etapa 1. */
const buckets = computed(() => Array.from({ length: coin.rows + 1 }, (_, i) => i))

/** Chance teórica de cada balde, quando faz sentido mostrá-la. */
const expected = computed<number[] | undefined>(() => {
  if (qubitKind.value) return bucketChances(coin.rows, chanceRight(coin.theta))
  if (kind.value === 'fair' && (coin.bet !== undefined || coin.levelDone)) {
    return bucketChances(coin.rows, BASE_BIAS / 100)
  }
  return undefined
})

function paint(): void {
  const context = canvas.value?.getContext('2d')
  if (!context) return
  drawBoard(context, {
    rows: coin.rows,
    counts: coin.counts,
    landed: coin.landed,
    expected: expected.value,
    target: kind.value === 'game' ? coin.target : undefined,
    bet: kind.value === 'fair' ? coin.bet : undefined,
    flights: coin.flights,
  })
}

function loop(now: number): void {
  const dt = (now - last) / 1000
  last = now
  coin.advance(dt, input.value)
  paint()
  frame = requestAnimationFrame(loop)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.code === 'Escape') {
    coin.close()
    return
  }
  if (event.code === 'ArrowLeft') keys.left = true
  else if (event.code === 'ArrowRight') keys.right = true
  else if ((event.code === 'Enter' || event.code === 'Space') && !event.repeat) coin.proceed()
  else return
  event.preventDefault()
}

function onKeyup(event: KeyboardEvent): void {
  if (event.code === 'ArrowLeft') keys.left = false
  else if (event.code === 'ArrowRight') keys.right = false
}

function hold(direction: TurnInput): void {
  pointer.value = direction
}

/** Posição da ponta da seta do qubit no círculo (θ = 0 aponta para cima). */
const arrow = computed(() => {
  const angle = (coin.theta * Math.PI) / 180
  return { x: 50 + 38 * Math.sin(angle), y: 50 - 38 * Math.cos(angle) }
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('keyup', onKeyup)
  last = performance.now()
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('keyup', onKeyup)
  cancelAnimationFrame(frame)
})
</script>

<template>
  <section
    class="fade-in absolute inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-md md:items-center"
    role="dialog"
    aria-label="Plinko do Bit"
  >
    <div class="pixel-box flex w-full max-w-5xl flex-col gap-4 p-4 font-mono md:flex-row md:p-6">
      <div class="flex min-w-0 flex-col items-center gap-3">
        <div class="overflow-hidden border-4 border-black bg-black">
          <canvas
            ref="canvas"
            :width="BOARD_WIDTH"
            :height="BOARD_HEIGHT"
            class="block max-w-full"
            data-testid="coin-canvas"
          />
        </div>
        <p class="text-xs text-slate-400">
          <span style="color: #a78bfa">barras</span> = onde as bolinhas caíram ·
          <span v-if="expected">linhas brancas = chance calculada</span>
          <span v-else>cada balde mostra quantas caíram</span>
        </p>

        <div v-if="playing" class="flex flex-wrap items-center justify-center gap-2 text-sm">
          <template v-if="kind === 'fair' || kind === 'biased'">
            <button
              class="pixel-btn px-3 py-2"
              :disabled="coin.busy || coin.phase !== 'drop'"
              data-testid="coin-drop-1"
              @click="coin.drop(1)"
            >
              Soltar 1 ⏎
            </button>
            <button
              class="pixel-btn px-3 py-2"
              :disabled="coin.busy || coin.phase !== 'drop'"
              data-testid="coin-drop-10"
              @click="coin.drop(10)"
            >
              Soltar 10
            </button>
          </template>
          <template v-else>
            <button
              class="pixel-btn px-3 py-2"
              aria-label="Diminuir o ângulo"
              @pointerdown="hold(-1)"
              @pointerup="hold(0)"
              @pointerleave="hold(0)"
            >
              ◀
            </button>
            <button
              v-if="kind === 'qubit'"
              class="pixel-btn px-3 py-2"
              :disabled="coin.busy"
              data-testid="coin-lock"
              @click="coin.lockAndDrop()"
            >
              Fixar e soltar {{ CHECK_BALLS }} ⏎
            </button>
            <button
              v-else
              class="pixel-btn px-3 py-2"
              :disabled="coin.busy || coin.ballsThisRound >= GAME_BALLS"
              data-testid="coin-fire"
              @click="coin.fire()"
            >
              Soltar bolinha ⏎
            </button>
            <button
              class="pixel-btn px-3 py-2"
              aria-label="Aumentar o ângulo"
              @pointerdown="hold(1)"
              @pointerup="hold(0)"
              @pointerleave="hold(0)"
            >
              ▶
            </button>
          </template>
        </div>
      </div>

      <div v-if="coin.level" class="flex min-w-0 flex-1 flex-col gap-3">
        <p class="text-xs tracking-widest text-slate-400">
          PLINKO DO BIT · ETAPA {{ coin.levelIndex + 1 }} / {{ LEVELS.length }}
        </p>
        <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
          {{ coin.level.title }}
        </h2>

        <div
          v-if="coin.introPage >= 0"
          class="flex flex-col gap-3 border-2 border-violet-400/60 bg-black/40 p-3"
          data-testid="coin-intro"
        >
          <p class="text-xs tracking-widest text-violet-300">
            COMO FUNCIONA · {{ coin.introPage + 1 }} / {{ coin.level.intro.length }}
          </p>
          <p class="font-sans text-sm leading-relaxed text-slate-200">
            {{ coin.level.intro[coin.introPage] }}
          </p>
          <button
            class="pixel-btn self-start px-4 py-2"
            data-testid="coin-intro-next"
            @click="coin.proceed()"
          >
            {{
              coin.introPage + 1 < coin.level.intro.length
                ? 'Continuar ⏎'
                : 'Entendi, vamos jogar ⏎'
            }}
          </button>
        </div>

        <p class="text-aurora text-sm">▸ {{ coin.level.goal }}</p>

        <template v-if="playing">
          <!-- Etapa 1 -->
          <p v-if="kind === 'fair'" class="text-xs text-slate-400">
            Bolinhas soltas: {{ coin.landed }}
            <template v-if="coin.phase === 'drop'">
              · faltam {{ Math.max(0, WARMUP_BALLS - coin.landed) }} para a aposta</template
            >
          </p>
          <div v-if="kind === 'fair' && coin.phase === 'answer'" class="flex flex-col gap-2">
            <p class="text-sm text-amber-300">
              Qual balde vai receber mais bolinhas em {{ BET_BALLS }} lançamentos?
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="b in buckets"
                :key="b"
                class="pixel-btn px-3 py-2"
                :disabled="coin.busy"
                :data-testid="`coin-bet-${String(b)}`"
                @click="coin.placeBet(b)"
              >
                Balde {{ b }}
              </button>
            </div>
          </div>

          <!-- Etapa 2 -->
          <template v-if="kind === 'biased'">
            <p class="text-xs text-slate-400">
              Bolinhas: {{ coin.landed }} · passos para a esquerda:
              <span class="text-amber-300" data-testid="coin-left">{{
                coin.moves === 0 ? '—' : `${String(Math.round(coin.leftPercent))}%`
              }}</span>
              ({{ coin.leftMoves }} de {{ coin.moves }})
            </p>
            <div v-if="coin.phase === 'answer'" class="flex flex-col gap-2">
              <p class="text-sm text-amber-300">
                Qual é a chance de cada pino mandar para a esquerda?
              </p>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="b in BIASES"
                  :key="b"
                  class="pixel-btn px-3 py-2"
                  :disabled="coin.busy"
                  :data-testid="`coin-bias-${String(b)}`"
                  @click="coin.answerBias(b)"
                >
                  {{ b }}%
                </button>
              </div>
            </div>
          </template>

          <!-- Etapas 3 e 4: seta do qubit e chances -->
          <div v-if="qubitKind" class="flex items-center gap-4">
            <svg viewBox="0 0 100 100" class="h-24 w-24 shrink-0" aria-label="Seta do qubit">
              <circle cx="50" cy="50" r="40" fill="none" stroke="#34346a" stroke-width="2" />
              <line x1="50" y1="50" :x2="arrow.x" :y2="arrow.y" stroke="#fbbf24" stroke-width="3" />
              <circle :cx="arrow.x" :cy="arrow.y" r="4" fill="#fbbf24" />
              <text x="50" y="9" text-anchor="middle" font-size="8" fill="#94a3b8">|0⟩ cara</text>
              <text x="50" y="98" text-anchor="middle" font-size="8" fill="#94a3b8">|1⟩ coroa</text>
            </svg>
            <div class="flex flex-col gap-1 text-sm">
              <p>
                Ângulo θ =
                <span class="text-amber-300" data-testid="coin-theta"
                  >{{ coin.theta.toFixed(0) }}°</span
                >
              </p>
              <p>
                Chance de cara (esquerda) = cos²(θ/2) =
                <span class="text-amber-300" data-testid="coin-chance"
                  >{{ coin.headsChance.toFixed(0) }}%</span
                >
              </p>
              <p v-if="kind === 'qubit'" class="text-violet-300">
                Pedido do Bit: {{ wantedChance }}% de cara ({{ coin.targetIndex + 1 }} de
                {{ QUBIT_TARGETS.length }})
              </p>
              <template v-else>
                <p class="text-violet-300">
                  Rodada {{ coin.round + 1 }} de {{ GAME_ROUNDS }} · alvo: balde {{ coin.target }} ·
                  bolinhas {{ coin.ballsThisRound }} de {{ GAME_BALLS }}
                </p>
                <p>
                  Chance de acertar o alvo agora:
                  <span class="text-amber-300" data-testid="coin-hit"
                    >{{ (coin.hitChance * 100).toFixed(0) }}%</span
                  >
                </p>
                <p class="text-xs text-slate-400">Acertos: {{ coin.hits }}</p>
              </template>
            </div>
          </div>
        </template>

        <p
          v-if="coin.message"
          class="font-sans text-sm leading-relaxed"
          :class="
            coin.tone === 'good'
              ? 'text-emerald-300'
              : coin.tone === 'bad'
                ? 'text-rose-300'
                : 'text-slate-300'
          "
          data-testid="coin-message"
        >
          {{ coin.message }}
        </p>
        <p v-if="coin.levelDone && coin.earned > 0" class="text-aurora text-sm">
          ◈ +{{ coin.earned }} quantas
        </p>

        <div class="mt-auto flex flex-wrap gap-2">
          <button
            v-if="coin.levelDone"
            class="pixel-btn px-4 py-2"
            data-testid="coin-next"
            @click="coin.proceed()"
          >
            {{ lastStage ? 'Mais uma rodada ⏎' : 'Próxima etapa ⏎' }}
          </button>
          <button v-if="playing" class="pixel-btn px-4 py-2" @click="coin.showIntro()">
            Ver explicação
          </button>
          <button class="pixel-btn px-4 py-2" @click="coin.close()">Sair (Esc)</button>
        </div>
        <p class="text-xs text-slate-500">
          <template v-if="qubitKind">← → gira o ângulo (segure) · </template>Enter confirma · Esc
          sai
        </p>
      </div>
    </div>
  </section>
</template>
