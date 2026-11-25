import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useGameStore } from './game'

describe('useGameStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('começa na tela de título', () => {
    expect(useGameStore().phase).toBe('title')
  })

  it('inicia e volta ao título', () => {
    const game = useGameStore()
    game.start()
    expect(game.phase).toBe('playing')
    game.backToTitle()
    expect(game.phase).toBe('title')
  })
})
