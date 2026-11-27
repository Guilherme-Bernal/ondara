<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue'

import { LEVELS } from './levels'
import { drawScene, SCENE_HEIGHT, SCENE_WIDTH } from './render'
import { useFishingStore, type PhaseInput } from './stores/fishing'

const fishing = useFishingStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let frame = 0
let last = 0
let time = 0

/** Direção que cada fonte de entrada está pedindo para girar a fase. */
const keys = reactive({ left: false, right: false })
const pointer = ref<PhaseInput>(0)

const input = computed<PhaseInput>(() => {
  const key = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
  if (key !== 0) return key > 0 ? 1 : -1
  return pointer.value
})

const view = computed(() => fishing.view)
const meter = (value: number): string => `${String(Math.round(value * 100))}%`
const playing = computed(() => !fishing.levelDone && view.value.status === 'playing')
const canProceed = computed(
  () => fishing.introPage < 0 && (fishing.levelDone || view.value.status !== 'playing'),
)
const lastStage = computed(() => fishing.levelIndex + 1 >= LEVELS.length)

function loop(now: number): void {
  const dt = (now - last) / 1000
  last = now
  time += dt
  fishing.advance(dt, input.value)
  const context = canvas.value?.getContext('2d')
  if (context) drawScene(context, fishing.sim, time)
  frame = requestAnimationFrame(loop)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.code === 'Escape') {
    fishing.close()
    return
  }
  if (event.code === 'ArrowLeft') keys.left = true
  else if (event.code === 'ArrowRight') keys.right = true
  else if (event.code === 'ArrowUp' && !event.repeat) fishing.tuneLine(1)
  else if (event.code === 'ArrowDown' && !event.repeat) fishing.tuneLine(-1)
  else if ((event.code === 'Enter' || event.code === 'Space') && !event.repeat) fishing.proceed()
  else return
  event.preventDefault()
}

function onKeyup(event: KeyboardEvent): void {
  if (event.code === 'ArrowLeft') keys.left = false
  else if (event.code === 'ArrowRight') keys.right = false
}

