<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { drawMap, minimapScale } from '../minimap/render'
import { getMap } from '../world/maps'
import { isUseful, letterOf, placeValues, remaining } from './bits'
import { LEVELS } from './levels'
import { useBinaryStore } from './stores/binary'

const SCALE_BOX = { width: 280, height: 210 }
const binary = useBinaryStore()
const dialog = useDialogStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const valley = getMap('vale')
const scale = minimapScale(valley, SCALE_BOX.width, SCALE_BOX.height)
/** Número que o jogador está prestes a perguntar no jogo de perguntas. */
const cursor = ref(8)

const places = computed(() => placeValues(binary.bits.length))
const letter = computed(() => (binary.level?.kind === 'byte' ? letterOf(binary.value) : ''))
const showingLevel = computed(() => !binary.done || binary.levelDone || binary.message !== '')
const finale = computed(() => binary.done && !binary.levelDone)
const cells = computed(() => Array.from({ length: binary.search?.size ?? 0 }, (_, i) => i))

function paint(): void {
  const context = canvas.value?.getContext('2d')
  if (context) drawMap(context, valley, scale)
}

/** Fecha o desafio e o Shannon entrega o Ábaco de Bits. */
function finish(): void {
  binary.close()
  dialog.open('shannon-abaco')
}

function moveCursor(step: number): void {
  const size = binary.search?.size ?? 16
  cursor.value = Math.min(size - 1, Math.max(0, cursor.value + step))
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
    else if (binary.levelDone) binary.next()
    else if (binary.level?.kind === 'search') binary.askBelow(cursor.value)
  } else if (event.code === 'ArrowLeft') {
    moveCursor(-1)
  } else if (event.code === 'ArrowRight') {
    moveCursor(1)
  } else if (event.code.startsWith('Digit')) {
    binary.toggle(Number(event.code.slice(5)) - 1)
  }
}

watch(() => binary.completed.length, paint)
watch(
  () => binary.level?.id,
  () => {
    cursor.value = 8
  },
)
onMounted(() => {
  paint()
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
    aria-label="Desafio do Shannon"
  >
    <div class="pixel-box flex w-full max-w-4xl flex-col gap-5 p-5 font-mono md:flex-row md:p-6">
      <div class="flex shrink-0 flex-col items-center gap-3">
        <p class="text-aurora text-xs tracking-widest">MAPA DO VALE</p>
        <div class="overflow-hidden border-4 border-black bg-black">
          <canvas
            ref="canvas"
            :width="valley.width * scale"
            :height="valley.height * scale"
            class="block transition-[filter] duration-700"
            :style="{ filter: `blur(${String(binary.blur)}px)`, imageRendering: 'pixelated' }"
          />
        </div>
        <div class="w-full">
          <div class="pixel-bar">
            <div
              class="bg-aurora"
              :style="{ width: `${String((binary.completed.length / LEVELS.length) * 100)}%` }"
            />
          </div>
          <p class="mt-1 text-center text-xs text-slate-400">
            Nitidez {{ binary.completed.length }} / {{ LEVELS.length }}
          </p>
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-4">
        <template v-if="finale">
          <p class="text-glow text-xl font-bold tracking-widest">MAPA NÍTIDO!</p>
          <p class="font-sans leading-relaxed text-slate-300">
            Você entendeu o bit, os números, a informação e o byte, e a névoa do mapa sumiu. O
            Shannon quer te dar uma coisa.
          </p>
          <button class="pixel-btn self-end px-4 py-2 text-sm" @click="finish()">
            Falar com o Shannon (Enter)
          </button>
        </template>
        <template v-else-if="binary.level && showingLevel">
          <p class="text-xs tracking-widest text-slate-400">
            DESAFIO DO SHANNON · ETAPA {{ binary.levelIndex + 1 }} / {{ LEVELS.length }}
          </p>
          <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
            {{ binary.level.title }}
          </h2>
          <div class="flex flex-col gap-2 font-sans text-sm leading-relaxed text-slate-300">
            <p v-for="line in binary.level.lesson" :key="line">{{ line }}</p>
          </div>
          <p class="text-aurora text-sm">▸ {{ binary.level.goal }}</p>

          <div v-if="binary.level.kind !== 'search'" class="flex flex-col items-center gap-3">
            <div class="flex flex-wrap justify-center gap-2">
              <button
                v-for="(bit, index) in binary.bits"
                :key="index"
                class="pixel-btn flex w-14 flex-col items-center gap-1 px-1 py-2 text-xs"
                :class="{ 'border-glow! bg-indigo-950!': bit === 1 }"
                :disabled="binary.levelDone"
                :aria-label="`Bit ${String(index + 1)}, vale ${String(places[index])}`"
                @click="binary.toggle(index)"
              >
                <span class="text-slate-400">{{ places[index] }}</span>
                <span class="text-2xl" :class="bit === 1 ? 'text-glow' : 'text-slate-600'">{{
                  bit
                }}</span>
                <span class="text-slate-500">{{ index + 1 }}</span>
              </button>
            </div>
            <p class="text-sm">
              Valor: <span class="text-glow font-bold">{{ binary.value }}</span>
              <template v-if="letter">
                · Letra: <span class="text-glow font-bold">{{ letter }}</span>
              </template>
              <template v-if="binary.target !== undefined && !binary.levelDone">
                · Objetivo: <span class="text-aurora font-bold">{{ binary.target }}</span>
                <template v-if="binary.level.kind === 'byte'">
                  ({{ letterOf(binary.target) }})
                </template>
              </template>
            </p>
          </div>

          <div v-else-if="binary.search" class="flex flex-col items-center gap-3">
            <div class="flex flex-wrap justify-center gap-1">
              <button
                v-for="n in cells"
                :key="n"
                class="pixel-btn h-10 w-10 text-sm"
                :class="{
                  'opacity-30': n < binary.search.lo || n > binary.search.hi,
                  'border-glow! bg-indigo-950!': n === cursor,
                }"
                :disabled="binary.levelDone"
                @click="cursor = n"
              >
                {{ n }}
              </button>
            </div>
            <button
              class="pixel-btn px-4 py-2 text-sm"
              :disabled="binary.levelDone"
              @click="binary.askBelow(cursor)"
            >
              O número é menor que {{ cursor }}? (Enter)
            </button>
            <p class="text-xs text-slate-400">
              Perguntas: {{ binary.search.questions }} · Possibilidades:
              {{ remaining(binary.search) }}
              <template v-if="!isUseful(binary.search, cursor) && !binary.levelDone">
                · esse corte não ajuda
              </template>
            </p>
          </div>

          <p
            v-if="binary.message"
            class="font-sans text-sm leading-relaxed"
            :class="{
              'text-emerald-300': binary.tone === 'good',
              'text-rose-300': binary.tone === 'bad',
              'text-slate-200': binary.tone === 'neutral',
            }"
          >
            {{ binary.message }}
          </p>
          <button
            v-if="binary.levelDone"
            class="pixel-btn self-end px-4 py-2 text-sm"
            @click="binary.next()"
          >
            {{
              binary.levelIndex + 1 < LEVELS.length ? 'Próxima etapa (Enter)' : 'Concluir (Enter)'
            }}
          </button>
        </template>
        <p class="mt-auto text-xs text-slate-500">
          Teclas 1 a 8 viram os bits · setas e Enter no jogo de perguntas · Esc sai e guarda o
          progresso
        </p>
      </div>
    </div>
  </section>
</template>
