<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useDialogStore } from './stores/dialog'

const CHARS_PER_SECOND = 45
const NEXT_KEYS = ['KeyE', 'Enter', 'Space']

const dialog = useDialogStore()
const shown = ref(0)
const text = computed(() => dialog.line ?? '')
const finished = computed(() => shown.value >= text.value.length)

let timer: ReturnType<typeof setInterval> | undefined

function startTyping(): void {
  clearInterval(timer)
  shown.value = 0
  timer = setInterval(() => {
    shown.value++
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
    class="border-aurora/60 absolute right-8 bottom-8 left-8 mx-auto max-w-3xl rounded-lg border-2 bg-black/80 p-5 backdrop-blur"
    role="dialog"
    aria-live="polite"
  >
    <p class="text-glow mb-2 text-sm font-bold tracking-widest uppercase">{{ dialog.speaker }}</p>
    <p class="min-h-16 text-lg leading-relaxed">{{ text.slice(0, shown) }}</p>
    <p v-if="finished" class="text-aurora mt-2 text-right text-sm">E ▸</p>
  </section>
</template>
