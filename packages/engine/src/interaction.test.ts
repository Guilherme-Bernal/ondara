import { describe, expect, it } from 'vitest'

import { move } from './movement'
import { nearestNpc } from './interaction'
import { Tile, type TileMap } from './tile-map'

const npcs = [
  { id: 'longe', x: 10, y: 10 },
  { id: 'perto', x: 3, y: 3 },
  { id: 'meio', x: 3.9, y: 3 },
]

describe('nearestNpc', () => {
  it('escolhe o NPC mais próximo dentro do alcance', () => {
    expect(nearestNpc({ x: 3.1, y: 3.2 }, npcs)?.id).toBe('perto')
  })

  it('devolve undefined quando ninguém está ao alcance', () => {
    expect(nearestNpc({ x: 0, y: 0 }, npcs)).toBeUndefined()
  })
})

describe('move com NPCs', () => {
  it('não atravessa um NPC', () => {
    const map: TileMap = { width: 4, height: 1, tiles: Array<number>(4).fill(Tile.Grass) }
    const next = move(map, { x: 0.5, y: 0.5 }, { x: 1, y: 0 }, 10, 1, [{ x: 2.5, y: 0.5 }])
    expect(next.x).toBeLessThan(1.5)
  })
})
