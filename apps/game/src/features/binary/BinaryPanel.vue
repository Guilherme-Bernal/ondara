<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useDialogStore } from '../dialog/stores/dialog'
import { drawMap, minimapScale } from '../minimap/render'
import { getMap } from '../world/maps'
import { QUESTIONS } from './questions'
import { useBinaryStore } from './stores/binary'

const SCALE_BOX = { width: 280, height: 210 }
const binary = useBinaryStore()
const dialog = useDialogStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const valley = getMap('vale')
const scale = minimapScale(valley, SCALE_BOX.width, SCALE_BOX.height)

function paint(): void {
  const context = canvas.value?.getContext('2d')
  if (context) drawMap(context, valley, scale)
}

/** Fecha o desafio e o Shannon entrega o Ábaco de Bits. */
function finish(): void {
  binary.close()
  dialog.open('shannon-abaco')
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    binary.close()
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault()
    if (binary.done) finish()
    else if (binary.feedback) binary.next()
  } else if (event.code.startsWith('Digit')) {
    binary.answer(Number(event.code.slice(5)) - 1)
  }
}

watch(() => binary.done, paint)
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
    <div class="pixel-box flex w-full max-w-3xl flex-col gap-5 p-5 font-mono md:flex-row md:p-6">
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
              :style="{ width: `${String((binary.solved.length / QUESTIONS.length) * 100)}%` }"
            />
          </div>
          <p class="mt-1 text-center text-xs text-slate-400">
            Nitidez {{ binary.solved.length }} / {{ QUESTIONS.length }}
          </p>
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-4">
        <template v-if="binary.question">
          <p class="text-xs tracking-widest text-slate-400">
            DESAFIO DO SHANNON · {{ binary.solved.length + 1 }} / {{ QUESTIONS.length }}
          </p>
          <p class="font-sans text-lg leading-snug">{{ binary.question.prompt }}</p>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="(option, index) in binary.question.options"
              :key="option"
              class="pixel-btn px-3 py-3 text-left text-sm"
              :class="{
                'border-emerald-400! bg-emerald-950!':
                  binary.feedback && index === binary.question.answer,
                'border-rose-400! bg-rose-950!':
                  binary.feedback && !binary.feedback.correct && index === binary.feedback.chosen,
              }"
              :disabled="binary.feedback !== undefined"
              @click="binary.answer(index)"
            >
              <span class="text-aurora mr-2">{{ index + 1 }}</span>{{ option }}
            </button>
          </div>
          <template v-if="binary.feedback">
            <p class="font-sans text-sm leading-relaxed text-slate-200">
              <span
                class="font-bold"
                :class="binary.feedback.correct ? 'text-emerald-300' : 'text-rose-300'"
              >
                {{ binary.feedback.correct ? 'Certo!' : 'Quase. Tente de novo.' }}
              </span>
              {{ binary.feedback.correct ? binary.question.explanation : '' }}
            </p>
            <button class="pixel-btn self-end px-4 py-2 text-sm" @click="binary.next()">
              {{ binary.feedback.correct ? 'Próxima (Enter)' : 'Tentar de novo (Enter)' }}
            </button>
          </template>
        </template>
        <template v-else>
          <p class="text-glow text-xl font-bold tracking-widest">MAPA NÍTIDO!</p>
          <p class="font-sans leading-relaxed text-slate-300">
            Você acertou tudo e a névoa do mapa sumiu. O Shannon quer te dar uma coisa.
          </p>
          <button class="pixel-btn self-end px-4 py-2 text-sm" @click="finish()">
            Falar com o Shannon (Enter)
          </button>
        </template>
        <p class="mt-auto text-xs text-slate-500">
          Teclas 1 a 4 respondem · Esc sai e guarda o progresso
        </p>
      </div>
    </div>
  </section>
</template>
