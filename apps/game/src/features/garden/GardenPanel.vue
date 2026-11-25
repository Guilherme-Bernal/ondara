<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'

import { useWalletStore } from '../wallet/stores/wallet'
import { chanceOfEnough } from './garden'
import {
  JAR_PRICE,
  JARS_TO_FILL,
  LEVELS,
  NEED,
  PAIRS_PER_ROW,
  STALL_ROUNDS,
  TOMATO_COST,
  TOMATOES_TO_HARVEST,
} from './levels'
import { useGardenStore } from './stores/garden'

const garden = useGardenStore()
const wallet = useWalletStore()

const kind = computed(() => garden.level?.kind)
const lastStage = computed(() => garden.levelIndex + 1 >= LEVELS.length)
const chance = computed(() => Math.round(chanceOfEnough(garden.picks, NEED) * 100))
const expected = computed(
  () =>
    Math.round(
      chanceOfEnough(garden.picks, NEED) * JAR_PRICE * 10 - garden.picks * TOMATO_COST * 10,
    ) / 10,
)
const lastPairText = computed(() => {
  const last = garden.lastPair
  if (!last) return ''
  const bed = (n: number): string => (n === 0 ? 'esq.' : 'dir.')
  return `${bed(last.result.first)} e ${bed(last.result.second)}`
})

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat && event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return
  if (event.code === 'Escape') {
    garden.close()
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    if (garden.levelDone) garden.next()
    else if (kind.value === 'collapse') garden.look()
    else if (kind.value === 'enough' || kind.value === 'stall') garden.pick()
  } else if (event.code === 'ArrowLeft') {
    garden.setPicks(garden.picks - 1)
  } else if (event.code === 'ArrowRight') {
    garden.setPicks(garden.picks + 1)
  } else if (event.code === 'KeyR' && kind.value === 'collapse') {
    garden.lookAgain()
  } else if (event.code === 'Digit1' || event.code === 'Digit2') {
    const n = event.code === 'Digit1' ? 0 : 1
    if (kind.value === 'collapse') garden.harvest(n)
    else if (kind.value === 'twins') garden.pair(n === 0 ? 'comum' : 'gemea')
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
    aria-label="Horta da Dona Fase"
  >
    <div class="pixel-box flex w-full max-w-4xl flex-col gap-5 p-5 font-mono md:flex-row md:p-6">
      <div class="flex shrink-0 flex-col items-center gap-3 md:w-60">
        <p class="text-aurora text-xs tracking-widest">MOLHO DA DONA FASE</p>
        <div v-if="kind === 'collapse'" class="flex gap-3">
          <div
            v-for="bed in [0, 1]"
            :key="bed"
            class="flex h-28 w-24 flex-col items-center justify-center gap-1 border-4 border-black bg-amber-900/70"
          >
            <span
              class="h-9 w-9 rounded-full border-2 border-black"
              :class="
                garden.seen === undefined
                  ? 'bg-rose-500/40'
                  : garden.seen === bed
                    ? 'bg-rose-500'
                    : 'bg-transparent opacity-20'
              "
            />
            <span class="text-xs text-amber-200">
              {{ garden.seen === undefined ? '?' : garden.seen === bed ? 'aqui' : 'vazio' }}
            </span>
          </div>
        </div>
        <div v-else-if="kind === 'twins'" class="flex flex-col gap-2">
          <p
            v-for="row in ['comum', 'gemea'] as const"
            :key="row"
            class="border-2 border-black bg-amber-900/70 px-3 py-2 text-xs text-amber-100"
          >
            {{ row === 'gemea' ? 'Fileira gêmea' : 'Fileira comum' }}<br />
            <span class="text-glow font-bold">
              {{ garden.rows[row].matches }} / {{ garden.rows[row].pairs }}
            </span>
            no mesmo canteiro
          </p>
          <p v-if="garden.lastPair" class="text-center text-xs text-slate-400">
            Último par: {{ lastPairText }}
          </p>
        </div>
        <div v-else class="flex flex-col items-center gap-2">
          <div class="flex flex-wrap justify-center gap-1">
            <span
              v-for="n in garden.picks"
              :key="n"
              class="h-6 w-6 rounded-full border-2 border-black"
              :class="
                garden.lastRipe === undefined
                  ? 'bg-rose-500'
                  : n <= garden.lastRipe
                    ? 'bg-rose-500'
                    : 'bg-green-700'
              "
            />
          </div>
          <p class="text-xs text-slate-400">
            <template v-if="garden.lastRipe === undefined"
              >Tomates a colher: {{ garden.picks }}</template
            >
            <template v-else>{{ garden.lastRipe }} no ponto, o resto verde</template>
          </p>
        </div>
        <p class="text-sm text-amber-300">◈ {{ wallet.quantas }} quantas</p>
        <div class="flex gap-1">
          <span
            v-for="(l, i) in LEVELS"
            :key="l.id"
            class="h-2 w-8"
            :class="
              garden.completed.includes(l.id)
                ? 'bg-aurora'
                : i === garden.levelIndex
                  ? 'bg-slate-400'
                  : 'bg-slate-700'
            "
          />
        </div>
      </div>

      <div v-if="garden.level" class="flex min-w-0 flex-1 flex-col gap-4">
        <p class="text-xs tracking-widest text-slate-400">
          RECEITA · PASSO {{ garden.levelIndex + 1 }} / {{ LEVELS.length }}
        </p>
        <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
          {{ garden.level.title }}
        </h2>
        <div class="flex flex-col gap-2 font-sans text-sm leading-relaxed text-slate-300">
          <p v-for="line in garden.level.lesson" :key="line">{{ line }}</p>
        </div>
        <p class="text-aurora text-sm">▸ {{ garden.level.goal }}</p>

        <div v-if="kind === 'collapse'" class="flex flex-col items-center gap-3">
          <div class="flex flex-wrap justify-center gap-2">
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="garden.levelDone || garden.seen !== undefined"
              @click="garden.look()"
            >
              Olhar (Enter)
            </button>
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="garden.levelDone || garden.seen === undefined"
              @click="garden.lookAgain()"
            >
              Olhar de novo (R)
            </button>
          </div>
          <div class="flex gap-2">
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="garden.levelDone"
              @click="garden.harvest(0)"
            >
              Colher à esquerda (1)
            </button>
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="garden.levelDone"
              @click="garden.harvest(1)"
            >
              Colher à direita (2)
            </button>
          </div>
          <p class="text-xs text-slate-400">
            Tomates: {{ garden.harvested }} / {{ TOMATOES_TO_HARVEST }} · Conferências:
            {{ garden.confirms }}
          </p>
        </div>

        <div v-else-if="kind === 'twins'" class="flex flex-col items-center gap-3">
          <div class="flex gap-2">
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="garden.levelDone || garden.rows.comum.pairs >= PAIRS_PER_ROW"
              @click="garden.pair('comum')"
            >
              Colher par comum (1)
            </button>
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="garden.levelDone || garden.rows.gemea.pairs >= PAIRS_PER_ROW"
              @click="garden.pair('gemea')"
            >
              Colher par gêmeo (2)
            </button>
          </div>
        </div>

        <div v-else class="flex flex-col items-center gap-3">
          <div class="flex items-center gap-3">
            <button
              class="pixel-btn px-3 py-1 text-sm"
              :disabled="garden.levelDone"
              @click="garden.setPicks(garden.picks - 1)"
            >
              −
            </button>
            <span class="text-sm">
              Colher <span class="text-glow font-bold">{{ garden.picks }}</span> tomates
            </span>
            <button
              class="pixel-btn px-3 py-1 text-sm"
              :disabled="garden.levelDone"
              @click="garden.setPicks(garden.picks + 1)"
            >
              +
            </button>
          </div>
          <p class="text-xs text-slate-400">
            Chance de encher o vidro (≥ {{ NEED }} no ponto):
            <span class="text-glow font-bold">{{ chance }}%</span>
            <template v-if="kind === 'stall'">
              · Ganho esperado: {{ expected >= 0 ? '+' : '' }}{{ expected }}
            </template>
          </p>
          <button
            class="pixel-btn px-5 py-2 text-sm"
            :disabled="garden.levelDone"
            @click="garden.pick()"
          >
            Colher (Enter)
          </button>
          <p class="text-xs text-slate-400">
            <template v-if="kind === 'enough'"
              >Vidros: {{ garden.jars }} / {{ JARS_TO_FILL }} · Rodadas:
              {{ garden.rounds }}</template
            >
            <template v-else>
              Rodada {{ garden.rounds }} / {{ STALL_ROUNDS }} · Vidros: {{ garden.jars }} · Total:
              {{ garden.profit >= 0 ? '+' : '' }}{{ garden.profit }}
            </template>
          </p>
        </div>

        <p
          v-if="garden.message"
          class="font-sans text-sm leading-relaxed"
          :class="{
            'text-emerald-300': garden.tone === 'good',
            'text-rose-300': garden.tone === 'bad',
            'text-slate-200': garden.tone === 'neutral',
          }"
        >
          {{ garden.message }}
        </p>
        <p v-if="garden.levelDone && garden.earned > 0" class="text-glow text-sm font-bold">
          +{{ garden.earned }} quantas!
        </p>
        <button
          v-if="garden.levelDone"
          class="pixel-btn self-end px-4 py-2 text-sm"
          @click="garden.next()"
        >
          {{ lastStage ? 'Outra rodada (Enter)' : 'Próximo passo (Enter)' }}
        </button>
        <p class="mt-auto text-xs text-slate-500">
          Teclas 1 e 2 escolhem · ← → mudam a quantidade · Esc sai e guarda o progresso
        </p>
      </div>
    </div>
  </section>
</template>
