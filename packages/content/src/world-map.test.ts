import { describe, expect, it } from 'vitest'

import { assertTriggerTargets, MapError, parseTiledMap } from './world-map'

type Obj = Record<string, unknown>

const spawn = (name: string, x: number, y: number): Obj => ({ name, type: 'spawn', x, y })

function tiledMap(objects: Obj[] = [spawn('default', 24, 8)], extra: Obj = {}): Obj {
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
      { type: 'objectgroup', name: 'objects', objects },
    ],
    ...extra,
  }
}

const prop = (name: string, value: string): Obj => ({ name, type: 'string', value })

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

  it('rejeita camada de tamanho errado', () => {
    const layers = [{ type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 2, 3] }]
    expect(() => parseTiledMap(tiledMap([], { layers }))).toThrow(/4 tiles/)
  })

  it('rejeita tiles vazios', () => {
    const layers = [{ type: 'tilelayer', name: 'ground', width: 2, height: 2, data: [1, 0, 3, 4] }]
    expect(() => parseTiledMap(tiledMap([], { layers }))).toThrow(/vazio/)
  })

  it('exige a camada ground e o ponto default', () => {
    expect(() => parseTiledMap(tiledMap([], { layers: [] }))).toThrow(/ground/)
    expect(() => parseTiledMap(tiledMap([spawn('outro', 8, 8)]))).toThrow(/default/)
  })

  it('lê vários pontos de chegada', () => {
    const map = parseTiledMap(tiledMap([spawn('default', 8, 8), spawn('porta', 24, 8)]))
    expect(map.spawns.get('porta')).toEqual({ x: 1.5, y: 0.5 })
  })

  it('lê NPCs com diálogo e aparência opcional', () => {
    const npc = {
      name: 'erwin',
      type: 'npc',
      x: 24,
      y: 8,
      properties: [prop('dialog', 'conversa'), prop('sprite', 'schrodinger')],
    }
    expect(parseTiledMap(tiledMap([spawn('default', 8, 8), npc])).npcs).toEqual([
      { name: 'erwin', x: 1.5, y: 0.5, dialog: 'conversa', sprite: 'schrodinger' },
    ])
  })

  it('rejeita NPC sem diálogo', () => {
    const npc = { name: 'mudo', type: 'npc', x: 24, y: 8 }
    expect(() => parseTiledMap(tiledMap([spawn('default', 8, 8), npc]))).toThrow(/dialog/)
  })

  it('lê objetos examináveis', () => {
    const readable = {
      name: 'quadro',
      type: 'readable',
      x: 24,
      y: 8,
      properties: [prop('dialog', 'quadro-negro')],
    }
    expect(parseTiledMap(tiledMap([spawn('default', 8, 8), readable])).readables).toEqual([
      { name: 'quadro', x: 1.5, y: 0.5, dialog: 'quadro-negro' },
    ])
  })

  it('rejeita examinável sem diálogo', () => {
    const readable = { name: 'mudo', type: 'readable', x: 24, y: 8 }
    expect(() => parseTiledMap(tiledMap([spawn('default', 8, 8), readable]))).toThrow(/dialog/)
  })

  it('lê gatilhos com tamanho em tiles', () => {
    const trigger = {
      name: 'porta',
      type: 'trigger',
      x: 16,
      y: 0,
      width: 32,
      height: 16,
      properties: [prop('target', 'casa'), prop('spawn', 'default')],
    }
    expect(parseTiledMap(tiledMap([spawn('default', 8, 8), trigger])).triggers).toEqual([
      { name: 'porta', x: 1, y: 0, width: 2, height: 1, target: 'casa', spawn: 'default' },
    ])
  })
})

describe('assertTriggerTargets', () => {
  const trigger = (target: string, to: string): Obj => ({
    name: 'porta',
    type: 'trigger',
    x: 0,
    y: 0,
    width: 16,
    height: 16,
    properties: [prop('target', target), prop('spawn', to)],
  })
  const casa = parseTiledMap(tiledMap())

  it('aceita gatilhos para mapas e pontos que existem', () => {
    const vale = parseTiledMap(tiledMap([spawn('default', 8, 8), trigger('casa', 'default')]))
    expect(() => {
      assertTriggerTargets(
        new Map([
          ['vale', vale],
          ['casa', casa],
        ]),
      )
    }).not.toThrow()
  })

  it('rejeita mapa de destino inexistente', () => {
    const vale = parseTiledMap(tiledMap([spawn('default', 8, 8), trigger('sotao', 'default')]))
    expect(() => {
      assertTriggerTargets(new Map([['vale', vale]]))
    }).toThrow(/sotao/)
  })

  it('rejeita ponto de chegada inexistente', () => {
    const vale = parseTiledMap(tiledMap([spawn('default', 8, 8), trigger('casa', 'fundos')]))
    expect(() => {
      assertTriggerTargets(
        new Map([
          ['vale', vale],
          ['casa', casa],
        ]),
      )
    }).toThrow(/fundos/)
  })
})
