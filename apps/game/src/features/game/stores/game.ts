import { defineStore } from 'pinia'
import { ref } from 'vue'

export type GamePhase = 'title' | 'playing'

export const useGameStore = defineStore('game', () => {
  const phase = ref<GamePhase>('title')
  /** Menu de pausa aberto. */
  const paused = ref(false)

  function start(): void {
    phase.value = 'playing'
    paused.value = false
  }

  function backToTitle(): void {
    phase.value = 'title'
    paused.value = false
  }

  function togglePause(): void {
    paused.value = !paused.value
  }

  return { phase, paused, start, backToTitle, togglePause }
})
