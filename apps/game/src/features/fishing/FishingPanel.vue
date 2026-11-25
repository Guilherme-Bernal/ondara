<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watchEffect } from 'vue'

import { beatPhase, type WaveShape } from './fishing'
import { LEVELS } from './levels'
import { drawWaves } from './render'
import { useFishingStore } from './stores/fishing'

const fishing = useFishingStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let frame = 0
let last = 0
let time = 0

const timing = computed(() => fishing.level?.kind === 'timing')
const sliders = computed(() => (fishing.level?.kind === 'three' ? ['B', 'C'] : ['B']))
const lastStage = computed(() => fishing.levelIndex + 1 >= LEVELS.length)

const waves = computed<WaveShape[]>(() => {
  if (timing.value) {
    return [
      { amplitude: 1, phase: 0 },
      { amplitude: 1, phase: beatPhase(fishing.t, fishing.period) },
    ]
  }
  return [{ amplitude: 1, phase: 0 }, ...fishing.phases.map((phase) => ({ amplitude: 1, phase }))]
})

function paint(): void {
  const context = canvas.value?.getContext('2d')
  if (context) drawWaves(context, 420, 150, waves.value, time)
}

function loop(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  time += dt * 0.5
  fishing.advance(dt)
  paint()
  frame = requestAnimationFrame(loop)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat && event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return
  if (event.code === 'Escape') {
    fishing.close()
  } else if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault()
    if (fishing.levelDone) fishing.next()
    else if (timing.value) fishing.pull()
    else fishing.lock()
  } else if (event.code === 'ArrowLeft') {
    fishing.setPhase(0, (fishing.phases[0] ?? 0) - 5)
  } else if (event.code === 'ArrowRight') {
    fishing.setPhase(0, (fishing.phases[0] ?? 0) + 5)
  }
}

watchEffect(paint)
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
    class="fade-in absolute inset-0 z-20 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    role="dialog"
    aria-label="Pescaria do Seu Maré"
  >
    <div class="pixel-box flex w-full max-w-4xl flex-col gap-5 p-5 font-mono md:flex-row md:p-6">
      <div class="flex shrink-0 flex-col items-center gap-3">
        <p class="text-aurora text-xs tracking-widest">AS ONDAS DA LINHA</p>
        <div class="overflow-hidden border-4 border-black bg-black">
          <canvas ref="canvas" width="420" height="150" class="block max-w-full" />
        </div>
        <p class="text-xs text-slate-400">
          <span style="color: #a78bfa">A</span> ·
          <span style="color: #67e8f9">B</span>
          <template v-if="sliders.length > 1"> · <span style="color: #fbbf24">C</span></template>
          · soma em branco
        </p>
        <div class="flex gap-1">
          <span
            v-for="(l, i) in LEVELS"
            :key="l.id"
            class="h-2 w-8"
            :class="
              fishing.completed.includes(l.id)
                ? 'bg-aurora'
                : i === fishing.levelIndex
                  ? 'bg-slate-400'
                  : 'bg-slate-700'
            "
          />
        </div>
      </div>

      <div v-if="fishing.level" class="flex min-w-0 flex-1 flex-col gap-4">
        <p class="text-xs tracking-widest text-slate-400">
          PESCARIA DO SEU MARÉ · ETAPA {{ fishing.levelIndex + 1 }} / {{ LEVELS.length }}
        </p>
        <h2 class="text-glow text-lg font-bold tracking-widest uppercase">
          {{ fishing.level.title }}
        </h2>
        <div class="flex flex-col gap-2 font-sans text-sm leading-relaxed text-slate-300">
          <p v-for="line in fishing.level.lesson" :key="line">{{ line }}</p>
        </div>
        <p class="text-aurora text-sm">▸ {{ fishing.level.goal }}</p>

        <div v-if="timing" class="flex flex-col items-center gap-3">
          <div class="w-full max-w-sm">
            <div class="pixel-bar">
              <div
                class="bg-aurora"
                :style="{ width: `${String(Math.round(fishing.beatNow * 100))}%` }"
              />
            </div>
            <p
              class="mt-1 text-center text-xs"
              :class="fishing.biting ? 'text-glow font-bold' : 'text-slate-400'"
            >
              {{
                fishing.biting ? 'O PEIXE ESTÁ MORDENDO! PUXE!' : 'As ondas estão em desencontro...'
              }}
            </p>
          </div>
          <button
            class="pixel-btn px-6 py-2 text-sm"
            :disabled="fishing.levelDone || fishing.cooldown > 0"
            @click="fishing.pull()"
          >
            {{ fishing.cooldown > 0 ? 'Peixe assustado...' : 'Puxar a linha (Espaço)' }}
          </button>
          <p class="text-xs text-slate-400">
            Peixes: {{ fishing.catches }} / {{ fishing.level.catches }} · Fugiram:
            {{ fishing.misses }}
          </p>
        </div>

        <div v-else class="flex flex-col items-center gap-3">
          <label
            v-for="(name, i) in sliders"
            :key="name"
            class="flex w-full max-w-sm flex-col gap-1 text-xs text-slate-300"
          >
            Fase da onda {{ name }}:
            <span class="text-glow font-bold">{{ fishing.phases[i] }}°</span>
            <input
              type="range"
              min="0"
              max="360"
              step="5"
              :value="fishing.phases[i]"
              :disabled="fishing.levelDone"
              @input="fishing.setPhase(i, Number(($event.target as HTMLInputElement).value))"
            />
          </label>
          <p class="text-sm">
            Soma: <span class="text-glow font-bold">{{ fishing.amplitude }}%</span>
            <template v-if="fishing.goalAmplitude !== undefined && !fishing.levelDone">
              · Pedido: <span class="text-aurora font-bold">{{ fishing.goalAmplitude }}%</span>
            </template>
          </p>
          <button
            class="pixel-btn px-5 py-2 text-sm"
            :disabled="fishing.levelDone"
            @click="fishing.lock()"
          >
            Conferir (Enter)
          </button>
        </div>

        <p
          v-if="fishing.message"
          class="font-sans text-sm leading-relaxed"
          :class="{
            'text-emerald-300': fishing.tone === 'good',
            'text-rose-300': fishing.tone === 'bad',
            'text-slate-200': fishing.tone === 'neutral',
          }"
        >
          {{ fishing.message }}
        </p>
        <p v-if="fishing.levelDone && fishing.earned > 0" class="text-glow text-sm font-bold">
          +{{ fishing.earned }} quantas!
        </p>
        <button
          v-if="fishing.levelDone"
          class="pixel-btn self-end px-4 py-2 text-sm"
          @click="fishing.next()"
        >
          {{ lastStage ? 'Outra rodada (Enter)' : 'Próxima etapa (Enter)' }}
        </button>
        <p class="mt-auto text-xs text-slate-500">
          Espaço puxa a linha · setas giram a fase da onda B · Esc sai e guarda o progresso
        </p>
      </div>
    </div>
  </section>
</template>
