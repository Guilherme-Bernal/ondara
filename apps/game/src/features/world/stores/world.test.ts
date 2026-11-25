import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { maps } from '../maps'
import { useWorldStore } from './world'

describe('useWorldStore', () => {
  beforeEach(() => {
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

  it('volta ao começo', () => {
    const world = useWorldStore()
    world.goTo('vale', 'from-casa')
    world.reset()
    expect(world.mapId).toBe('casa-aprendiz')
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
