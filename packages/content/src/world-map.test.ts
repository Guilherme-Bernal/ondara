import { describe, expect, it } from 'vitest'

import { MapError, parseTiledMap } from './world-map'

function tiledMap(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    orientation: 'orthogonal',
    infinite: false,
    width: 2,
    height: 2,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [{ firstgid: 1, name: 'extra-que-o-tiled-adiciona' }],
    layers: [
      { type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 2, 3, 4] },
      {
        type: 'objectgroup',
        name: 'objects',
        objects: [{ name: 'spawn', type: 'spawn', x: 24, y: 8 }],
      },
    ],
    ...overrides,
  }
}

describe('parseTiledMap', () => {
  it('converte gids em ids de tile e o spawn em tiles', () => {
    const map = parseTiledMap(tiledMap())
    expect(map.width).toBe(2)
    expect(map.tiles).toEqual([0, 1, 2, 3])
    expect(map.spawn).toEqual({ x: 1.5, y: 0.5 })
  })

  it('rejeita dados que não são um mapa', () => {
    expect(() => parseTiledMap({ foo: 1 })).toThrow(MapError)
    expect(() => parseTiledMap(null)).toThrow(MapError)
  })

  it('rejeita mapa com camada de tamanho errado', () => {
    const layers = [{ type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 2, 3] }]
    expect(() => parseTiledMap(tiledMap({ layers }))).toThrow(/4 tiles/)
  })

  it('rejeita tiles vazios', () => {
    const layers = [{ type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 0, 3, 4] }]
    expect(() => parseTiledMap(tiledMap({ layers }))).toThrow(/vazio/)
  })

  it('exige a camada ground e o spawn', () => {
    expect(() => parseTiledMap(tiledMap({ layers: [] }))).toThrow(/ground/)
    const layers = [{ type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 2, 3, 4] }]
    expect(() => parseTiledMap(tiledMap({ layers }))).toThrow(/spawn/)
  })

  it('lê NPCs com a propriedade dialog', () => {
    const layers = [
      { type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 2, 3, 4] },
      {
        type: 'objectgroup',
        name: 'objects',
        objects: [
          { name: 'spawn', type: 'spawn', x: 8, y: 8 },
          {
            name: 'erwin',
            type: 'npc',
            x: 24,
            y: 8,
            properties: [{ name: 'dialog', type: 'string', value: 'conversa' }],
          },
        ],
      },
    ]
    expect(parseTiledMap(tiledMap({ layers })).npcs).toEqual([
      { name: 'erwin', x: 1.5, y: 0.5, dialog: 'conversa' },
    ])
  })

  it('rejeita NPC sem diálogo', () => {
    const layers = [
      { type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 2, 3, 4] },
      {
        type: 'objectgroup',
        name: 'objects',
        objects: [
          { name: 'spawn', type: 'spawn', x: 8, y: 8 },
          { name: 'mudo', type: 'npc', x: 24, y: 8 },
        ],
      },
    ]
    expect(() => parseTiledMap(tiledMap({ layers }))).toThrow(/dialog/)
  })
})
