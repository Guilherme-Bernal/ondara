import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useGameStore } from './game'

describe('useGameStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('pausa e retoma, e sair para o título tira a pausa', () => {
    const game = useGameStore()
    game.start()
    game.togglePause()
    expect(game.paused).toBe(true)
    game.togglePause()
    expect(game.paused).toBe(false)
    game.togglePause()
    game.backToTitle()
    expect(game.paused).toBe(false)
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