function hold(direction: PhaseInput): void {
  pointer.value = direction
}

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
    class="fade-in absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-md"
    role="dialog"
    aria-label="Pescaria do Seu Maré"
  >
    <div class="pixel-box flex w-full max-w-4xl flex-col gap-4 p-4 font-mono md:flex-row md:p-6">
      <div class="flex min-w-0 flex-col items-center gap-3">
        <div class="overflow-hidden border-4 border-black bg-black">
          <canvas
            ref="canvas"
            :width="SCENE_WIDTH"
            :height="SCENE_HEIGHT"
            class="block max-w-full"
            data-testid="fishing-canvas"
          />
        </div>
        <p class="text-xs text-slate-400">
          <span style="color: #a78bfa">sua linha</span> ·
          <span style="color: #67e8f9">peixe</span> · soma em branco
        </p>

        <div class="flex w-full max-w-md flex-col gap-2 text-xs">
          <div class="flex items-center gap-2">
            <span class="w-20 text-slate-400">SINTONIA</span>
            <div class="pixel-bar relative flex-1">
              <div
                :style="{
                  width: meter(view.tuning),
                  background: view.tuning >= view.threshold ? '#7ff0c0' : '#a78bfa',
                }"
              />
              <span
                class="absolute inset-y-0 w-0.5 bg-white"
                :style="{ left: meter(view.threshold) }"
                title="Sintonia mínima para fisgar"
              />
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="w-20 text-slate-400">CAPTURA</span>
            <div class="pixel-bar flex-1">
              <div :style="{ width: meter(view.progress) }" />
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="w-20 text-slate-400">LINHA</span>
            <div class="pixel-bar flex-1">
              <div
                :style="{
                  width: meter(view.tension),
                  background: view.tension > 0.6 ? '#e8484f' : '#fbbf24',
                }"
              />
            </div>
          </div>
          <p class="text-slate-400">
            Frequência: linha {{ view.youFreq.toFixed(1) }} Hz · peixe
            {{ view.fishFreq.toFixed(1) }} Hz
          </p>
        </div>

        <div class="flex gap-2 text-sm select-none">
          <button
            class="pixel-btn px-3 py-2"
            aria-label="Girar fase para a esquerda"
            @pointerdown="hold(-1)"
            @pointerup="hold(0)"
            @pointerleave="hold(0)"
          >
            ◀
          </button>
          <button
            class="pixel-btn px-3 py-2"
            aria-label="Baixar frequência"
            @click="fishing.tuneLine(-1)"
          >
            ▼ Hz
          </button>
          <button
            class="pixel-btn px-3 py-2"
            aria-label="Subir frequência"
            @click="fishing.tuneLine(1)"
          >
            ▲ Hz
          </button>
          <button
            class="pixel-btn px-3 py-2"
            aria-label="Girar fase para a direita"
            @pointerdown="hold(1)"
            @pointerup="hold(0)"
            @pointerleave="hold(0)"
          >
            ▶
          </button>
        </div>
      </div>

      <div v-if="fishing.level" class="flex min-w-0 flex-1 flex-col gap-3">
        <p class="text-xs tracking-widest text-slate-400">
          PESCARIA DO SEU MARÉ · ETAPA {{ fishing.levelIndex + 1 }} / {{ LEVELS.length }}
        </p>
        <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
          {{ fishing.level.title }}
        </h2>
        <div
          v-if="fishing.introPage >= 0"
          class="flex flex-col gap-3 border-2 border-violet-400/60 bg-black/40 p-3"
          data-testid="fishing-intro"
        >
          <p class="text-xs tracking-widest text-violet-300">
            COMO FUNCIONA · {{ fishing.introPage + 1 }} / {{ fishing.level.intro.length }}
          </p>
          <p class="font-sans text-sm leading-relaxed text-slate-200">
            {{ fishing.level.intro[fishing.introPage] }}
          </p>
          <button
            class="pixel-btn self-start px-4 py-2"
            data-testid="fishing-intro-next"
            @click="fishing.proceed()"
          >
            {{
              fishing.introPage + 1 < fishing.level.intro.length
                ? 'Continuar ⏎'
                : 'Entendi, vamos pescar ⏎'
            }}
          </button>
        </div>
        <p class="text-aurora text-sm">▸ {{ fishing.level.goal }}</p>
        <p class="text-xs text-slate-400">
          Peixe {{ Math.min(fishing.fishIndex + 1, fishing.total) }} de {{ fishing.total }} ·
          pescados: {{ fishing.catches }}
        </p>
        <p
          v-if="fishing.introPage < 0 && playing && view.hint"
          class="text-sm text-amber-300"
          data-testid="fishing-hint"
        >
          {{ view.hint }}
        </p>
        <p
          v-if="fishing.introPage < 0 && view.caption"
          class="font-sans text-sm leading-relaxed text-slate-300"
          data-testid="fishing-caption"
        >
          {{ view.caption }}
        </p>
        <p
          v-if="fishing.message"
          class="font-sans text-sm"
          :class="fishing.tone === 'good' ? 'text-emerald-300' : 'text-rose-300'"
          data-testid="fishing-message"
        >
          {{ fishing.message }}
        </p>
        <p v-if="fishing.levelDone && fishing.earned > 0" class="text-aurora text-sm">
          ◈ +{{ fishing.earned }} quantas
        </p>
        <div class="mt-auto flex flex-wrap gap-2">
          <button
            v-if="canProceed"
            class="pixel-btn px-4 py-2"
            data-testid="fishing-next"
            @click="fishing.proceed()"
          >
            {{
              fishing.levelDone
                ? lastStage
                  ? 'Mais uma rodada ⏎'
                  : 'Próxima etapa ⏎'
                : view.status === 'escaped'
                  ? 'Tentar de novo ⏎'
                  : 'Próximo peixe ⏎'
            }}
          </button>
          <button
            v-if="fishing.introPage < 0 && !fishing.levelDone"
            class="pixel-btn px-4 py-2"
            @click="fishing.showIntro()"
          >
            Ver explicação
          </button>
          <button class="pixel-btn px-4 py-2" @click="fishing.close()">Sair (Esc)</button>
        </div>
        <p class="text-xs text-slate-500">
          ← → gira a fase (segure) · ↑ ↓ muda a frequência · Enter confirma
        </p>
      </div>
    </div>
  </section>
</template>
