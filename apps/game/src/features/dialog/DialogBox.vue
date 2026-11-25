<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { audio } from '../audio'
import { useDialogStore } from './stores/dialog'

const CHARS_PER_SECOND = 45
/** A cada quantas letras a voz do personagem faz um "bip". */
const BLIP_EVERY = 2
const NEXT_KEYS = ['KeyE', 'Enter', 'Space']

const dialog = useDialogStore()
const shown = ref(0)
const text = computed(() => dialog.line ?? '')
const finished = computed(() => shown.value >= text.value.length)
const fullscreen = computed(() => dialog.style === 'fullscreen')

let timer: ReturnType<typeof setInterval> | undefined

/** Cada personagem tem um tom de voz próprio, vindo do nome. */
function voiceSeed(name: string | undefined): number {
  return [...(name ?? '')].reduce((sum, char) => sum + char.charCodeAt(0), 0)
}

function blip(): void {
  const letter = text.value.charAt(shown.value - 1)
  if (letter === ' ' || shown.value % BLIP_EVERY !== 0) return
  audio.sfx('blip', voiceSeed(dialog.speaker) + shown.value)
}

function startTyping(): void {
  clearInterval(timer)
  shown.value = 0
  timer = setInterval(() => {
    shown.value++
    blip()
    if (finished.value) clearInterval(timer)
  }, 1000 / CHARS_PER_SECOND)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    dialog.close()
  } else if (NEXT_KEYS.includes(event.code)) {
    event.preventDefault()
    if (finished.value) dialog.next()
    else shown.value = text.value.length
  }
}

watch(text, startTyping, { immediate: true })
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <section
    v-if="fullscreen"
    class="absolute inset-0 z-10 flex items-end justify-center gap-12 bg-black/70 p-12 backdrop-blur-md"
    role="dialog"
    aria-live="polite"
  >
    <div
      class="from-aurora to-glow mb-4 flex h-96 w-72 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-9xl font-bold text-white shadow-2xl"
      aria-hidden="true"
    >
      {{ dialog.speaker?.charAt(0) }}
    </div>
    <div class="border-aurora/60 mb-4 w-full max-w-2xl rounded-lg border-2 bg-black/80 p-6">
      <p class="text-glow mb-3 text-lg font-bold tracking-widest uppercase">{{ dialog.speaker }}</p>
      <p class="min-h-28 text-xl leading-relaxed">{{ text.slice(0, shown) }}</p>
      <p v-if="finished" class="text-aurora mt-3 text-right text-sm">E ▸</p>
    </div>
  </section>
  <section
    v-else
    class="border-aurora/60 absolute right-8 bottom-8 left-8 mx-auto max-w-3xl rounded-lg border-2 bg-black/80 p-5 backdrop-blur"
    role="dialog"
    aria-live="polite"
  >
    <p class="text-glow mb-2 text-sm font-bold tracking-widest uppercase">{{ dialog.speaker }}</p>
    <p class="min-h-16 text-lg leading-relaxed">{{ text.slice(0, shown) }}</p>
    <p v-if="finished" class="text-aurora mt-2 text-right text-sm">E ▸</p>
  </section>
</template>
