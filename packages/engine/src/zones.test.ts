import { describe, expect, it } from 'vitest'

import { zoneAt } from './interaction'
import { isSolid, Tile } from './tile-map'

const zones = [{ id: 'porta', x: 4, y: 2, width: 2, height: 1 }]

describe('zoneAt', () => {
  it('acha a zona que contém a posição', () => {
    expect(zoneAt({ x: 4.5, y: 2.5 }, zones)?.id).toBe('porta')
    expect(zoneAt({ x: 5.9, y: 2.1 }, zones)?.id).toBe('porta')
  })

  it('não conta o limite direito e inferior', () => {
    expect(zoneAt({ x: 6, y: 2.5 }, zones)).toBeUndefined()
    expect(zoneAt({ x: 4.5, y: 3 }, zones)).toBeUndefined()
  })
})

describe('tiles sólidos', () => {
  const map = { width: 3, height: 1, tiles: [Tile.Wall, Tile.Door, Tile.Floor] }

  it('parede bloqueia, porta e piso não', () => {
    expect(isSolid(map, 0, 0)).toBe(true)
    expect(isSolid(map, 1, 0)).toBe(false)
    expect(isSolid(map, 2, 0)).toBe(false)
  })

  it('móveis bloqueiam', () => {
    const furniture = [Tile.Bed, Tile.Desk, Tile.Board, Tile.Box, Tile.Machine]
    const room = { width: furniture.length, height: 1, tiles: furniture }
    furniture.forEach((_, x) => {
      expect(isSolid(room, x, 0)).toBe(true)
    })
  })

  it('decoração do Vale: cerca, placa, poço, arbusto, lampião e tomateiro bloqueiam; flor, areia, doca e terra não', () => {
    const solid = [Tile.Fence, Tile.Sign, Tile.Well, Tile.Bush, Tile.Lamp, Tile.Crop]
    const open = [Tile.Flower, Tile.Sand, Tile.Dock, Tile.Soil]
    const strip = { width: solid.length + open.length, height: 1, tiles: [...solid, ...open] }
    for (let x = 0; x < strip.width; x++) {
      expect(isSolid(strip, x, 0)).toBe(x < solid.length)
    }
  })
})
