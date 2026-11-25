import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { stubLocalStorage } from '../../../test-storage'
import { maps } from '../maps'
import { useWorldStore } from './world'

describe('useWorldStore', () => {
  beforeEach(() => {
    stubLocalStorage()
    setActivePinia(createPinia())
  })

  it('começa na casa do aprendiz, no ponto padrão', () => {
    const world = useWorldStore()
    expect(world.mapId).toBe('casa-aprendiz')
    expect(world.spawn).toEqual(world.map.spawn)
  })

  it('troca de mapa e chega no ponto pedido', () => {
    const world = useWorldStore()
    world.goTo('vale', 'from-casa')
    expect(world.mapId).toBe('vale')
    expect(world.spawn).toEqual(maps.get('vale')?.spawns.get('from-casa'))
  })

  it('um jogo novo volta ao começo e apaga o salvamento', () => {
    const world = useWorldStore()
    world.goTo('vale', 'from-casa')
    world.newGame()
    expect(world.mapId).toBe('casa-aprendiz')
    expect(world.hasSave).toBe(false)
    setActivePinia(createPinia())
    expect(useWorldStore().mapId).toBe('casa-aprendiz')
  })

  it('retoma o mapa e a posição salvos', () => {
    const world = useWorldStore()
    expect(world.hasSave).toBe(false)
    world.goTo('vale', 'from-casa')
    world.savePosition({ x: 12.5, y: 20.25 })
    setActivePinia(createPinia())
    const resumed = useWorldStore()
    expect(resumed.hasSave).toBe(true)
    expect(resumed.mapId).toBe('vale')
    expect(resumed.spawn).toEqual({ x: 12.5, y: 20.25 })
    resumed.goTo('casa', 'from-vale')
    expect(resumed.spawn).toEqual(maps.get('casa')?.spawns.get('from-vale'))
  })

  it('ignora um salvamento de mapa que não existe', () => {
    localStorage.setItem('ondara:world', JSON.stringify({ mapId: 'sumiu', x: 1, y: 1 }))
    expect(useWorldStore().mapId).toBe('casa-aprendiz')
  })

  it('as portas levam de ida e de volta', () => {
    const world = useWorldStore()
    for (const [id, map] of maps) {
      for (const trigger of map.triggers) {
        world.goTo(trigger.target, trigger.spawn)
        expect(world.mapId, `porta ${trigger.name} do mapa ${id}`).toBe(trigger.target)
      }
    }
  })
})
