import { defineStore } from 'pinia'
import { ref } from 'vue'

export type GamePhase = 'title' | 'playing'

export const useGameStore = defineStore('game', () => {
  const phase = ref<GamePhase>('title')

  function start(): void {
    phase.value = 'playing'
  }

  function backToTitle(): void {
    phase.value = 'title'
  }

  return { phase, start, backToTitle }
})
